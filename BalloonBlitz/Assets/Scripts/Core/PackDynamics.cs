using System;
using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.Core
{
    [Serializable]
    public struct PackSettings
    {
        public float SlipstreamRange, SlipstreamBoost, SlipstreamDot;
        public float CatchUpDistance, CatchUpBoost, LeaderDrag;

        public static PackSettings Default => new PackSettings
        {
            SlipstreamRange = 20f, SlipstreamBoost = 0.26f, SlipstreamDot = 0.9f,
            CatchUpDistance = 70f, CatchUpBoost = 0.14f, LeaderDrag = 0.1f
        };
    }

    /// <summary>Keeps the field close enough to fight: slipstream for everyone, light rubber-banding for AI.</summary>
    public static class PackDynamics
    {
        public static float Slipstream(in CarSense self, IReadOnlyList<CarSense> cars, in PackSettings s)
        {
            float best = 0f;
            Vector2 forward = Planar.Forward(self.Heading);
            for (int i = 0; i < cars.Count; i++)
            {
                CarSense other = cars[i];
                if (other.Car == self.Car || !other.HasDriver) continue;
                Vector2 offset = other.Position - self.Position;
                float distance = offset.Length();
                if (distance > s.SlipstreamRange || distance < 0.1f) continue;
                if (Vector2.Dot(offset, forward) < distance * s.SlipstreamDot) continue;
                if (Vector2.Dot(Planar.Forward(other.Heading), forward) < 0.6f) continue;
                best = Math.Max(best, s.SlipstreamBoost * (1f - 0.35f * distance / s.SlipstreamRange));
            }
            return 1f + best;
        }

        public static float AiPace(float selfTotal, float referenceTotal, in PackSettings s)
        {
            float gap = Planar.Clamp((referenceTotal - selfTotal) / s.CatchUpDistance, -1f, 1f);
            return 1f + (gap > 0f ? gap * s.CatchUpBoost : gap * s.LeaderDrag);
        }
    }
}
