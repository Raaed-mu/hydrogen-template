using System;
using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.ProceduralArt
{
    public static class Shapes
    {
        private const float Tau = (float)(Math.PI * 2.0);

        public static MeshData Ellipsoid(this MeshData m, string key, float rx, float ry, float rz, int rings = 10, int segments = 16) =>
            m.Grid(key, rings, segments, (u, v) =>
            {
                float polar = u * (float)Math.PI, az = v * Tau;
                float s = (float)Math.Sin(polar), c = (float)Math.Cos(polar), x = (float)Math.Cos(az), z = (float)Math.Sin(az);
                return (new Vector3(rx * s * x, ry * c, rz * s * z), new Vector3(s * x / rx, c / ry, s * z / rz));
            });

        public static MeshData Grid(this MeshData m, string key, int rows, int columns, Func<float, float, (Vector3, Vector3)> surface)
        {
            int start = m.Vertices.Count;
            for (int r = 0; r <= rows; r++)
                for (int c = 0; c <= columns; c++)
                {
                    (Vector3 p, Vector3 n) = surface(r / (float)rows, c / (float)columns);
                    m.Vertex(p, n);
                }
            for (int r = 0; r < rows; r++)
                for (int c = 0; c < columns; c++)
                {
                    int a = start + r * (columns + 1) + c;
                    m.Quad(key, a, a + 1, a + columns + 2, a + columns + 1);
                }
            return m;
        }

        /// <summary>Box with softly rounded edges; sizes are full extents.</summary>
        public static MeshData RoundedBox(this MeshData m, string key, float sx, float sy, float sz, float radius, int steps = 3)
        {
            var half = new Vector3(sx, sy, sz) * 0.5f;
            radius = Math.Min(radius, Math.Min(half.X, Math.Min(half.Y, half.Z)));
            Vector3 core = half - new Vector3(radius);
            int n = steps * 2 + 1;
            for (int axis = 0; axis < 3; axis++)
                for (int sign = -1; sign <= 1; sign += 2)
                {
                    int start = m.Vertices.Count;
                    for (int i = 0; i <= n; i++)
                        for (int j = 0; j <= n; j++)
                        {
                            var d = new float[3];
                            d[axis] = sign;
                            d[(axis + 1) % 3] = Corner(i, steps);
                            d[(axis + 2) % 3] = Corner(j, steps);
                            var dir = Vector3.Normalize(new Vector3(d[0], d[1], d[2]));
                            var anchor = new Vector3(Side(d[0], i, j, axis, 0, steps) * core.X, Side(d[1], i, j, axis, 1, steps) * core.Y, Side(d[2], i, j, axis, 2, steps) * core.Z);
                            m.Vertex(anchor + dir * radius, dir);
                        }
                    for (int i = 0; i < n; i++)
                        for (int j = 0; j < n; j++)
                        {
                            int a = start + i * (n + 1) + j;
                            m.Quad(key, a, a + 1, a + n + 2, a + n + 1);
                        }
                }
            return m;
        }

        private static float Corner(int i, int steps) => i <= steps ? -(steps - i) / (float)steps : (i - steps - 1) / (float)steps;

        private static float Side(float value, int i, int j, int axis, int component, int steps)
        {
            if (component == axis) return Math.Sign(value);
            int index = component == (axis + 1) % 3 ? i : j;
            return index <= steps ? -1f : 1f;
        }

        public static MeshData Box(this MeshData m, string key, float sx, float sy, float sz) => m.RoundedBoxFlat(key, sx * 0.5f, sy * 0.5f, sz * 0.5f);

        private static MeshData RoundedBoxFlat(this MeshData m, string key, float x, float y, float z)
        {
            m.FlatQuad(key, new Vector3(-x, -y, z), new Vector3(x, -y, z), new Vector3(x, y, z), new Vector3(-x, y, z), Vector3.UnitZ);
            m.FlatQuad(key, new Vector3(-x, -y, -z), new Vector3(x, -y, -z), new Vector3(x, y, -z), new Vector3(-x, y, -z), -Vector3.UnitZ);
            m.FlatQuad(key, new Vector3(x, -y, -z), new Vector3(x, y, -z), new Vector3(x, y, z), new Vector3(x, -y, z), Vector3.UnitX);
            m.FlatQuad(key, new Vector3(-x, -y, -z), new Vector3(-x, y, -z), new Vector3(-x, y, z), new Vector3(-x, -y, z), -Vector3.UnitX);
            m.FlatQuad(key, new Vector3(-x, y, -z), new Vector3(x, y, -z), new Vector3(x, y, z), new Vector3(-x, y, z), Vector3.UnitY);
            m.FlatQuad(key, new Vector3(-x, -y, -z), new Vector3(x, -y, -z), new Vector3(x, -y, z), new Vector3(-x, -y, z), -Vector3.UnitY);
            return m;
        }

        /// <summary>Revolves (radius, height) points around Y. Profile runs bottom to top.</summary>
        public static MeshData Lathe(this MeshData m, string key, int segments, bool smooth, params Vector2[] profile)
        {
            for (int k = 0; k < profile.Length - 1; k++)
            {
                Vector2 a = profile[k], b = profile[k + 1];
                Vector2 na = smooth ? SlopeNormal(profile, k) : EdgeNormal(a, b), nb = smooth ? SlopeNormal(profile, k + 1) : EdgeNormal(a, b);
                int start = m.Vertices.Count;
                for (int i = 0; i <= segments; i++)
                {
                    float t = i / (float)segments * Tau, x = (float)Math.Cos(t), z = (float)Math.Sin(t);
                    m.Vertex(new Vector3(a.X * x, a.Y, a.X * z), new Vector3(na.X * x, na.Y, na.X * z));
                    m.Vertex(new Vector3(b.X * x, b.Y, b.X * z), new Vector3(nb.X * x, nb.Y, nb.X * z));
                }
                for (int i = 0; i < segments; i++) m.Quad(key, start + i * 2, start + i * 2 + 1, start + i * 2 + 3, start + i * 2 + 2);
            }
            return m;
        }

        private static Vector2 EdgeNormal(Vector2 a, Vector2 b)
        {
            Vector2 d = b - a;
            return d.LengthSquared() > 0f ? Vector2.Normalize(new Vector2(d.Y, -d.X)) : Vector2.UnitX;
        }

        private static Vector2 SlopeNormal(Vector2[] p, int k)
        {
            Vector2 n = Vector2.Zero;
            if (k > 0) n += EdgeNormal(p[k - 1], p[k]);
            if (k < p.Length - 1) n += EdgeNormal(p[k], p[k + 1]);
            return n.LengthSquared() > 1e-6f ? Vector2.Normalize(n) : Vector2.UnitX;
        }

        public static MeshData Cylinder(this MeshData m, string key, float bottom, float top, float height, int segments = 14) =>
            m.Lathe(key, segments, false, new Vector2(0, 0), new Vector2(bottom, 0), new Vector2(top, height), new Vector2(0, height));

        /// <summary>Capsule hanging from the origin down to -length; used for limbs that pivot at the joint.</summary>
        public static MeshData Limb(this MeshData m, string key, float topRadius, float bottomRadius, float length, int segments = 12)
        {
            const int cap = 4;
            var profile = new List<Vector2>();
            for (int i = 0; i <= cap; i++)
            {
                float a = i / (float)cap * (float)Math.PI * 0.5f;
                profile.Add(new Vector2((float)Math.Sin(a) * bottomRadius, -length - (float)Math.Cos(a) * bottomRadius));
            }
            for (int i = 0; i <= cap; i++)
            {
                float a = i / (float)cap * (float)Math.PI * 0.5f;
                profile.Add(new Vector2((float)Math.Cos(a) * topRadius, (float)Math.Sin(a) * topRadius));
            }
            return m.Lathe(key, segments, true, profile.ToArray());
        }

        public static MeshData Torus(this MeshData m, string key, float radius, float tube, int segments = 20, int sides = 8) =>
            m.Grid(key, segments, sides, (u, v) =>
            {
                float a = u * Tau, b = v * Tau;
                var dir = new Vector3((float)Math.Cos(a), 0, (float)Math.Sin(a));
                Vector3 n = dir * (float)Math.Cos(b) + Vector3.UnitY * (float)Math.Sin(b);
                return (dir * radius + n * tube, n);
            });

        /// <summary>Lofts super-ellipse sections along Z with smooth normals; ends are capped.</summary>
        public static MeshData Loft(this MeshData m, string key, float squareness, int segments, params LoftSection[] sections)
        {
            int subdivisions = 4, rows = (sections.Length - 1) * subdivisions;
            Vector3 Point(float u, float v)
            {
                LoftSection s = LoftSection.Evaluate(sections, u);
                float a = v * Tau, c = (float)Math.Cos(a), n = (float)Math.Sin(a), e = 2f / squareness;
                float x = Math.Sign(c) * (float)Math.Pow(Math.Abs(c), e), y = Math.Sign(n) * (float)Math.Pow(Math.Abs(n), e);
                float taper = y > 0f ? 1f - s.Tumblehome * y : 1f;
                return new Vector3(x * s.HalfWidth * taper, (s.Top + s.Bottom) * 0.5f + y * (s.Top - s.Bottom) * 0.5f, s.Z);
            }
            m.Grid(key, rows, segments, (u, v) =>
            {
                const float h = 0.004f;
                Vector3 along = Point(Math.Min(1f, u + h), v) - Point(Math.Max(0f, u - h), v);
                Vector3 around = Point(u, v + h) - Point(u, v - h);
                Vector3 n = Vector3.Cross(along, around), p = Point(u, v);
                LoftSection s = LoftSection.Evaluate(sections, u);
                var centre = new Vector3(0, (s.Top + s.Bottom) * 0.5f, s.Z);
                if (Vector3.Dot(n, p - centre) < 0f) n = -n;
                return (p, n);
            });
            for (int end = 0; end < 2; end++)
            {
                Vector3 facing = end == 0 ? Vector3.UnitZ * Math.Sign(sections[0].Z - sections[1].Z) : Vector3.UnitZ * Math.Sign(sections[sections.Length - 1].Z - sections[0].Z);
                LoftSection s = LoftSection.Evaluate(sections, end);
                int centre = m.Vertex(new Vector3(0, (s.Top + s.Bottom) * 0.5f, s.Z), facing), first = m.Vertices.Count;
                for (int i = 0; i <= segments; i++) m.Vertex(Point(end, i / (float)segments), facing);
                for (int i = 0; i < segments; i++) m.Triangle(key, centre, first + i, first + i + 1);
            }
            return m;
        }
    }

    public readonly struct LoftSection
    {
        public readonly float Z, HalfWidth, Bottom, Top, Tumblehome;
        public LoftSection(float z, float halfWidth, float bottom, float top, float tumblehome = 0f)
        { Z = z; HalfWidth = halfWidth; Bottom = bottom; Top = top; Tumblehome = tumblehome; }

        public static LoftSection Evaluate(LoftSection[] s, float u)
        {
            float f = Math.Max(0f, Math.Min(1f, u)) * (s.Length - 1);
            int i = Math.Min((int)f, s.Length - 2);
            float t = f - i;
            LoftSection a = s[Math.Max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.Min(s.Length - 1, i + 2)];
            float C(float p, float q, float r, float w) => 0.5f * (2f * q + (r - p) * t + (2f * p - 5f * q + 4f * r - w) * t * t + (3f * q - p - 3f * r + w) * t * t * t);
            return new LoftSection(b.Z + (c.Z - b.Z) * t, C(a.HalfWidth, b.HalfWidth, c.HalfWidth, d.HalfWidth), C(a.Bottom, b.Bottom, c.Bottom, d.Bottom),
                C(a.Top, b.Top, c.Top, d.Top), C(a.Tumblehome, b.Tumblehome, c.Tumblehome, d.Tumblehome));
        }
    }
}
