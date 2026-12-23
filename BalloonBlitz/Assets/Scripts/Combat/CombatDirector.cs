using System;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Feeds contacts and swings into MatchRules, then plays out what the rules decided.</summary>
    public sealed class CombatDirector : IDisposable
    {
        private readonly RaceField _field;
        private readonly CombatSettings _settings;
        private readonly VfxHub _vfx;
        private readonly AudioHub _audio;
        private readonly RaceCamera _camera;
        private readonly TimeFx _time;

        public event Action<Racer, Vehicle, Racer> Popped;
        public event Action<Racer, Racer> Ejected;
        public event Action<Racer, Vehicle> Hijacked;
        public event Action<Racer> VehicleLocked;

        public CombatDirector(RaceField field, CombatSettings settings, VfxHub vfx, AudioHub audio, RaceCamera camera, TimeFx time)
        {
            _field = field;
            _settings = settings;
            _vfx = vfx;
            _audio = audio;
            _camera = camera;
            _time = time;
            field.Rules.StateChanged += OnStateChanged;
            field.Rules.BalloonPopped += OnBalloonPopped;
            field.Rules.DriverEjected += OnDriverEjected;
            field.Rules.HijackStarted += OnHijackStarted;
            field.Rules.HijackCompleted += OnHijackCompleted;
            foreach (Vehicle vehicle in field.Vehicles)
            {
                vehicle.TouchedVehicle += OnVehicleContact;
                vehicle.TouchedScenery += OnSceneryContact;
                vehicle.Balloons.Burst += OnBurst;
            }
            foreach (Racer racer in field.Racers)
            {
                Racer captured = racer;
                racer.Motor.Landed += () => OnLanded(captured);
                racer.Motor.EntryFinished += () => field.Rules.NotifyEntered(captured.Id, Time.time);
                racer.Melee.Swung += OnSwung;
                racer.Melee.Struck += OnStruck;
            }
        }

        public void Dispose()
        {
            _field.Rules.StateChanged -= OnStateChanged;
            _field.Rules.BalloonPopped -= OnBalloonPopped;
            _field.Rules.DriverEjected -= OnDriverEjected;
            _field.Rules.HijackStarted -= OnHijackStarted;
            _field.Rules.HijackCompleted -= OnHijackCompleted;
        }

        private static bool IsPlayer(Vehicle vehicle) => vehicle.Driver.Occupant != null && vehicle.Driver.Occupant.IsPlayer;

        private void OnVehicleContact(Vehicle attacker, Vehicle target, Vector3 point)
        {
            float impact = (attacker.Controller.ImpactVelocity - target.Controller.ImpactVelocity).magnitude;
            if (attacker.Id < target.Id && impact > 2.5f)
            {
                _vfx.Impact(point, Mathf.Clamp01(impact / 18f));
                _audio.PlayAt(Sfx.Crash, point, Mathf.Clamp(impact / 16f, 0.2f, 0.9f));
                if (IsPlayer(attacker) || IsPlayer(target)) _camera.Shake(Mathf.Clamp01(impact / 26f));
            }
            if (!_field.IsLive) return;

            Racer driver = attacker.Driver.Occupant, victim = target.Driver.Occupant;
            HitResult result = _field.Rules.TryRam(attacker.Id, target.Id, attacker.ContactWith(target), Time.time);
            if (result == HitResult.Rejected) return;
            _audio.PlayAt(Sfx.RamHit, point);
            target.Health.React(HitKind.Ram, target.transform.position - attacker.transform.position, _settings);
            if (driver != null) driver.Brain.OnRamLanded(Time.time);
            if (victim != null) victim.Brain.OnVehicleHit(Time.time);
        }

        private void OnSceneryContact(Vehicle vehicle, Vector3 point, float impact)
        {
            if (impact < 3f) return;
            _vfx.Impact(point, Mathf.Clamp01(impact / 20f));
            _audio.PlayAt(Sfx.Crash, point, Mathf.Clamp(impact / 22f, 0.12f, 0.7f));
            if (IsPlayer(vehicle)) _camera.Shake(Mathf.Clamp01(impact / 30f));
        }

        private void OnSwung(Racer racer)
        {
            _audio.PlayAt(Sfx.Swing, racer.transform.position, 0.8f);
            _audio.PlayAt(Sfx.VoiceHup, racer.transform.position, 0.6f, 0.18f);
        }

        private void OnStruck(Racer racer, Vehicle target, Vector3 point)
        {
            if (!_field.IsLive) return;
            Racer victim = target.Driver.Occupant;
            HitResult result = _field.Rules.TryMelee(racer.Id, target.Id, Time.time);
            if (result == HitResult.Locked)
            {
                _audio.PlayAt(Sfx.Clank, point);
                VehicleLocked?.Invoke(racer);
            }
            if (result == HitResult.Rejected || result == HitResult.Locked) return;
            _vfx.HammerHit(point + Vector3.up * 0.3f);
            _audio.PlayAt(Sfx.HammerHit, point);
            target.Health.React(HitKind.Melee, target.transform.position - racer.transform.position, _settings);
            if (victim != null) victim.Brain.OnVehicleHit(Time.time);
            if (racer.IsPlayer) { _camera.Shake(0.35f); _time.HitStop(0.05f); }
        }

        private void OnBurst(Vector3 position, Color color)
        {
            _vfx.BalloonPop(position, color);
            _audio.PlayAt(Sfx.BalloonPop1 + UnityEngine.Random.Range(0, 3), position);
        }

        private void OnBalloonPopped(int car, int slot, int attackerId)
        {
            Racer attacker = _field.Racers[attackerId];
            Vehicle vehicle = _field.Vehicles[car];
            attacker.Stats.Pops++;
            Popped?.Invoke(attacker, vehicle, vehicle.Driver.Occupant);
            if (IsPlayer(vehicle)) _camera.Shake(0.45f);
        }

        private void OnStateChanged(int racerId, RacerState from, RacerState to) => _field.Racers[racerId].ApplyState(from, to);

        private void OnDriverEjected(int racerId, int carId, int attackerId)
        {
            Racer racer = _field.Racers[racerId];
            Transform car = _field.Vehicles[carId].transform;
            float side = UnityEngine.Random.value < 0.5f ? -1f : 1f;
            racer.Stats.Ejections++;
            racer.LeaveSeat(Vector3.up * _settings.EjectUpSpeed - car.forward * _settings.EjectBackSpeed + car.right * (side * _settings.EjectSideSpeed));
            _vfx.Landing(car.position + Vector3.up * 1.2f);
            _audio.PlayAt(Sfx.Eject, car.position);
            _audio.PlayAt(Sfx.VoiceYelp, car.position, 1f, 0.15f);
            if (racer.IsPlayer) { _camera.Shake(0.7f); _time.SlowMotion(0.4f, 0.7f); }
            Ejected?.Invoke(racer, _field.Racers[attackerId]);
        }

        private void OnLanded(Racer racer)
        {
            if (!_field.Rules.NotifyLanded(racer.Id, Time.time)) return;
            racer.Rig.PlayLand();
            _vfx.Landing(racer.transform.position);
            _audio.PlayAt(Sfx.Land, racer.transform.position);
            _audio.PlayAt(Sfx.VoiceOof, racer.transform.position, 0.9f, 0.12f);
        }

        private void OnHijackStarted(int racerId, int carId)
        {
            Racer racer = _field.Racers[racerId];
            racer.BeginEntry(_field.Vehicles[carId], _settings.EntryDuration);
            if (racer.IsPlayer) _time.SlowMotion(0.55f, 0.5f);
        }

        private void OnHijackCompleted(int racerId, int carId)
        {
            Racer racer = _field.Racers[racerId];
            Vehicle vehicle = _field.Vehicles[carId];
            racer.TakeSeat(vehicle);
            racer.Stats.Hijacks++;
            vehicle.Health.ShowShield(_settings.Match.HijackImmunity);
            foreach (Racer other in _field.Racers)
                if (other.Vehicle != null) other.Vehicle.GetComponent<VehicleAudio>().SetFocus(other.IsPlayer);
            _vfx.Hijack(vehicle.transform.position);
            _audio.PlayAt(Sfx.Hijack, vehicle.transform.position, racer.IsPlayer ? 1f : 0.45f, 0.02f);
            _audio.PlayAt(Sfx.VoiceCheer, vehicle.transform.position, 0.8f, 0.12f);
            racer.Rig.Celebrate(1.1f);
            if (racer.IsPlayer) _camera.Shake(0.3f);
            Hijacked?.Invoke(racer, vehicle);
        }
    }
}
