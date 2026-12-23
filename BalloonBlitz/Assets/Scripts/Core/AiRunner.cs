using System;
using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.Core
{
    public struct RunnerInput
    {
        public Vector2 Move;
        public bool Attack;
        public bool Jump;
    }

    /// <summary>Drives an ejected opponent on foot: pick a reachable car, intercept it, swing the hammer.</summary>
    public sealed class AiRunner
    {
        private readonly AiPersonality _p;
        private readonly TrackLayout _layout;
        private int _target = -1;
        private float _retargetAt, _swingAt;

        public int Target => _target;

        public AiRunner(AiPersonality personality, TrackLayout layout) { _p = personality; _layout = layout; }

        public RunnerInput Think(Vector2 position, IReadOnlyList<CarSense> cars, Func<int, bool> claimable, float attackRange, float now)
        {
            if (now >= _retargetAt || _target < 0)
            {
                _retargetAt = now + 0.6f;
                _target = Choose(position, cars, claimable);
            }
            for (int i = 0; i < cars.Count; i++)
            {
                if (cars[i].Car != _target) continue;
                CarSense car = cars[i];
                float lead = Planar.Clamp(Vector2.Distance(car.Position, position) / 20f, 0f, 0.8f);
                Vector2 offset = car.Position + car.Velocity * lead - position;
                var input = new RunnerInput { Move = offset.Length() > 2.2f ? Steer(position, Planar.Normalize(offset)) : Vector2.Zero };
                if (now >= _swingAt && Vector2.Distance(car.Position, position) < attackRange && (car.HasDriver || claimable(car.Car)))
                {
                    input.Attack = true;
                    _swingAt = now + 0.55f + (1f - _p.Aggression) * 0.5f;
                }
                return input;
            }
            return default;
        }

        private int Choose(Vector2 position, IReadOnlyList<CarSense> cars, Func<int, bool> claimable)
        {
            int best = -1;
            float bestCost = float.MaxValue;
            for (int i = 0; i < cars.Count; i++)
            {
                CarSense car = cars[i];
                float cost = Vector2.Distance(car.Position, position);
                if (!car.HasDriver) cost += claimable(car.Car) ? -12f : 6f;
                else
                {
                    Vector2 toMe = Planar.Normalize(position - car.Position);
                    cost += car.Balloons * 4f + Math.Max(0f, car.Speed - 6f) * (Vector2.Dot(Planar.Normalize(car.Velocity), toMe) > 0.6f ? 0.6f : 3f);
                    cost -= 14f * _p.Aggression;
                }
                if (cost >= bestCost) continue;
                bestCost = cost;
                best = car.Car;
            }
            return best;
        }

        private Vector2 Steer(Vector2 position, Vector2 direction)
        {
            foreach (TrackSpot spot in _layout.Obstacles)
            {
                Vector2 offset = _layout.WorldOf(spot) - position;
                float ahead = Vector2.Dot(offset, direction);
                if (ahead < 0f || ahead > spot.Radius + 3f) continue;
                Vector2 side = offset - direction * ahead;
                if (side.Length() > spot.Radius + 0.8f) continue;
                Vector2 away = side.LengthSquared() > 0.01f ? -Planar.Normalize(side) : Planar.Right(direction);
                return Planar.Normalize(direction * 0.4f + away);
            }
            return direction;
        }
    }
}
