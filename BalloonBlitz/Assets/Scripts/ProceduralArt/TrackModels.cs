using System;
using System.Collections.Generic;
using System.Numerics;
using BalloonBlitz.Core;

namespace BalloonBlitz.ProceduralArt
{
    public readonly struct BarrierSegment
    {
        public readonly Vector2 Centre;
        public readonly float Heading, Length;
        public BarrierSegment(Vector2 centre, float heading, float length) { Centre = centre; Heading = heading; Length = length; }
    }

    /// <summary>Collision lines of the circuit. The visible track is authored in Tools/ArtPipeline from the same TrackLayout.</summary>
    public static class TrackModels
    {
        public const float BarrierThickness = 1.2f;

        public static List<BarrierSegment> Barriers(TrackLayout layout, float spacing = 3.5f)
        {
            var list = new List<BarrierSegment>();
            int n = (int)Math.Ceiling(layout.Path.Length / spacing);
            for (int i = 0; i < n; i++)
            {
                TrackPoint a = layout.Path.Sample(i * layout.Path.Length / n), b = layout.Path.Sample((i + 1) * layout.Path.Length / n);
                foreach (int s in new[] { -1, 1 })
                {
                    Vector2 p = a.At(s * (a.HalfWidth + BarrierThickness * 0.5f)), q = b.At(s * (b.HalfWidth + BarrierThickness * 0.5f));
                    list.Add(new BarrierSegment((p + q) * 0.5f, Planar.Heading(q - p), Vector2.Distance(p, q) + 0.35f));
                }
            }
            return list;
        }
    }
}
