using System.Collections.Generic;
using BalloonBlitz.Core;
using BalloonBlitz.ProceduralArt;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Everyone and everything taking part in a match, and the per-tick simulation order.</summary>
    public sealed class RaceField
    {
        private readonly List<Vehicle> _vehicles = new List<Vehicle>();
        private readonly List<Racer> _racers = new List<Racer>();
        private readonly List<CarSense> _senses = new List<CarSense>();
        private readonly List<RaceProgress> _ranking = new List<RaceProgress>();
        private readonly List<int> _laps = new List<int>();
        private readonly GameCatalog _catalog;

        public MatchRules Rules { get; }
        public TrackRuntime Track { get; }
        public bool IsLive { get; set; }
        public Racer Player { get; private set; }
        public IReadOnlyList<Vehicle> Vehicles => _vehicles;
        public IReadOnlyList<Racer> Racers => _racers;
        public IReadOnlyList<CarSense> Senses => _senses;
        public IReadOnlyList<RaceProgress> Ranking => _ranking;
        public float MeleeRange => _catalog.Combat.MeleeRange;

        public event System.Action<Racer> LapCompleted;
        public event System.Action<Racer> Finished;

        public RaceField(GameCatalog catalog, TrackRuntime track)
        {
            _catalog = catalog;
            Track = track;
            Rules = new MatchRules(catalog.Combat.Match);
        }

        public Racer Spawn(VehicleEntry entry, string displayName, Color paint, Color suit, bool isPlayer, int laps, VfxHub vfx)
        {
            int slot = _racers.Count;
            (System.Numerics.Vector2 planar, float heading) = Track.Layout.GridSlot(slot);
            var position = planar.ToWorld(0.02f);
            Vehicle vehicle = Object.Instantiate(entry.Prefab, position, Quaternion.Euler(0f, heading * Mathf.Rad2Deg, 0f));
            vehicle.Balloons.Initialize(_catalog.Combat.Match, _catalog.BalloonPrefab);
            int id = Rules.AddRacer(vehicle.Balloons.Stock);
            vehicle.Identity.Initialize(id, entry.Stats.DisplayName, paint);
            vehicle.Health.Initialize(Rules.Cars[id], vehicle.Controller);
            vehicle.GetComponent<VehicleVisuals>().Initialize(vfx);
            var audio = vehicle.GetComponent<VehicleAudio>();
            audio.Initialize(vehicle.Controller, _catalog.Audio);
            audio.SetFocus(isPlayer);

            Racer racer = Object.Instantiate(_catalog.RacerPrefab, position, vehicle.transform.rotation);
            var progress = new RaceProgress(id, Track.Layout.Path, laps, planar);
            racer.Initialize(Rules.Racers[id], progress, displayName, paint, suit, isPlayer, _catalog.Character, _catalog.Combat);
            racer.TakeSeat(vehicle);

            _vehicles.Add(vehicle);
            _racers.Add(racer);
            _ranking.Add(progress);
            _senses.Add(default);
            _laps.Add(1);
            if (isPlayer) Player = racer;
            return racer;
        }

        public bool IsClaimable(int car) => _vehicles[car].Health.IsClaimable;

        public int PositionOf(Racer racer)
        {
            for (int i = 0; i < _ranking.Count; i++) if (_ranking[i].RacerId == racer.Id) return i + 1;
            return _ranking.Count;
        }

        public float AiPace(Racer racer) => racer.Progress.Finished || Player == null
            ? 0.8f : PackDynamics.AiPace(racer.Progress.Total, Player.Progress.Total, _catalog.Race.Pack);

        public void Tick(float now, float dt)
        {
            for (int i = 0; i < _vehicles.Count; i++) _senses[i] = Sense(_vehicles[i]);
            for (int i = 0; i < _vehicles.Count; i++)
                _vehicles[i].Controller.Surface = _vehicles[i].Controller.Powered ? PackDynamics.Slipstream(_senses[i], _senses, _catalog.Race.Pack) : 1f;

            foreach (Racer racer in _racers)
            {
                if (!IsLive) { if (racer.Vehicle != null) racer.Vehicle.Controller.Input = default; continue; }
                if (racer.State == RacerState.Driving && racer.Vehicle != null) racer.Brain.Drive(racer.Vehicle, now, dt);
                else if (racer.State == RacerState.OnFoot) { racer.Brain.Run(now, dt); CheckBump(racer); }
            }
            if (!IsLive) return;

            Track.Tick(_vehicles, Rules, now);
            Rules.Tick(now);
            foreach (Racer racer in _racers) Advance(racer, now);
            RaceProgress.Rank(_ranking);
        }

        private void Advance(Racer racer, float now)
        {
            Rescue(racer);
            bool finished = racer.Progress.Update(racer.Position.ToPlanar(), now);
            if (racer.Vehicle != null) racer.Stats.TopSpeed = Mathf.Max(racer.Stats.TopSpeed, racer.Vehicle.Controller.Speed);
            if (racer.Progress.Lap > _laps[racer.Id] && !finished)
            {
                _laps[racer.Id] = racer.Progress.Lap;
                LapCompleted?.Invoke(racer);
            }
            if (finished) Finished?.Invoke(racer);
        }

        private void Rescue(Racer racer)
        {
            Transform body = racer.Vehicle != null ? racer.Vehicle.transform : racer.transform;
            if (body.position.y > -3f) return;
            TrackPoint point = Track.Layout.Path.Sample(racer.Progress.TrackDistance);
            Vector3 safe = point.Position.ToWorld(0.3f);
            Quaternion facing = Quaternion.LookRotation(point.Tangent.ToWorld());
            if (racer.Vehicle != null)
            {
                racer.Vehicle.Controller.Body.position = safe;
                racer.Vehicle.Controller.Body.rotation = facing;
                racer.Vehicle.Controller.Body.linearVelocity = Vector3.zero;
            }
            else
            {
                var controller = racer.GetComponent<CharacterController>();
                controller.enabled = false;
                racer.transform.SetPositionAndRotation(safe, facing);
                controller.enabled = true;
            }
        }

        private void CheckBump(Racer racer)
        {
            CharacterSettings s = _catalog.Character;
            foreach (Vehicle vehicle in _vehicles)
            {
                if (vehicle.Controller.Velocity.Flat().magnitude < s.BumpSpeedThreshold) continue;
                Vector3 local = vehicle.transform.InverseTransformPoint(racer.transform.position);
                if (Mathf.Abs(local.x) > s.BumpRadius * 0.75f || Mathf.Abs(local.z) > s.BumpRadius + 0.6f || local.y > 1.5f) continue;
                Vector3 away = vehicle.transform.right * (local.x >= 0f ? 1f : -1f) + vehicle.transform.forward * 0.35f;
                racer.Motor.TryBump(away);
            }
        }

        private CarSense Sense(Vehicle vehicle)
        {
            System.Numerics.Vector2 position = vehicle.transform.position.ToPlanar();
            float distance = Track.Layout.Path.Project(position, out float lateral);
            return new CarSense
            {
                Car = vehicle.Id, Position = position, Velocity = vehicle.Controller.Velocity.ToPlanar(), Heading = vehicle.Controller.Heading,
                TrackDistance = distance, Lateral = lateral, Balloons = vehicle.Balloons.Count,
                HasDriver = vehicle.Driver.Occupant != null, Immune = vehicle.Health.IsImmune
            };
        }
    }
}
