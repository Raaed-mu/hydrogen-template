using System;
using System.Numerics;

namespace BalloonBlitz.Core
{
    [Serializable]
    public struct RamSettings
    {
        public float BehindDot;
        public float DirectionDot;
        public float FrontDot;
        public float MinRelativeSpeed;

        public static RamSettings Default => new RamSettings { BehindDot = 0.55f, DirectionDot = 0.6f, FrontDot = 0.35f, MinRelativeSpeed = 3.5f };
    }

    public struct RamContact
    {
        public Vector2 AttackerPosition, AttackerVelocity, AttackerForward;
        public Vector2 TargetPosition, TargetVelocity, TargetForward;
    }

    public enum RamVerdict { Valid, NotBehind, NotFacing, WrongDirection, TooSlow }

    public static class RamRules
    {
        /// <summary>Velocities must be the ones from before the collision was resolved.</summary>
        public static RamVerdict Evaluate(in RamContact c, in RamSettings s)
        {
            Vector2 toTarget = Planar.Normalize(c.TargetPosition - c.AttackerPosition);
            if (Vector2.Dot(toTarget, c.TargetForward) < s.BehindDot) return RamVerdict.NotBehind;
            if (Vector2.Dot(toTarget, c.AttackerForward) < s.FrontDot) return RamVerdict.NotFacing;
            Vector2 relative = c.AttackerVelocity - c.TargetVelocity;
            if (Vector2.Dot(relative, toTarget) < s.MinRelativeSpeed) return RamVerdict.TooSlow;
            return Vector2.Dot(Planar.Normalize(relative), c.TargetForward) < s.DirectionDot
                ? RamVerdict.WrongDirection : RamVerdict.Valid;
        }
    }
}
