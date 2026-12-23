using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace BalloonBlitz.EditorTools
{
    [Serializable] public sealed class ScenePlacement { public string model; public float x, y, z, yaw, scale; }
    [Serializable] internal sealed class PlacementFile { public ScenePlacement[] placements; }
    [Serializable] internal sealed class TerrainFile { public float size, centreX, centreZ, low, high, sea; public int resolution; }

    [Serializable]
    public sealed class SkyInfo
    {
        public float sunElevation, sunAzimuth, exposure;
        public Vector3 SunDirection => new Vector3(-0.5545f, 0.7420f, -0.3768f).normalized;

        /// <summary>Panoramic skybox maps u = 0.5 - longitude / 360; this turns the painted sun onto SunDirection.</summary>
        public float SkyboxRotation => Mathf.Repeat(Mathf.Atan2(SunDirection.z, SunDirection.x) * Mathf.Rad2Deg - (0.5f - sunAzimuth / 360f) * 360f, 360f);
    }

    /// <summary>Imports the authored art in Assets/Art: texture settings, URP materials, FBX material binding and the terrain.</summary>
    public sealed class ArtLibrary
    {
        public static readonly string[] PropModels =
        {
            "Vegetation/Palm_A", "Vegetation/Palm_B", "Vegetation/Palm_C", "Vegetation/Palm_D", "Vegetation/PalmBush", "Vegetation/BroadPlant_A", "Vegetation/BroadPlant_B", "Vegetation/Bush", "Vegetation/BushFlower",
            "Vegetation/Fern", "Vegetation/Calathea", "Vegetation/Anthurium", "Vegetation/Gazania", "Rocks/Rock", "Rocks/Boulder", "Buildings/BeachBungalow", "Props/Gantry", "Props/SponsorBoard_A", "Props/SponsorBoard_B", "Props/SponsorBoard_C",
            "Props/SponsorBoard_D", "Props/Parasol", "Props/FeatherFlag_A", "Props/FeatherFlag_B", "Props/FeatherFlag_C", "Props/TyreWall", "Props/PlantedIsland", "Props/NitroPad", "Props/PickupRing"
        };

        private const string Lit = "Universal Render Pipeline/Lit", ComplexLit = "Universal Render Pipeline/Complex Lit";
        private readonly Dictionary<string, Material> _materials = new Dictionary<string, Material>();

        public SkyInfo Sky { get; private set; }
        public ScenePlacement[] Placements { get; private set; }

        public Material Material(string name) => _materials[name];

        public void Build()
        {
            Sky = Json<SkyInfo>("Sky/Sky.json");
            Placements = Json<PlacementFile>("Track/Placements.json").placements;
            ImportTextures();
            CarMaterials();
            PropMaterials();
            WorldMaterials();
            BindModels();
            AssetDatabase.SaveAssets();
        }

        public GameObject Instantiate(string model, Transform parent)
        {
            var asset = ForgePaths.Load<GameObject>($"{ForgePaths.Art}/{model}.fbx");
            GameObject instance = UnityEngine.Object.Instantiate(asset, parent, false);
            instance.name = asset.name;
            return instance;
        }

        public void CreateTerrain(Transform parent)
        {
            var info = Json<TerrainFile>("Terrain/Terrain.json");
            const string path = ForgePaths.Data + "/CoconutCoveTerrain.asset";
            var data = AssetDatabase.LoadAssetAtPath<TerrainData>(path);
            if (data == null)
            {
                data = new TerrainData();
                AssetDatabase.CreateAsset(data, path);
            }
            int n = info.resolution;
            data.heightmapResolution = n;
            data.size = new Vector3(info.size, info.high - info.low, info.size);
            byte[] raw = ForgePaths.Load<TextAsset>(ForgePaths.Art + "/Terrain/Heights.bytes").bytes;
            if (raw.Length != n * n * 2) throw new InvalidDataException($"Heights.bytes holds {raw.Length} bytes, expected {n * n * 2}");
            var heights = new float[n, n];
            for (int z = 0, i = 0; z < n; z++)
                for (int x = 0; x < n; x++, i += 2) heights[z, x] = (raw[i] | raw[i + 1] << 8) / 65535f;
            data.SetHeights(0, 0, heights);

            data.terrainLayers = new[] { Layer("Grass", 5f), Layer("Sand", 6f), Layer("Forest", 5f) };
            data.alphamapResolution = n - 1;
            var splat = new Texture2D(2, 2, TextureFormat.RGB24, false, true);
            splat.LoadImage(File.ReadAllBytes(ForgePaths.Art + "/Terrain/Splat.png"));
            int m = data.alphamapResolution;
            var weights = new float[m, m, 3];
            for (int z = 0; z < m; z++)
                for (int x = 0; x < m; x++)
                {
                    Color c = splat.GetPixelBilinear((x + 0.5f) / m, (z + 0.5f) / m);
                    float sum = Mathf.Max(0.001f, c.r + c.g + c.b);
                    weights[z, x, 0] = c.r / sum;
                    weights[z, x, 1] = c.g / sum;
                    weights[z, x, 2] = c.b / sum;
                }
            data.SetAlphamaps(0, 0, weights);
            UnityEngine.Object.DestroyImmediate(splat);
            EditorUtility.SetDirty(data);

            var go = new GameObject("Terrain") { layer = GameLayers.Ground };
            go.transform.SetParent(parent, false);
            go.transform.position = new Vector3(info.centreX - info.size * 0.5f, info.low, info.centreZ - info.size * 0.5f);
            var terrain = go.AddComponent<Terrain>();
            terrain.terrainData = data;
            terrain.materialTemplate = _materials["Terrain"];
            terrain.heightmapPixelError = 6f;
            terrain.basemapDistance = 220f;
            terrain.drawInstanced = true;
            terrain.shadowCastingMode = ShadowCastingMode.Off;
        }

        private static TerrainLayer Layer(string name, float tile) => ForgePaths.Save(new TerrainLayer
        {
            name = name, diffuseTexture = Texture($"Terrain/{name}_Albedo.jpg"), normalMapTexture = Texture($"Terrain/{name}_Normal.jpg"),
            tileSize = Vector2.one * tile, normalScale = 1f, smoothness = 0.05f, metallic = 0f
        }, $"{ForgePaths.Materials}/{name}.terrainlayer");

        private static T Json<T>(string path) => JsonUtility.FromJson<T>(ForgePaths.Load<TextAsset>($"{ForgePaths.Art}/{path}").text);
        private static Texture2D Texture(string path) => ForgePaths.Load<Texture2D>($"{ForgePaths.Art}/{path}");

        private static void ImportTextures()
        {
            string[] folders = { "Vegetation", "Rocks", "Buildings", "Track", "Terrain", "Sky" };
            foreach (string guid in AssetDatabase.FindAssets("t:Texture2D", Array.ConvertAll(folders, f => $"{ForgePaths.Art}/{f}")))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid), file = Path.GetFileNameWithoutExtension(path);
                var importer = (TextureImporter)AssetImporter.GetAtPath(path);
                bool foliage = path.Contains("/Vegetation/") && file.EndsWith("_Albedo") && path.EndsWith(".png"), sky = path.Contains("/Sky/");
                importer.textureType = file.EndsWith("_Normal") ? TextureImporterType.NormalMap : TextureImporterType.Default;
                importer.sRGBTexture = file != "Splat" && !file.EndsWith("_Normal");
                importer.mipmapEnabled = !sky;
                importer.streamingMipmaps = !sky;
                importer.anisoLevel = path.Contains("/Track/") ? 8 : 2;
                importer.wrapMode = file == "Sea_Albedo" || foliage ? TextureWrapMode.Clamp : TextureWrapMode.Repeat;
                importer.alphaIsTransparency = foliage || file == "RoadPaint" || file == "StartLine";
                importer.mipMapsPreserveCoverage = foliage;
                importer.alphaTestReferenceValue = 0.4f;
                importer.maxTextureSize = sky ? 4096 : 2048;
                importer.textureCompression = TextureImporterCompression.CompressedHQ;
                importer.SaveAndReimport();
            }
        }

        private void CarMaterials()
        {
            Solid("CarPaint", 0xD9101C, 0.35f, 0.74f, coat: 1f);
            Solid("CarGloss", 0x08090B, 0.1f, 0.88f);
            Solid("CarPlastic", 0x15171A, 0f, 0.45f);
            Solid("CarCarbon", 0x1B1D21, 0.3f, 0.70f);
            Solid("CarGlass", 0x0B1014, 0f, 0.96f, alpha: 0.72f);
            Solid("CarLens", 0xE8F2FA, 0f, 0.95f, alpha: 0.3f);
            Solid("CarChrome", 0xD5D9DE, 1f, 0.90f);
            Solid("CarRim", 0x9A9EA6, 0.95f, 0.76f);
            Solid("CarRimDark", 0x24262B, 0.8f, 0.70f);
            Solid("CarTyre", 0x121314, 0f, 0.18f);
            Solid("CarInterior", 0x2A2420, 0f, 0.30f);
            Solid("CarHeadlight", 0xEAF6FF, 0f, 0.80f, glow: 2.2f);
            Solid("CarTaillight", 0xFF1408, 0f, 0.80f, glow: 2.6f);
            Solid("CarIndicator", 0xFF8A10, 0f, 0.75f, glow: 0.6f);
            Solid("CarCaliper", 0xE8B010, 0.2f, 0.65f);
        }

        private void PropMaterials()
        {
            Solid("PropSteel", 0xB9BEC4, 0.9f, 0.68f);
            Solid("PropDark", 0x17191D, 0.2f, 0.55f);
            Solid("PropWood", 0x8A5A32, 0f, 0.30f);
            Solid("PropSoil", 0x4A3A22, 0f, 0.05f);
            Solid("PropFabricRed", 0xE02236, 0f, 0.20f, twoSided: true);
            Solid("PropFabricWhite", 0xF4F1E8, 0f, 0.20f, twoSided: true);
            Solid("PropFabricTeal", 0x10A7B5, 0f, 0.20f, twoSided: true);
            Solid("PropFabricYellow", 0xFFC21C, 0f, 0.20f, twoSided: true);
            Solid("NitroGlow", 0x18D8FF, 0f, 0.70f, glow: 3f);
            Solid("PickupGold", 0xFFC02A, 1f, 0.78f, glow: 0.2f);
            Solid("Coconut", 0x6B4A22, 0f, 0.40f);
            Solid("Balloon", 0xF01830, 0f, 0.88f, glow: 0.12f, coat: 1f);
            Solid("BalloonString", 0xF2F2F2, 0f, 0.40f);
        }

        private void WorldMaterials()
        {
            Textured("Asphalt", "Track/Asphalt_Albedo.jpg", "Track/Asphalt_Normal.jpg", 0.20f);
            Textured("Barrier", "Track/Barrier_Albedo.jpg", null, 0.38f);
            Textured("Banner", "Track/Banners.jpg", null, 0.55f);
            Decal("RoadPaint", "Track/RoadPaint.png", 0.4f, 2);
            Decal("StartLine", "Track/StartLine.png", 0.4f, 2);
            Decal("Rubber", "Track/Rubber.png", 0.3f, 1);
            Textured("Horizon", "Terrain/Forest_Albedo.jpg", null, 0f).SetTextureScale("_BaseMap", Vector2.one * 9f);
            Textured("BeachBungalow", "Buildings/BeachBungalow_Albedo.jpg", null, 0.2f);
            Textured("Rock", "Rocks/Rock_Albedo.jpg", "Rocks/Rock_Normal.jpg", 0.15f);
            Textured("Boulder", "Rocks/Boulder_Albedo.jpg", "Rocks/Boulder_Normal.jpg", 0.15f);
            Textured("PalmBark", "Vegetation/PalmBark_Albedo.jpg", "Vegetation/PalmBark_Normal.jpg", 0.12f);
            foreach (string leaf in new[] { "PalmFrond", "BroadLeaf", "LeafCluster", "FlowerCluster", "GrassTuft", "Fern", "Calathea", "Anthurium", "Gazania" })
                Foliage(leaf, File.Exists($"{ForgePaths.Art}/Vegetation/{leaf}_Normal.png") ? "png" : "jpg");

            Material sea = Textured("Sea", "Terrain/Sea_Albedo.png", null, 0.93f);
            sea.SetTexture("_DetailNormalMap", Texture("Terrain/Sea_Normal.png"));
            sea.SetFloat("_DetailNormalMapScale", 0.45f);
            sea.SetTextureScale("_DetailAlbedoMap", Vector2.one * 230f);
            sea.EnableKeyword("_DETAIL_MULX2");

            var sky = New("Skybox/Panoramic");
            sky.SetTexture("_MainTex", Texture("Sky/Sky_Tropical.jpg"));
            sky.SetFloat("_Mapping", 1f);
            sky.SetFloat("_ImageType", 0f);
            sky.EnableKeyword("_MAPPING_LATITUDE_LONGITUDE_LAYOUT");
            sky.SetColor("_Tint", new Color(0.5f, 0.5f, 0.5f, 0.5f));
            sky.SetFloat("_Exposure", Sky.exposure * 0.8f);
            sky.SetFloat("_Rotation", Sky.SkyboxRotation);
            Keep("Sky", sky);
            Keep("Terrain", New("Universal Render Pipeline/Terrain/Lit"));
        }

        private Material Solid(string name, uint rgb, float metallic, float smoothness, float coat = 0f, float alpha = 1f, float glow = 0f, bool twoSided = false)
        {
            Material m = New(coat > 0f ? ComplexLit : Lit);
            Color color = new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);
            m.SetColor("_BaseColor", new Color(color.r, color.g, color.b, alpha));
            m.SetFloat("_Metallic", metallic);
            m.SetFloat("_Smoothness", smoothness);
            if (coat > 0f)
            {
                m.SetFloat("_ClearCoat", 1f);
                m.SetFloat("_ClearCoatMask", coat);
                m.SetFloat("_ClearCoatSmoothness", 0.96f);
                m.EnableKeyword("_CLEARCOAT");
            }
            if (glow > 0f)
            {
                m.EnableKeyword("_EMISSION");
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
                m.SetColor("_EmissionColor", color.linear * glow);
            }
            if (alpha < 1f) MaterialForge.MakeTransparent(m, true);
            if (twoSided) m.SetFloat("_Cull", (float)CullMode.Off);
            return Keep(name, m);
        }

        private Material Textured(string name, string albedo, string normal, float smoothness)
        {
            Material m = New(Lit);
            m.SetTexture("_BaseMap", Texture(albedo));
            m.SetFloat("_Smoothness", smoothness);
            if (normal != null)
            {
                m.SetTexture("_BumpMap", Texture(normal));
                m.EnableKeyword("_NORMALMAP");
            }
            return Keep(name, m);
        }

        private void Decal(string name, string albedo, float smoothness, int order)
        {
            Material m = Textured(name, albedo, null, smoothness);
            MaterialForge.MakeTransparent(m, false);
            m.SetFloat("_QueueOffset", order);
            m.renderQueue = (int)RenderQueue.Transparent - 50 + order;
        }

        private void Foliage(string name, string normalType)
        {
            Material m = Textured(name, $"Vegetation/{name}_Albedo.png", $"Vegetation/{name}_Normal.{normalType}", 0.38f);
            m.SetFloat("_AlphaClip", 1f);
            m.SetFloat("_Cutoff", 0.4f);
            m.SetFloat("_AlphaToMask", 1f);
            m.SetFloat("_Cull", (float)CullMode.Off);
            m.EnableKeyword("_ALPHATEST_ON");
            m.SetOverrideTag("RenderType", "TransparentCutout");
            m.renderQueue = (int)RenderQueue.AlphaTest;
            m.doubleSidedGI = true;
        }

        private static Material New(string shader)
        {
            Shader found = Shader.Find(shader);
            if (found == null) throw new InvalidOperationException($"Shader '{shader}' not found. Is URP imported?");
            return new Material(found) { enableInstancing = true };
        }

        private Material Keep(string name, Material material)
        {
            material.name = name;
            return _materials[name] = ForgePaths.Save(material, $"{ForgePaths.Materials}/{name}.mat");
        }

        private void BindModels()
        {
            foreach (string guid in AssetDatabase.FindAssets("t:Model", new[] { ForgePaths.Art }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var importer = (ModelImporter)AssetImporter.GetAtPath(path);
                importer.globalScale = 1f;
                importer.useFileScale = true;
                importer.importAnimation = importer.importCameras = importer.importLights = importer.importBlendShapes = false;
                importer.animationType = ModelImporterAnimationType.None;
                importer.importNormals = ModelImporterNormals.Import;
                importer.importTangents = ModelImporterTangents.CalculateMikk;
                importer.isReadable = false;
                importer.materialImportMode = ModelImporterMaterialImportMode.ImportStandard;
                foreach (KeyValuePair<string, Material> pair in _materials)
                    importer.AddRemap(new AssetImporter.SourceAssetIdentifier(typeof(Material), pair.Key), pair.Value);
                importer.SaveAndReimport();

                foreach (Renderer renderer in ForgePaths.Load<GameObject>(path).GetComponentsInChildren<Renderer>(true))
                    foreach (Material material in renderer.sharedMaterials)
                        if (material == null || !_materials.ContainsValue(material))
                            throw new InvalidOperationException($"{path}: '{renderer.name}' uses unbound material '{(material == null ? "none" : material.name)}'");
            }
        }
    }
}
