using System.Collections.Generic;
using BalloonBlitz.ProceduralArt;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Shares one tinted material per colour so recoloured racers still batch.</summary>
    public static class TintCache
    {
        public const string VehiclePaint = "CarPaint";

        private static readonly int BaseColor = Shader.PropertyToID("_BaseColor");
        private static readonly Dictionary<(Material, Color32), Material> Cache = new Dictionary<(Material, Color32), Material>();

        public static Material Get(Material source, Color color)
        {
            var key = (source, (Color32)color);
            if (Cache.TryGetValue(key, out Material tinted) && tinted != null) return tinted;
            tinted = new Material(source) { name = source.name, hideFlags = HideFlags.DontSave };
            tinted.SetColor(BaseColor, color);
            Cache[key] = tinted;
            return tinted;
        }

        public static void Paint(GameObject root, Color paint, Color? suit = null)
        {
            foreach (Renderer renderer in root.GetComponentsInChildren<Renderer>(true))
            {
                Material[] materials = renderer.sharedMaterials;
                bool changed = false;
                for (int i = 0; i < materials.Length; i++)
                {
                    if (materials[i] == null) continue;
                    if (materials[i].name == Palette.Paint || materials[i].name == VehiclePaint) { materials[i] = Get(materials[i], paint); changed = true; }
                    else if (suit.HasValue && materials[i].name == Palette.Suit) { materials[i] = Get(materials[i], suit.Value); changed = true; }
                }
                if (changed) renderer.sharedMaterials = materials;
            }
        }
    }
}
