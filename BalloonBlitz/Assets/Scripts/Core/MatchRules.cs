using System;
using System.Collections.Generic;

namespace BalloonBlitz.Core
{
    [Serializable]
    public struct MatchSettings
    {
        public int StartingBalloons, MaxBalloons;
        public float RamCooldown, MeleeCooldownPerTarget, HijackImmunity, AbandonedLock;
        public float MaxEjectTime, MaxHijackTime;
        public RamSettings Ram;

        public static MatchSettings Default => new MatchSettings
        {
            StartingBalloons = 3, MaxBalloons = 6, RamCooldown = 1.1f, MeleeCooldownPerTarget = 0.3f,
            HijackImmunity = 2.5f, AbandonedLock = 5f, MaxEjectTime = 4f, MaxHijackTime = 1.5f, Ram = RamSettings.Default
        };
    }

    public enum HitResult { Rejected, Popped, Ejected, HijackStarted, Locked }

    public sealed class CarRecord
    {
        public readonly int Id;
        public readonly BalloonStock Balloons;
        public readonly HitGate Gate = new HitGate();
        public int Occupant = MatchRules.None;
        public int ReservedBy = MatchRules.None;
        public float LockedUntil;
        public CarRecord(int id, BalloonStock balloons) { Id = id; Balloons = balloons; }
        public bool IsAbandoned => Occupant == MatchRules.None && ReservedBy == MatchRules.None;
    }

    public sealed class RacerRecord
    {
        public readonly int Id;
        public readonly RacerStateMachine State = new RacerStateMachine();
        public int Car;
        public int Target = MatchRules.None;
        public RacerRecord(int id, int car) { Id = id; Car = car; }
    }

    /// <summary>
    /// Single authority for balloons, ejection and hijacking. Every car has at most one occupant or one
    /// reservation, so two attackers can never win the same car.
    /// </summary>
    public sealed class MatchRules
    {
        public const int None = -1;

        private readonly List<CarRecord> _cars = new List<CarRecord>();
        private readonly List<RacerRecord> _racers = new List<RacerRecord>();

        public MatchSettings Settings { get; }
        public IReadOnlyList<CarRecord> Cars => _cars;
        public IReadOnlyList<RacerRecord> Racers => _racers;

        public event Action<int, int, int> BalloonPopped;
        public event Action<int, int, int> DriverEjected;
        public event Action<int, int> HijackStarted;
        public event Action<int, int> HijackCompleted;
        public event Action<int, RacerState, RacerState> StateChanged;

        public MatchRules(MatchSettings settings) { Settings = settings; }

        public int AddRacer(BalloonStock balloons = null)
        {
            int id = _racers.Count;
            _cars.Add(new CarRecord(id, balloons ?? new BalloonStock(Settings.MaxBalloons, Settings.StartingBalloons)) { Occupant = id });
            var racer = new RacerRecord(id, id);
            racer.State.Changed += (from, to) => StateChanged?.Invoke(id, from, to);
            _racers.Add(racer);
            return id;
        }

        public HitResult TryRam(int attackerCar, int targetCar, in RamContact contact, float now)
        {
            if (attackerCar == targetCar) return HitResult.Rejected;
            CarRecord attacker = _cars[attackerCar], target = _cars[targetCar];
            if (attacker.Occupant == None || target.Occupant == None) return HitResult.Rejected;
            if (RamRules.Evaluate(contact, Settings.Ram) != RamVerdict.Valid) return HitResult.Rejected;
            if (!target.Gate.TryPass(now, Settings.RamCooldown)) return HitResult.Rejected;
            return Pop(target, attacker.Occupant, false, now);
        }

        public HitResult TryMelee(int racerId, int targetCar, float now)
        {
            RacerRecord racer = _racers[racerId];
            CarRecord target = _cars[targetCar];
            if (racer.State.Current != RacerState.OnFoot || target.ReservedBy != None) return HitResult.Rejected;
            if (target.Occupant == None)
            {
                if (now < target.LockedUntil) return HitResult.Locked;
                BeginHijack(racer, target, now);
                return HitResult.HijackStarted;
            }
            if (!target.Gate.TryPass(now, Settings.MeleeCooldownPerTarget)) return HitResult.Rejected;
            return Pop(target, racerId, true, now);
        }

        public bool NotifyLanded(int racerId, float now) => _racers[racerId].State.TryTransition(RacerState.OnFoot, now);

        public bool NotifyEntered(int racerId, float now)
        {
            RacerRecord racer = _racers[racerId];
            if (racer.State.Current != RacerState.Hijacking) return false;
            CarRecord car = _cars[racer.Target];
            car.ReservedBy = None;
            car.Occupant = racerId;
            car.Balloons.Restore(Settings.StartingBalloons);
            car.Gate.GrantImmunity(now + Settings.HijackImmunity);
            racer.Car = car.Id;
            racer.Target = None;
            racer.State.TryTransition(RacerState.Driving, now);
            HijackCompleted?.Invoke(racerId, car.Id);
            return true;
        }

        public bool TryCollectBalloon(int carId) => _cars[carId].Occupant != None && _cars[carId].Balloons.TryAdd(out _);

        /// <summary>Failsafe: presentation glitches can never leave a racer stuck in a transient state.</summary>
        public void Tick(float now)
        {
            foreach (RacerRecord racer in _racers)
            {
                float elapsed = now - racer.State.EnteredAt;
                if (racer.State.Current == RacerState.Ejecting && elapsed > Settings.MaxEjectTime) NotifyLanded(racer.Id, now);
                else if (racer.State.Current == RacerState.Hijacking && elapsed > Settings.MaxHijackTime) NotifyEntered(racer.Id, now);
            }
        }

        private HitResult Pop(CarRecord target, int attackerId, bool onFoot, float now)
        {
            if (!target.Balloons.TryPopLast(out int slot)) return HitResult.Rejected;
            BalloonPopped?.Invoke(target.Id, slot, attackerId);
            if (target.Balloons.Count > 0) return HitResult.Popped;

            RacerRecord victim = _racers[target.Occupant];
            target.Occupant = None;
            victim.Car = None;
            target.LockedUntil = now + Settings.AbandonedLock;
            if (onFoot) target.ReservedBy = attackerId;
            victim.State.TryTransition(RacerState.Ejecting, now);
            DriverEjected?.Invoke(victim.Id, target.Id, attackerId);
            if (!onFoot) return HitResult.Ejected;
            BeginHijack(_racers[attackerId], target, now);
            return HitResult.HijackStarted;
        }

        private void BeginHijack(RacerRecord racer, CarRecord car, float now)
        {
            car.ReservedBy = racer.Id;
            racer.Target = car.Id;
            racer.State.TryTransition(RacerState.Hijacking, now);
            HijackStarted?.Invoke(racer.Id, car.Id);
        }
    }
}
