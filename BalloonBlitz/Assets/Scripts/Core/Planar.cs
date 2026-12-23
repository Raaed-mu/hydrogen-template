using System;
using System.Numerics;

namespace BalloonBlitz.Core
{
    /// <summary>XZ-plane helpers. Heading is Unity yaw in radians: forward = (sin h, cos h).</summary>
    public static class Planar
    {
        public static Vector2 Forward(float heading) => new Vector2((float)Math.Sin(heading), (float)Math.Cos(heading));
        public static Vector2 Right(Vector2 forward) => new Vector2(forward.Y, -forward.X);
        public static float Heading(Vector2 direction) => (float)Math.Atan2(direction.X, direction.Y);

        public static Vector2 Normalize(Vector2 v)
        {
            float length = v.Length();
            return length > 1e-5f ? v / length : Vector2.Zero;
        }

        public static float WrapAngle(float a)
        {
            const float twoPi = (float)(Math.PI * 2.0);
            a %= twoPi;
            if (a > Math.PI) a -= twoPi;
            if (a < -Math.PI) a += twoPi;
            return a;
        }

        public static float Clamp(float v, float min, float max) => v < min ? min : v > max ? max : v;
        public static float Lerp(float a, float b, float t) => a + (b - a) * Clamp(t, 0f, 1f);
        public static float MoveTowards(float v, float target, float step) =>
            Math.Abs(target - v) <= step ? target : v + Math.Sign(target - v) * step;
    }
}
