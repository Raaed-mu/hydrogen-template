using System;
using System.Collections.Generic;
using System.Numerics;
using BalloonBlitz.Core;

namespace BalloonBlitz.Tests
{
    /// <summary>Planar five-car race: real rules, AI and handling; simplified circle collisions instead of PhysX.</summary>
    public sealed class RaceSimulation
    {
        private const float Dt = 0.02f, CarRadius = 1.55f, RunSpeed = 9f, MeleeRange = 3.5f;

        private sealed class Runner { public Vector2 Position, Velocity; public float LandsAt, EntersAt; }

        public readonly TrackLayout Layout = TrackLayout.CoconutCove();
        public readonly MatchRules Rules = new MatchRules(MatchSettings.Default);
        public readonly List<RaceProgress> Progress = new List<RaceProgress>();
        public readonly DriveState[] Drive;
        public readonly Vector2[] Positions;
        public int Rams, Ejections, Hijacks, MeleePops, Collected, Illegal, Stuck;
        public float Time;
        public float LongestOnFoot;

        private readonly AiDriver[] _drivers;
        private readonly AiRunner[] _runners;
        private readonly Runner[] _bodies;
        private readonly DriveSpec[] _specs;
        private readonly float[] _nitroUntil, _stunUntil, _pickupAt, _still;
        private readonly List<CarSense> _senses = new List<CarSense>();
        private readonly int _count;

        public RaceSimulation(int racers, int laps, int seed)
        {
            _count = racers;
            Drive = new DriveState[racers];
            Positions = new Vector2[racers];
            _drivers = new AiDriver[racers];
            _runners = new AiRunner[racers];
            _bodies = new Runner[racers];
            _specs = new DriveSpec[racers];
            _nitroUntil = new float[racers];
            _stunUntil = new float[racers];
            _still = new float[racers];
            _pickupAt = new float[Layout.Pickups.Count];
            for (int i = 0; i < racers; i++)
            {
                Rules.AddRacer();
                (Vector2 position, float heading) = Layout.GridSlot(i);
                Positions[i] = position;
                Drive[i].Heading = heading;
                AiPersonality p = AiPersonality.Defaults[i % AiPersonality.Defaults.Length];
                _drivers[i] = new AiDriver(p, Layout, seed * 31 + i);
                _runners[i] = new AiRunner(p, Layout);
                _bodies[i] = new Runner();
                _specs[i] = DriveSpec.Default;
                Progress.Add(new RaceProgress(i, Layout.Path, laps, position));
                _senses.Add(default);
            }
            Rules.StateChanged += (id, from, to) => { if (!RacerStateMachine.IsAllowed(from, to)) Illegal++; };
            Rules.DriverEjected += OnEjected;
            Rules.HijackStarted += (racer, car) => _bodies[racer].EntersAt = Time + 0.7f;
            Rules.HijackCompleted += (racer, car) => { Hijacks++; _drivers[racer].ResetForNewCar(); };
        }

        public Vector2 PositionOf(int racer) => Rules.Racers[racer].Car != MatchRules.None ? Positions[Rules.Racers[racer].Car] : _bodies[racer].Position;

        public bool Run(float limit)
        {
            while (Time < limit)
            {
                Step();
                if (Progress.TrueForAll(p => p.Finished)) return true;
            }
            return false;
        }

        public void Step()
        {
            Time += Dt;
            for (int i = 0; i < _count; i++) _senses[i] = Sense(i);
            for (int i = 0; i < _count; i++) StepRacer(i);
            for (int c = 0; c < _count; c++) StepCar(c);
            for (int a = 0; a < _count; a++)
                for (int b = a + 1; b < _count; b++) Collide(a, b);
            Rules.Tick(Time);
            foreach (RaceProgress p in Progress)
            {
                p.Update(PositionOf(p.RacerId), Time);
                if (Rules.Racers[p.RacerId].State.Current == RacerState.OnFoot)
                    LongestOnFoot = Math.Max(LongestOnFoot, Time - Rules.Racers[p.RacerId].State.EnteredAt);
            }
        }

        private CarSense Sense(int c)
        {
            CarRecord car = Rules.Cars[c];
            float distance = Layout.Path.Project(Positions[c], out float lateral);
            return new CarSense
            {
                Car = c, Position = Positions[c], Velocity = Drive[c].Velocity, Heading = Drive[c].Heading,
                TrackDistance = distance, Lateral = lateral, Balloons = car.Balloons.Count,
                HasDriver = car.Occupant != MatchRules.None, Immune = !car.Gate.IsOpen(Time)
            };
        }

        private bool Claimable(int c) => Rules.Cars[c].IsAbandoned && Time >= Rules.Cars[c].LockedUntil;

        private void StepRacer(int r)
        {
            RacerRecord racer = Rules.Racers[r];
            Runner body = _bodies[r];
            switch (racer.State.Current)
            {
                case RacerState.Ejecting:
                    body.Position += body.Velocity * Dt;
                    Contain(ref body.Position, ref body.Velocity, 0.5f);
                    if (Time >= body.LandsAt) Rules.NotifyLanded(r, Time);
                    break;
                case RacerState.OnFoot:
                    RunnerInput run = _runners[r].Think(body.Position, _senses, Claimable, MeleeRange, Time);
                    body.Position += run.Move * RunSpeed * Dt;
                    Contain(ref body.Position, ref body.Velocity, 0.5f);
                    if (run.Attack && _runners[r].Target >= 0 && Vector2.Distance(Positions[_runners[r].Target], body.Position) < MeleeRange)
                    {
                        int car = _runners[r].Target;
                        HitResult hit = Rules.TryMelee(r, car, Time);
                        if (hit == HitResult.Popped)
                        {
                            MeleePops++;
                            _stunUntil[car] = Time + 1.3f;
                            Drive[car].Velocity *= 0.25f;
                        }
                    }
                    break;
                case RacerState.Hijacking:
                    body.Position = Positions[racer.Target];
                    if (Time >= body.EntersAt) Rules.NotifyEntered(r, Time);
                    break;
            }
        }

        private void StepCar(int c)
        {
            CarRecord car = Rules.Cars[c];
            float surface = 1f;
            var input = new DriveInput { Brake = Drive[c].ForwardSpeed > 0.5f ? 0.5f : 0f };
            if (car.Occupant != MatchRules.None && Time >= _stunUntil[c])
                {
                float mean = 0f;
                foreach (RaceProgress p in Progress) mean += p.Total / _count;
                float pace = PackDynamics.AiPace(Progress[car.Occupant].Total, mean, PackSettings.Default);
                input = _drivers[car.Occupant].Think(_senses[c], _senses, _specs[c], pace, Time, Dt);
                surface = PackDynamics.Slipstream(_senses[c], _senses, PackSettings.Default) * Math.Max(1f, pace);
            }
            bool nitro = Time < _nitroUntil[c] && car.Occupant != MatchRules.None;
            Drive[c] = DriveModel.Step(Drive[c], input, _specs[c], nitro, surface, Dt);
            Positions[c] += Drive[c].Velocity * Dt;
            Contain(ref Positions[c], ref Drive[c].Velocity, CarRadius);

            foreach (TrackSpot pad in Layout.NitroPads)
                if (Vector2.Distance(Layout.WorldOf(pad), Positions[c]) < pad.Radius + 1f) _nitroUntil[c] = Time + 1.4f;
            for (int i = 0; i < Layout.Pickups.Count; i++)
            {
                if (Time < _pickupAt[i] || Vector2.Distance(Layout.WorldOf(Layout.Pickups[i]), Positions[c]) > Layout.Pickups[i].Radius + 1f) continue;
                if (!Rules.TryCollectBalloon(c)) continue;
                _pickupAt[i] = Time + 14f;
                Collected++;
            }
            bool still = car.Occupant != MatchRules.None && Drive[c].Velocity.Length() < 1f;
            _still[c] = still ? _still[c] + Dt : 0f;
            if (_still[c] > 6f) { Stuck++; _still[c] = 0f; }
        }

        private void Contain(ref Vector2 position, ref Vector2 velocity, float radius)
        {
            float distance = Layout.Path.Project(position, out float lateral);
            TrackPoint p = Layout.Path.Sample(distance);
            float limit = p.HalfWidth - radius;
            if (Math.Abs(lateral) > limit) Push(ref position, ref velocity, p.Right * -Math.Sign(lateral), Math.Abs(lateral) - limit);
            foreach (TrackSpot spot in Layout.Obstacles)
            {
                Vector2 offset = position - Layout.WorldOf(spot);
                float overlap = spot.Radius + radius - offset.Length();
                if (overlap > 0f) Push(ref position, ref velocity, Planar.Normalize(offset), overlap);
            }
        }

        private static void Push(ref Vector2 position, ref Vector2 velocity, Vector2 normal, float depth)
        {
            position += normal * depth;
            float into = Vector2.Dot(velocity, normal);
            if (into < 0f) velocity -= normal * into * 1.25f;
        }

        private void Collide(int a, int b)
        {
            Vector2 offset = Positions[b] - Positions[a];
            float overlap = CarRadius * 2f - offset.Length();
            if (overlap <= 0f) return;
            Ram(a, b);
            Ram(b, a);
            Vector2 normal = Planar.Normalize(offset);
            Positions[a] -= normal * overlap * 0.5f;
            Positions[b] += normal * overlap * 0.5f;
            float closing = Vector2.Dot(Drive[a].Velocity - Drive[b].Velocity, normal);
            if (closing <= 0f) return;
            Drive[a].Velocity -= normal * closing * 0.7f;
            Drive[b].Velocity += normal * closing * 0.7f;
        }

        private void Ram(int attacker, int target)
        {
            int victim = Rules.Cars[target].Occupant, driver = Rules.Cars[attacker].Occupant;
            HitResult result = Rules.TryRam(attacker, target, new RamContact
            {
                AttackerPosition = Positions[attacker], AttackerVelocity = Drive[attacker].Velocity, AttackerForward = Planar.Forward(Drive[attacker].Heading),
                TargetPosition = Positions[target], TargetVelocity = Drive[target].Velocity, TargetForward = Planar.Forward(Drive[target].Heading)
            }, Time);
            if (result == HitResult.Rejected) return;
            Rams++;
            _drivers[driver].NotifyRamLanded(Time);
            _drivers[victim].NotifyHit(Time);
        }

        private void OnEjected(int racer, int car, int attacker)
        {
            Ejections++;
            _bodies[racer].Position = Positions[car];
            _bodies[racer].Velocity = Planar.Forward(Drive[car].Heading) * -5f + Planar.Right(Planar.Forward(Drive[car].Heading)) * 3f;
            _bodies[racer].LandsAt = Time + 1.5f;
        }
    }
}
