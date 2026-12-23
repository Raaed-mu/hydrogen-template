using System;
using System.Collections.Generic;
using System.IO;
using System.Numerics;
using System.Text.Json;
using BalloonBlitz.Core;

/// <summary>Exports the gameplay circuit for Tools/ArtPipeline/build_world.py: dotnet run -- ../ArtPipeline/layout.json</summary>
public static class Program
{
    public static void Main(string[] args)
    {
        TrackLayout layout = TrackLayout.CoconutCove();
        var path = new List<float[]>();
        int count = (int)Math.Round(layout.Path.Length);
        for (int i = 0; i < count; i++)
        {
            float d = i * layout.Path.Length / count; TrackPoint t = layout.Path.Sample(d);
            path.Add(new[] { t.Position.X, t.Position.Y, t.Right.X, t.Right.Y, t.HalfWidth, layout.Path.Curvature(d) });
        }
        float[] Spot(TrackSpot spot) { Vector2 w = layout.WorldOf(spot); return new[] { w.X, w.Y, Planar.Heading(layout.Path.Sample(spot.Distance).Tangent), spot.Radius }; }
        var slots = new List<float[]>();
        for (int i = 0; i < 5; i++) { var (p, h) = layout.GridSlot(i); slots.Add(new[] { p.X, p.Y, h }); }
        File.WriteAllText(args[0], JsonSerializer.Serialize(new { length = layout.Path.Length, path, pads = layout.NitroPads.ConvertAll(Spot), pickups = layout.Pickups.ConvertAll(Spot), obstacles = layout.Obstacles.ConvertAll(Spot), grid = slots }));
    }
}
