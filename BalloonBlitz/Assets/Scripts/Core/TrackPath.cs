using System;
using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.Core
{
    public readonly struct TrackNode
    {
        public readonly Vector2 Position;
        public readonly float HalfWidth;
        public TrackNode(float x, float z, float halfWidth) { Position = new Vector2(x, z); HalfWidth = halfWidth; }
    }

    public struct TrackPoint
    {
        public Vector2 Position, Tangent, Right;
        public float HalfWidth;
        public Vector2 At(float lateral) => Position + Right * lateral;
    }

    /// <summary>Closed Catmull-Rom centre line resampled at a constant spacing.</summary>
    public sealed class TrackPath
    {
        private readonly Vector2[] _points;
        private readonly Vector2[] _tangents;
        private readonly float[] _halfWidths;
        private readonly float _step;

        public float Length { get; }
        public int SampleCount => _points.Length;

        public TrackPath(IReadOnlyList<TrackNode> nodes, float spacing = 2f)
        {
            if (nodes.Count < 4) throw new ArgumentException("A closed track needs at least four nodes.", nameof(nodes));
            const int sub = 40;
            int n = nodes.Count;
            var dense = new Vector2[n * sub + 1];
            var width = new float[n * sub + 1];
            var arc = new float[n * sub + 1];
            for (int i = 0; i <= n * sub; i++)
            {
                int k = i / sub % n;
                float t = i % sub / (float)sub;
                TrackNode a = nodes[(k + n - 1) % n], b = nodes[k], c = nodes[(k + 1) % n], d = nodes[(k + 2) % n];
                dense[i] = 0.5f * (2f * b.Position + (c.Position - a.Position) * t
                    + (2f * a.Position - 5f * b.Position + 4f * c.Position - d.Position) * t * t
                    + (3f * b.Position - a.Position - 3f * c.Position + d.Position) * t * t * t);
                float smooth = t * t * (3f - 2f * t);
                width[i] = b.HalfWidth + (c.HalfWidth - b.HalfWidth) * smooth;
                if (i > 0) arc[i] = arc[i - 1] + Vector2.Distance(dense[i], dense[i - 1]);
            }

            Length = arc[arc.Length - 1];
            int count = Math.Max(8, (int)Math.Round(Length / spacing));
            _step = Length / count;
            _points = new Vector2[count];
            _tangents = new Vector2[count];
            _halfWidths = new float[count];
            int cursor = 0;
            for (int i = 0; i < count; i++)
            {
                float d = i * _step;
                while (arc[cursor + 1] < d) cursor++;
                float t = (d - arc[cursor]) / Math.Max(1e-6f, arc[cursor + 1] - arc[cursor]);
                _points[i] = Vector2.Lerp(dense[cursor], dense[cursor + 1], t);
                _halfWidths[i] = width[cursor] + (width[cursor + 1] - width[cursor]) * t;
            }
            for (int i = 0; i < count; i++)
                _tangents[i] = Planar.Normalize(_points[(i + 1) % count] - _points[(i + count - 1) % count]);
        }

        public float Wrap(float distance)
        {
            distance %= Length;
            return distance < 0f ? distance + Length : distance;
        }

        public float Delta(float from, float to)
        {
            float d = Wrap(to - from);
            return d > Length * 0.5f ? d - Length : d;
        }

        public TrackPoint Sample(float distance)
        {
            float f = Wrap(distance) / _step;
            int i = (int)f % _points.Length;
            int j = (i + 1) % _points.Length;
            float t = f - (int)f;
            Vector2 tangent = Planar.Normalize(Vector2.Lerp(_tangents[i], _tangents[j], t));
            return new TrackPoint
            {
                Position = Vector2.Lerp(_points[i], _points[j], t),
                Tangent = tangent,
                Right = Planar.Right(tangent),
                HalfWidth = _halfWidths[i] + (_halfWidths[j] - _halfWidths[i]) * t
            };
        }

        /// <summary>Signed curvature in 1/m; positive bends right.</summary>
        public float Curvature(float distance)
        {
            Vector2 a = Sample(distance - 5f).Tangent, b = Sample(distance + 5f).Tangent;
            return Planar.WrapAngle(Planar.Heading(b) - Planar.Heading(a)) / 10f;
        }

        public float Project(Vector2 position, out float lateral) => Search(position, 0, _points.Length, out lateral);

        /// <summary>Searches near a known distance so close-by track sections cannot steal progress.</summary>
        public float ProjectNear(Vector2 position, float hint, float window, out float lateral)
        {
            int reach = Math.Max(2, (int)(window / _step));
            if (reach * 2 >= _points.Length) return Project(position, out lateral);
            return Search(position, (int)(Wrap(hint) / _step) - reach, reach * 2 + 1, out lateral);
        }

        private float Search(Vector2 position, int start, int count, out float lateral)
        {
            int n = _points.Length, best = 0;
            float bestSq = float.MaxValue;
            for (int k = 0; k < count; k++)
            {
                int i = ((start + k) % n + n) % n;
                float sq = Vector2.DistanceSquared(position, _points[i]);
                if (sq < bestSq) { bestSq = sq; best = i; }
            }
            Vector2 offset = position - _points[best];
            lateral = Vector2.Dot(offset, Planar.Right(_tangents[best]));
            return Wrap(best * _step + Planar.Clamp(Vector2.Dot(offset, _tangents[best]), -_step, _step));
        }
    }
}
