using UnityEngine;

namespace BalloonBlitz
{
    public static class VectorExtensions
    {
        public static System.Numerics.Vector2 ToPlanar(this Vector3 v) => new System.Numerics.Vector2(v.x, v.z);
        public static Vector3 ToWorld(this System.Numerics.Vector2 v, float y = 0f) => new Vector3(v.X, y, v.Y);
        public static Vector3 ToUnity(this System.Numerics.Vector3 v) => new Vector3(v.X, v.Y, v.Z);
        public static Vector3 Flat(this Vector3 v) => new Vector3(v.x, 0f, v.z);
        public static float Damp(float rate, float dt) => 1f - Mathf.Exp(-rate * dt);

        public static Color ToColor(this uint rgb) => new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);
    }
}
