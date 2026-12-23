using System;
using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.Core
{
    [Serializable]
    public struct AiPersonality
    {
        public string Name;
        public float Pace;
        public float Aggression;
        public float Caution;
        public float Greed;
        public float RamRange;
        public float LaneBias;
        public float Wobble;

        public static readonly AiPersonality[] Defaults =
        {
            new AiPersonality { Name = "Rocco", Pace = 0.95f, Aggression = 1f, Caution = 0.15f, Greed = 0.3f, RamRange = 34f, LaneBias = 0f, Wobble = 0.4f },
            new AiPersonality { Name = "Mango", Pace = 1f, Aggression = 0.35f, Caution = 0.55f, Greed = 0.4f, RamRange = 16f, LaneBias = -0.35f, Wobble = 0.15f },
            new AiPersonality { Name = "Coco", Pace = 0.93f, Aggression = 0.5f, Caution = 0.8f, Greed = 1f, RamRange = 20f, LaneBias = 0.4f, Wobble = 0.3f },
            new AiPersonality { Name = "Zippy", Pace = 0.97f, Aggression = 0.7f, Caution = 0.35f, Greed = 0.6f, RamRange = 26f, LaneBias = 0.15f, Wobble = 1f }
        };
    }

    public struct CarSense
    {
        public int Car;
        public Vector2 Position, Velocity;
        public float Heading, TrackDistance, Lateral;
        public int Balloons;
        public bool HasDriver, Immune;
        public float Speed => Velocity.Length();
    }

    public enum AiIntent { Race, Ram, Evade, Collect, Recover }

    /// <summary>Decides steering, throttle and brake for one opponent. No engine calls, no allocations per tick.</summary>
    public sealed class AiDriver
    {
        private readonly AiPersonality _p;
        private readonly TrackLayout _layout;
        private readonly Random _random;
        private readonly float _phase;
        private float _stuckFor, _reverseUntil, _reverseSteer, _panicUntil, _ramCooldownUntil, _ramSince;
        private int _ramTarget = -1;

        public AiIntent Intent { get; private set; }

        public AiDriver(AiPersonality personality, TrackLayout layout, int seed)
        {
            _p = personality;
            _layout = layout;
            _random = new Random(seed);
            _phase = (float)_random.NextDouble() * 6.28f;
        }

        public void NotifyHit(float now)
        {
            _panicUntil = now + 1.2f + _p.Caution * 1.6f;
            _ramTarget = -1;
        }

        public void NotifyRamLanded(float now)
        {
            _ramTarget = -1;
            _ramCooldownUntil = now + 2.5f - _p.Aggression;
        }

        public void ResetForNewCar() { _stuckFor = 0f; _reverseUntil = 0f; _ramTarget = -1; }

        public DriveInput Think(in CarSense self, IReadOnlyList<CarSense> cars, in DriveSpec spec, float paceBonus, float now, float dt)
        {
            float speed = Vector2.Dot(self.Velocity, Planar.Forward(self.Heading));
            if (Recovering(speed, now, dt, out DriveInput recovery)) return recovery;

            TrackPath path = _layout.Path;
            float look = 9f + Math.Max(0f, speed) * 0.55f;
            TrackPoint ahead = path.Sample(self.TrackDistance + look);
            float room = Math.Max(1.5f, ahead.HalfWidth - 2.4f);
            float lateral = _p.LaneBias * room + (float)Math.Sin(now * 0.7f + _phase) * _p.Wobble * 1.6f;
            lateral += Planar.Clamp(path.Curvature(self.TrackDistance + look) * 55f, -1f, 1f) * room * 0.45f;
            Intent = AiIntent.Race;
            float pace = _p.Pace * paceBonus;

            if (self.Balloons < 5 && FindPickup(self, out TrackSpot pickup))
            {
                Intent = AiIntent.Collect;
                float gap = path.Delta(self.TrackDistance, pickup.Distance);
                if (gap < look) ahead = path.Sample(self.TrackDistance + Math.Max(5f, gap));
                lateral = pickup.Lateral;
            }

            Vector2 aim = Vector2.Zero;
            bool direct = false;
            if (now < _panicUntil || ThreatBehind(self, cars))
            {
                Intent = AiIntent.Evade;
                lateral += (float)Math.Sin(now * 4.2f + _phase) * room * 0.6f;
                pace *= 1.03f;
            }
            else if (FindRamTarget(self, cars, now, out CarSense prey))
            {
                Intent = AiIntent.Ram;
                float distance = Vector2.Distance(prey.Position, self.Position);
                float lead = Planar.Clamp(distance / Math.Max(8f, speed), 0f, 0.7f);
                aim = prey.Position + prey.Velocity * lead - Planar.Forward(prey.Heading) * 1.2f;
                direct = distance < 16f;
                if (!direct) lateral = prey.Lateral;
                pace *= 1.3f;
            }

            lateral = Avoid(self, cars, Planar.Clamp(lateral, -room, room), speed, out bool blocked);
            if (!direct || blocked) aim = ahead.At(Planar.Clamp(lateral, -room, room));

            float error = Planar.WrapAngle(Planar.Heading(aim - self.Position) - self.Heading);
            float wanted = spec.MaxSpeed * pace;
            for (float d = 8f; d <= 40f; d += 8f)
            {
                float bend = Math.Abs(path.Curvature(self.TrackDistance + d));
                if (bend < 0.008f) continue;
                float corner = (float)Math.Sqrt(24f / bend);
                wanted = Math.Min(wanted, (float)Math.Sqrt(corner * corner + 2f * spec.BrakeForce * 0.5f * (d - 8f)));
            }
            if (Math.Abs(error) > 0.7f) wanted = Math.Min(wanted, 11f);

            return new DriveInput
            {
                Steer = Planar.Clamp(error * 2.6f, -1f, 1f),
                Throttle = speed < wanted ? 1f : 0f,
                Brake = speed > wanted + 2.5f ? Planar.Clamp((speed - wanted) / 8f, 0.2f, 1f) : 0f,
                Drift = Math.Abs(error) > 0.45f && speed > spec.MaxSpeed * 0.55f
            };
        }

        private bool Recovering(float speed, float now, float dt, out DriveInput input)
        {
            input = default;
            if (now < _reverseUntil)
            {
                Intent = AiIntent.Recover;
                input = new DriveInput { Brake = 1f, Steer = _reverseSteer };
                return true;
            }
            _stuckFor = Math.Abs(speed) < 1.6f ? _stuckFor + dt : 0f;
            if (_stuckFor < 1.1f) return false;
            _stuckFor = -0.8f;
            _reverseUntil = now + 0.8f + (float)_random.NextDouble() * 0.6f;
            _reverseSteer = _random.NextDouble() < 0.5 ? -1f : 1f;
            return false;
        }

        private bool FindPickup(in CarSense self, out TrackSpot best)
        {
            best = default;
            float bestCost = 10f + 34f * _p.Greed;
            bool found = false;
            foreach (TrackSpot spot in _layout.Pickups)
            {
                float gap = _layout.Path.Delta(self.TrackDistance, spot.Distance);
                if (gap < 3f) continue;
                float cost = gap + Math.Abs(spot.Lateral - self.Lateral) * 1.4f;
                if (cost >= bestCost) continue;
                bestCost = cost;
                best = spot;
                found = true;
            }
            return found;
        }

        private bool ThreatBehind(in CarSense self, IReadOnlyList<CarSense> cars)
        {
            if (self.Balloons > 1 + (int)(_p.Caution * 2f)) return false;
            Vector2 forward = Planar.Forward(self.Heading);
            for (int i = 0; i < cars.Count; i++)
            {
                CarSense other = cars[i];
                if (other.Car == self.Car || !other.HasDriver) continue;
                Vector2 offset = other.Position - self.Position;
                float behind = -Vector2.Dot(offset, forward);
                if (behind < 2f || behind > 8f + 10f * _p.Caution) continue;
                if (Vector2.Dot(other.Velocity - self.Velocity, forward) > 1.5f) return true;
            }
            return false;
        }

        private bool FindRamTarget(in CarSense self, IReadOnlyList<CarSense> cars, float now, out CarSense best)
        {
            best = default;
            if (now < _ramCooldownUntil) return false;
            Vector2 forward = Planar.Forward(self.Heading);
            float bestScore = float.MaxValue;
            for (int i = 0; i < cars.Count; i++)
            {
                CarSense other = cars[i];
                if (other.Car == self.Car || !other.HasDriver || other.Immune) continue;
                Vector2 offset = other.Position - self.Position;
                float distance = offset.Length();
                if (distance > _p.RamRange || Vector2.Dot(offset, forward) < distance * 0.75f) continue;
                if (Vector2.Dot(Planar.Forward(other.Heading), forward) < 0.4f) continue;
                float score = distance + other.Balloons * 3f - (other.Car == _ramTarget ? 6f : 0f);
                if (score >= bestScore) continue;
                bestScore = score;
                best = other;
            }
            if (bestScore == float.MaxValue) { _ramTarget = -1; return false; }
            if (_ramTarget != best.Car) { _ramTarget = best.Car; _ramSince = now; }
            if (now - _ramSince < 2.5f + 5f * _p.Aggression) return true;
            _ramCooldownUntil = now + 3.5f - 2f * _p.Aggression;
            _ramTarget = -1;
            return false;
        }

        private float Avoid(in CarSense self, IReadOnlyList<CarSense> cars, float lateral, float speed, out bool blocked)
        {
            blocked = false;
            float horizon = 10f + Math.Max(0f, speed) * 0.9f;
            foreach (TrackSpot spot in _layout.Obstacles)
            {
                float gap = _layout.Path.Delta(self.TrackDistance, spot.Distance);
                if (gap < -spot.Radius || gap > horizon) continue;
                lateral = Dodge(self.Lateral, lateral, spot.Lateral, spot.Radius + 2.3f, ref blocked);
            }
            for (int i = 0; i < cars.Count; i++)
            {
                CarSense other = cars[i];
                if (other.Car == self.Car || (other.HasDriver && other.Speed > 5f)) continue;
                float gap = _layout.Path.Delta(self.TrackDistance, other.TrackDistance);
                if (gap < 0f || gap > horizon * 0.8f) continue;
                lateral = Dodge(self.Lateral, lateral, other.Lateral, 3.6f, ref blocked);
            }
            return lateral;
        }

        private static float Dodge(float current, float wanted, float centre, float clearance, ref bool blocked)
        {
            if (Math.Abs(wanted - centre) >= clearance) return wanted;
            blocked = true;
            return centre + (current >= centre ? clearance : -clearance);
        }
    }
}
