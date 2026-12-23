using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.ProceduralArt
{
    /// <summary>A named mesh with a pivot, forming a simple transform hierarchy.</summary>
    public sealed class ModelPart
    {
        public readonly string Name;
        public readonly Vector3 Pivot;
        public readonly MeshData Mesh;
        public readonly List<ModelPart> Children = new List<ModelPart>();

        public ModelPart(string name, Vector3 pivot, MeshData mesh = null) { Name = name; Pivot = pivot; Mesh = mesh; }

        public ModelPart Add(ModelPart child) { Children.Add(child); return this; }
    }
}
