using System.Collections.Generic;
using System.IO;
using BalloonBlitz.ProceduralArt;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace BalloonBlitz.EditorTools
{
    /// <summary>
    /// Bakes the palette into one small atlas so almost every prop draws with one of two shared materials.
    /// Only colours that need tinting, glow or transparency keep their own material.
    /// </summary>
    public sealed class MaterialForge
    {
        private const int Columns = 16, Cell = 4;
        private const string AtlasPath = ForgePaths.Materials + "/PaletteAtlas.png";

        private readonly Dictionary<string, Material> _materials = new Dictionary<string, Material>();
        private readonly Dictionary<string, Vector2> _cells = new Dictionary<string, Vector2>();

        public Material Particle { get; private set; }
        public Material Confetti { get; private set; }
        public Material Shield { get; private set; }

        public void Build()
        {
            Texture2D atlas = BuildAtlas();
            _materials["PaletteMatte"] = Lit("PaletteMatte", Color.white, 0.12f, 0f, 0f, 1f, atlas);
            _materials["PaletteGloss"] = Lit("PaletteGloss", Color.white, 0.68f, 0f, 0f, 1f, atlas);
            foreach (KeyValuePair<string, Swatch> pair in Palette.Swatches)
                if (IsUnique(pair.Key)) _materials[pair.Key] = Lit(pair.Key, pair.Value.Rgb.ToColor(), pair.Value.Smoothness, pair.Value.Metallic, pair.Value.Emission, pair.Value.Alpha, null);
            Shield = Lit("Shield", new Color(0.55f, 0.95f, 1f), 0.95f, 0f, 0.25f, 0.24f, null);
            Particle = ParticleMaterial("ParticleSoft", AssetDatabase.LoadAssetAtPath<Texture2D>(ForgePaths.Ui + "/SoftDot.png"), true);
            Confetti = ParticleMaterial("ParticleConfetti", null, false);
        }

        public Material For(string key) => _materials[Resolve(key)];

        public string Resolve(string key)
        {
            if (_materials.ContainsKey(key)) return key;
            return Palette.Swatches[key].Smoothness >= 0.45f ? "PaletteGloss" : "PaletteMatte";
        }

        public Vector2 UvFor(string key) => _cells.TryGetValue(key, out Vector2 uv) ? uv : Vector2.zero;

        private static bool IsUnique(string key)
        {
            Swatch s = Palette.Swatches[key];
            return key == Palette.Paint || key == Palette.Accent || key == Palette.Suit || s.Emission > 0f || s.Alpha < 1f || s.Metallic > 0.2f || key == "Sea" || key == "SeaShallow";
        }

        private Texture2D BuildAtlas()
        {
            var keys = new List<string>(Palette.Swatches.Keys);
            int rows = Mathf.NextPowerOfTwo(Mathf.CeilToInt(keys.Count / (float)Columns)), width = Columns * Cell, height = rows * Cell;
            var texture = new Texture2D(width, height, TextureFormat.RGBA32, false);
            for (int i = 0; i < keys.Count; i++)
            {
                int cx = i % Columns, cy = i / Columns;
                Color color = Palette.Swatches[keys[i]].Rgb.ToColor();
                for (int x = 0; x < Cell; x++) for (int y = 0; y < Cell; y++) texture.SetPixel(cx * Cell + x, cy * Cell + y, color);
                _cells[keys[i]] = new Vector2((cx + 0.5f) / Columns, (cy + 0.5f) / rows);
            }
            File.WriteAllBytes(AtlasPath, texture.EncodeToPNG());
            Object.DestroyImmediate(texture);
            AssetDatabase.ImportAsset(AtlasPath, ImportAssetOptions.ForceSynchronousImport);
            var importer = (TextureImporter)AssetImporter.GetAtPath(AtlasPath);
            importer.mipmapEnabled = false;
            importer.filterMode = FilterMode.Point;
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.npotScale = TextureImporterNPOTScale.None;
            importer.SaveAndReimport();
            return ForgePaths.Load<Texture2D>(AtlasPath);
        }

        private static Material Lit(string name, Color color, float smoothness, float metallic, float emission, float alpha, Texture2D map)
        {
            var material = new Material(RequireShader("Universal Render Pipeline/Lit")) { name = name, enableInstancing = true };
            color.a = alpha;
            material.SetColor("_BaseColor", color);
            material.SetTexture("_BaseMap", map);
            material.SetFloat("_Smoothness", smoothness);
            material.SetFloat("_Metallic", metallic);
            if (emission > 0f)
            {
                material.EnableKeyword("_EMISSION");
                material.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
                material.SetColor("_EmissionColor", new Color(color.r, color.g, color.b) * emission);
            }
            if (alpha < 1f) MakeTransparent(material);
            return ForgePaths.Save(material, $"{ForgePaths.Materials}/{name}.mat");
        }

        private static Material ParticleMaterial(string name, Texture2D map, bool transparent)
        {
            var material = new Material(RequireShader("Universal Render Pipeline/Particles/Unlit")) { name = name };
            material.SetColor("_BaseColor", Color.white);
            material.SetTexture("_BaseMap", map);
            if (transparent) MakeTransparent(material);
            material.SetFloat("_Cull", (float)CullMode.Off);
            return ForgePaths.Save(material, $"{ForgePaths.Materials}/{name}.mat");
        }

        public static void MakeTransparent(Material material, bool keepSpecular = false)
        {
            material.SetFloat("_Surface", 1f);
            material.SetFloat("_Blend", 0f);
            material.SetFloat("_SrcBlend", (float)(keepSpecular ? BlendMode.One : BlendMode.SrcAlpha));
            material.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            material.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
            material.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            material.SetFloat("_BlendModePreserveSpecular", keepSpecular ? 1f : 0f);
            if (keepSpecular) material.EnableKeyword("_ALPHAPREMULTIPLY_ON");
            material.SetFloat("_ZWrite", 0f);
            material.SetFloat("_Cull", (float)CullMode.Off);
            material.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            material.SetOverrideTag("RenderType", "Transparent");
            material.SetShaderPassEnabled("ShadowCaster", false);
            material.renderQueue = (int)RenderQueue.Transparent;
        }

        private static Shader RequireShader(string name)
        {
            Shader shader = Shader.Find(name);
            if (shader == null) throw new System.InvalidOperationException($"Shader '{name}' not found. Is URP installed and imported?");
            return shader;
        }
    }
}
