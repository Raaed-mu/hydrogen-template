using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.Core
{
    public readonly struct TrackSpot
    {
        public readonly float Distance, Lateral, Radius;
        public TrackSpot(float distance, float lateral, float radius) { Distance = distance; Lateral = lateral; Radius = radius; }
    }

    public sealed class TrackLayout
    {
        public string Name;
        public TrackPath Path;
        public readonly List<TrackSpot> NitroPads = new List<TrackSpot>();
        public readonly List<TrackSpot> Pickups = new List<TrackSpot>();
        public readonly List<TrackSpot> Obstacles = new List<TrackSpot>();

        public Vector2 WorldOf(TrackSpot spot) => Path.Sample(spot.Distance).At(spot.Lateral);

        public (Vector2 position, float heading) GridSlot(int index)
        {
            TrackPoint p = Path.Sample(-9f - index * 6.5f);
            return (p.At(index % 2 == 0 ? -3.4f : 3.4f), Planar.Heading(p.Tangent));
        }

        /// <summary>
        /// Start straight, sweeping harbour bend, wide beach arena split by a central island,
        /// narrow bridge bottleneck, village S-bends and a tight hairpin home.
        /// </summary>
        public static TrackLayout CoconutCove()
        {
            var layout = new TrackLayout
            {
                Name = "Coconut Cove",
                Path = new TrackPath(new[]
                {
                    new TrackNode(-85, -70, 9), new TrackNode(-40, -74, 9), new TrackNode(10, -74, 9), new TrackNode(58, -70, 9),
                    new TrackNode(96, -48, 9), new TrackNode(108, -8, 11), new TrackNode(100, 34, 16), new TrackNode(72, 66, 17),
                    new TrackNode(32, 76, 12), new TrackNode(2, 62, 6.2f), new TrackNode(-10, 32, 6.2f), new TrackNode(-20, 2, 8),
                    new TrackNode(-46, -12, 8.5f), new TrackNode(-66, 8, 8.5f), new TrackNode(-68, 42, 8.5f), new TrackNode(-92, 62, 9),
                    new TrackNode(-122, 48, 9), new TrackNode(-132, 8, 10), new TrackNode(-126, -40, 9.5f)
                })
            };
            float length = layout.Path.Length;
            void Nitro(float f, float lat) => layout.NitroPads.Add(new TrackSpot(f * length, lat, 2.4f));
            void Pickup(float f, float lat) => layout.Pickups.Add(new TrackSpot(f * length, lat, 1.6f));
            void Block(float f, float lat, float r) => layout.Obstacles.Add(new TrackSpot(f * length, lat, r));

            Nitro(0.09f, 3.5f); Nitro(0.385f, -9.5f); Nitro(0.565f, 0f); Nitro(0.9f, -3f);
            Pickup(0.13f, -5f); Pickup(0.13f, 0f); Pickup(0.13f, 5f);
            Pickup(0.345f, 9.5f); Pickup(0.365f, 10f); Pickup(0.47f, 0f);
            Pickup(0.66f, -4f); Pickup(0.66f, 4f); Pickup(0.83f, -4.5f); Pickup(0.83f, 4.5f);
            Block(0.335f, 0f, 3.2f); Block(0.352f, 0f, 3.6f); Block(0.369f, 0f, 3.2f);
            Block(0.76f, 6f, 1.5f); Block(0.865f, -6.5f, 1.5f);
            return layout;
        }
    }
}
