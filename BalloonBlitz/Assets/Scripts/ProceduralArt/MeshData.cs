using System;
using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.ProceduralArt
{
    /// <summary>Engine-neutral mesh: one triangle list per palette key. Clockwise front faces, left-handed, Y up.</summary>
    public sealed class MeshData
    {
        public readonly List<Vector3> Vertices = new List<Vector3>();
        public readonly List<Vector3> Normals = new List<Vector3>();
        public readonly SortedDictionary<string, List<int>> Submeshes = new SortedDictionary<string, List<int>>(StringComparer.Ordinal);

        private Matrix4x4 _matrix = Matrix4x4.Identity;
        private bool _mirrored;

        public int TriangleCount { get { int n = 0; foreach (List<int> s in Submeshes.Values) n += s.Count / 3; return n; } }

        public MeshData At(float x, float y, float z, float yaw = 0f, float pitch = 0f, float roll = 0f, float scale = 1f) =>
            With(Matrix4x4.CreateScale(scale) * Rotation(yaw, pitch, roll) * Matrix4x4.CreateTranslation(x, y, z));

        public MeshData With(Matrix4x4 matrix)
        {
            _matrix = matrix;
            _mirrored = matrix.GetDeterminant() < 0f;
            return this;
        }

        public static Matrix4x4 Rotation(float yaw, float pitch, float roll)
        {
            const float rad = (float)Math.PI / 180f;
            return Matrix4x4.CreateRotationZ(roll * rad) * Matrix4x4.CreateRotationX(pitch * rad) * Matrix4x4.CreateRotationY(yaw * rad);
        }

        public int Vertex(Vector3 position, Vector3 normal)
        {
            Vertices.Add(Vector3.Transform(position, _matrix));
            Vector3 n = Vector3.TransformNormal(normal, _matrix);
            Normals.Add(n.LengthSquared() > 1e-10f ? Vector3.Normalize(n) : Vector3.UnitY);
            return Vertices.Count - 1;
        }

        /// <summary>Winding is corrected from the vertex normals, so shape code never has to care about order.</summary>
        public void Triangle(string key, int a, int b, int c)
        {
            Vector3 face = Vector3.Cross(Vertices[b] - Vertices[a], Vertices[c] - Vertices[a]);
            if (face.LengthSquared() < 1e-14f) return;
            if (!Submeshes.TryGetValue(key, out List<int> list)) Submeshes[key] = list = new List<int>();
            bool flip = Vector3.Dot(face, Normals[a] + Normals[b] + Normals[c]) < 0f;
            list.Add(a);
            list.Add(flip ? c : b);
            list.Add(flip ? b : c);
        }

        public void Quad(string key, int a, int b, int c, int d) { Triangle(key, a, b, c); Triangle(key, a, c, d); }

        public void FlatQuad(string key, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 facing)
        {
            Vector3 n = Vector3.Cross(b - a, c - a);
            if (n.LengthSquared() < 1e-12f) n = Vector3.Cross(c - a, d - a);
            if (Vector3.Dot(n, facing) < 0f) n = -n;
            Quad(key, Vertex(a, n), Vertex(b, n), Vertex(c, n), Vertex(d, n));
        }

        public void Append(MeshData other)
        {
            int offset = Vertices.Count;
            for (int i = 0; i < other.Vertices.Count; i++) Vertex(other.Vertices[i], other.Normals[i]);
            foreach (KeyValuePair<string, List<int>> pair in other.Submeshes)
                for (int i = 0; i < pair.Value.Count; i += 3)
                    Triangle(pair.Key, pair.Value[i] + offset, pair.Value[i + 1] + offset, pair.Value[i + 2] + offset);
        }

        public MeshData Recolor(string from, string to)
        {
            if (!Submeshes.TryGetValue(from, out List<int> list)) return this;
            Submeshes.Remove(from);
            if (Submeshes.TryGetValue(to, out List<int> existing)) existing.AddRange(list); else Submeshes[to] = list;
            return this;
        }
    }
}
