using System.IO;
using UnityEditor;
using UnityEngine;

namespace BalloonBlitz.EditorTools
{
    public static class ForgePaths
    {
        public const string Materials = "Assets/Materials", Meshes = "Assets/Art/Meshes", Data = "Assets/Settings/Data", Scenes = "Assets/Scenes";
        public const string Vehicles = "Assets/Prefabs/Vehicles", Characters = "Assets/Prefabs/Characters", Balloons = "Assets/Prefabs/Balloons", Art = "Assets/Art", Environment = "Assets/Prefabs/Environment";
        public const string Ui = "Assets/Art/UI", Audio = "Assets/Audio", Font = "Assets/Art/Fonts/LilitaOne.ttf", AppIcon = "Assets/Art/Icon/AppIcon.png";
        public const string Catalog = Data + "/GameCatalog.asset", MenuScene = Scenes + "/" + SceneNames.Menu + ".unity", RaceScene = Scenes + "/" + SceneNames.Race + ".unity";

        public static void EnsureFolders()
        {
            foreach (string path in new[] { Materials, Meshes, Data, Scenes, Vehicles, Characters, Balloons, Environment }) Directory.CreateDirectory(path);
            AssetDatabase.Refresh();
        }

        /// <summary>Overwrites in place so GUIDs, and every reference to the asset, survive a rebuild.</summary>
        public static T Save<T>(T asset, string path) where T : Object
        {
            var existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing == null)
            {
                AssetDatabase.CreateAsset(asset, path);
                return asset;
            }
            asset.name = existing.name;
            EditorUtility.CopySerialized(asset, existing);
            EditorUtility.SetDirty(existing);
            Object.DestroyImmediate(asset);
            return existing;
        }

        /// <summary>Tunable data is only created when missing, so Inspector edits are never overwritten.</summary>
        public static T LoadOrCreate<T>(string name, System.Action<T> initialise) where T : ScriptableObject
        {
            string path = $"{Data}/{name}.asset";
            var asset = AssetDatabase.LoadAssetAtPath<T>(path);
            if (asset != null) return asset;
            asset = ScriptableObject.CreateInstance<T>();
            initialise?.Invoke(asset);
            AssetDatabase.CreateAsset(asset, path);
            return asset;
        }

        public static T Load<T>(string path) where T : Object
        {
            var asset = AssetDatabase.LoadAssetAtPath<T>(path);
            if (asset == null) throw new FileNotFoundException($"Required asset is missing: {path}");
            return asset;
        }
    }
}
