using System.Collections.Generic;
using BalloonBlitz.ProceduralArt;
using UnityEngine;
using UnityEngine.Rendering;

namespace BalloonBlitz.EditorTools
{
    /// <summary>Turns engine-neutral MeshData into Mesh assets and wires renderers to shared materials.</summary>
    public sealed class MeshForge
    {
        private readonly MaterialForge _materials;

        public MeshForge(MaterialForge materials) { _materials = materials; }

        public GameObject Create(string name, MeshData data, Transform parent, bool shadows = true)
        {
            var go = new GameObject(name);
            if (parent != null) go.transform.SetParent(parent, false);
            Attach(go, name, data, shadows);
            return go;
        }

        public void Attach(GameObject go, string assetName, MeshData data, bool shadows = true)
        {
            Mesh mesh = Bake(assetName, data, out Material[] materials);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterials = materials;
            renderer.shadowCastingMode = shadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
            renderer.lightProbeUsage = LightProbeUsage.Off;
            renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
            renderer.motionVectorGenerationMode = MotionVectorGenerationMode.Camera;
        }

        public Transform Hierarchy(ModelPart part, string assetPrefix, Transform parent, Dictionary<string, Transform> lookup)
        {
            var go = new GameObject(part.Name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = part.Pivot.ToUnity();
            if (part.Mesh != null) Attach(go, assetPrefix + "_" + part.Name, part.Mesh);
            lookup[part.Name] = go.transform;
            foreach (ModelPart child in part.Children) Hierarchy(child, assetPrefix, go.transform, lookup);
            return go.transform;
        }

        private Mesh Bake(string assetName, MeshData data, out Material[] materials)
        {
            var groups = new SortedDictionary<string, List<int>>(System.StringComparer.Ordinal);
            var uvs = new Vector2[data.Vertices.Count];
            foreach (KeyValuePair<string, List<int>> pair in data.Submeshes)
            {
                string material = pair.Key == "Balloon" ? "Balloon" : _materials.Resolve(pair.Key);
                if (!groups.TryGetValue(material, out List<int> triangles)) groups[material] = triangles = new List<int>();
                triangles.AddRange(pair.Value);
                Vector2 uv = _materials.UvFor(pair.Key);
                foreach (int index in pair.Value) uvs[index] = uv;
            }

            var mesh = new Mesh { name = assetName, indexFormat = data.Vertices.Count > 65535 ? IndexFormat.UInt32 : IndexFormat.UInt16 };
            mesh.SetVertices(data.Vertices.ConvertAll(v => v.ToUnity()));
            mesh.SetNormals(data.Normals.ConvertAll(v => v.ToUnity()));
            mesh.SetUVs(0, uvs);
            mesh.subMeshCount = groups.Count;
            materials = new Material[groups.Count];
            int i = 0;
            foreach (KeyValuePair<string, List<int>> group in groups)
            {
                materials[i] = _materials.For(group.Key);
                mesh.SetTriangles(group.Value, i++);
            }
            mesh.RecalculateBounds();
            mesh.Optimize();
            return ForgePaths.Save(mesh, $"{ForgePaths.Meshes}/{assetName}.asset");
        }
    }
}
