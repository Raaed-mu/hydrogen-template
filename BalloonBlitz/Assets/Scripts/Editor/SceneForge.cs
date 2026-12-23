using System.Collections.Generic;
using BalloonBlitz.Core;
using BalloonBlitz.ProceduralArt;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

namespace BalloonBlitz.EditorTools
{
    public sealed class SceneForge
    {
        private static readonly Color HazeColor = new Color(0.79f, 0.91f, 1f);

        private readonly GameCatalog _catalog;
        private readonly ArtLibrary _library;
        private readonly Dictionary<string, GameObject> _props;
        private readonly PhysicsMaterial _slick;
        private readonly TrackLayout _layout = TrackLayout.CoconutCove();

        public SceneForge(GameCatalog catalog, ArtLibrary library, Dictionary<string, GameObject> props, PhysicsMaterial slick)
        { _catalog = catalog; _library = library; _props = props; _slick = slick; }

        public void Race()
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            Camera camera = Stage();
            var rig = camera.gameObject.AddComponent<RaceCamera>();
            Environment();
            new GameObject("Race Manager").AddComponent<RaceManager>().Configure(_catalog, rig);
            EditorSceneManager.SaveScene(scene, ForgePaths.RaceScene);
        }

        public void Menu()
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            Camera camera = Stage();
            Environment();
            TrackPoint point = _layout.Path.Sample(_layout.Path.Length * 0.29f);
            Vector3 stage = point.Position.ToWorld(0f), forward = point.Tangent.ToWorld(), right = point.Right.ToWorld();
            var showroom = new GameObject("Showroom").AddComponent<MenuShowroom>();
            showroom.transform.SetPositionAndRotation(stage, Quaternion.LookRotation(-forward));
            camera.transform.position = stage - forward * 8.2f - right * 2.6f + Vector3.up * 2.7f;
            camera.transform.rotation = Quaternion.LookRotation(stage - right * 2.7f + Vector3.up * 1.35f - camera.transform.position);
            camera.fieldOfView = 46f;
            new GameObject("Main Menu").AddComponent<MainMenuController>().Configure(_catalog, showroom);
            EditorSceneManager.SaveScene(scene, ForgePaths.MenuScene);
        }

        private Camera Stage()
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.60f, 0.76f, 1f) * 1.05f;
            RenderSettings.ambientEquatorColor = new Color(0.62f, 0.72f, 0.80f);
            RenderSettings.ambientGroundColor = new Color(0.27f, 0.28f, 0.22f);
            SkyInfo sky = _library.Sky;
            RenderSettings.skybox = _library.Material("Sky");
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Skybox;
            RenderSettings.reflectionIntensity = 1f;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = HazeColor;
            RenderSettings.fogStartDistance = 70f;
            RenderSettings.fogEndDistance = 1750f;

            var sun = new GameObject("Sun").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = new Color(1f, 0.93f, 0.80f);
            sun.intensity = 2.1f;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = 0.86f;
            sun.transform.rotation = Quaternion.LookRotation(-sky.SunDirection);
            RenderSettings.sun = sun;

            var cameraObject = new GameObject("Main Camera", typeof(Camera), typeof(AudioListener)) { tag = "MainCamera" };
            var camera = cameraObject.GetComponent<Camera>();
            camera.clearFlags = CameraClearFlags.Skybox;
            camera.nearClipPlane = 0.25f;
            camera.farClipPlane = 2200f;
            camera.fieldOfView = 60f;
            UniversalAdditionalCameraData data = camera.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = true;
            data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            data.antialiasingQuality = AntialiasingQuality.Medium;
            cameraObject.AddComponent<ReflectionRig>();

            var volume = new GameObject("Post Processing").AddComponent<Volume>();
            volume.isGlobal = true;
            volume.sharedProfile = PostProfile();
            return camera;
        }

        private static VolumeProfile PostProfile()
        {
            const string path = ForgePaths.Data + "/PostProcessing.asset";
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(path);
            if (profile != null) return profile;
            profile = ScriptableObject.CreateInstance<VolumeProfile>();
            AssetDatabase.CreateAsset(profile, path);
            var tone = profile.Add<Tonemapping>(true);
            tone.mode.Override(TonemappingMode.Neutral);
            var bloom = profile.Add<Bloom>(true);
            bloom.threshold.Override(1.25f);
            bloom.intensity.Override(0.3f);
            bloom.scatter.Override(0.6f);
            var grade = profile.Add<ColorAdjustments>(true);
            grade.saturation.Override(8f);
            grade.contrast.Override(8f);
            grade.postExposure.Override(0.1f);
            var blur = profile.Add<MotionBlur>(true);
            blur.mode.Override(MotionBlurMode.CameraOnly);
            blur.quality.Override(MotionBlurQuality.Low);
            blur.intensity.Override(0.22f);
            var vignette = profile.Add<Vignette>(true);
            vignette.intensity.Override(0.16f);
            vignette.smoothness.Override(0.5f);
            foreach (VolumeComponent component in profile.components) AssetDatabase.AddObjectToAsset(component, profile);
            EditorUtility.SetDirty(profile);
            return profile;
        }

        private void Environment()
        {
            Transform root = new GameObject("Environment").transform;
            _library.CreateTerrain(root);
            GameObject track = _library.Instantiate("Track/Track", root);
            foreach (MeshRenderer renderer in track.GetComponentsInChildren<MeshRenderer>())
            {
                string part = renderer.name;
                bool grass = part.StartsWith("Grass_");
                renderer.shadowCastingMode = part.StartsWith("Track_") ? ShadowCastingMode.On : ShadowCastingMode.Off;
                if (part == "Sea") renderer.gameObject.AddComponent<SeaMotion>();
                if (grass) renderer.gameObject.layer = GameLayers.Trigger;
                GameObjectUtility.SetStaticEditorFlags(renderer.gameObject, part == "Sea" ? 0 : StaticEditorFlags.BatchingStatic);
            }
            Transform scenery = Folder("Scenery", root);
            foreach (ScenePlacement item in _library.Placements)
            {
                if (!_props.TryGetValue(item.model, out GameObject prefab)) throw new KeyNotFoundException($"Placements.json uses '{item.model}', which has no prefab");
                var instance = (GameObject)PrefabUtility.InstantiatePrefab(prefab, scenery);
                instance.transform.SetPositionAndRotation(new Vector3(item.x, item.y, item.z), Quaternion.Euler(0f, item.yaw, 0f));
                instance.transform.localScale = Vector3.one * item.scale;
            }
            Colliders(Folder("Colliders", root));
        }

        private void Colliders(Transform root)
        {
            var ground = new GameObject("Ground") { layer = GameLayers.Ground };
            ground.transform.SetParent(root, false);
            var floor = ground.AddComponent<BoxCollider>();
            floor.center = new Vector3(-10f, -2f, 0f);
            floor.size = new Vector3(420f, 4f, 330f);
            floor.sharedMaterial = _slick;

            foreach (BarrierSegment segment in TrackModels.Barriers(_layout))
            {
                var wall = new GameObject("Barrier") { layer = GameLayers.Barrier };
                wall.transform.SetParent(root, false);
                wall.transform.SetPositionAndRotation(segment.Centre.ToWorld(6f), Quaternion.Euler(0f, segment.Heading * Mathf.Rad2Deg, 0f));
                var box = wall.AddComponent<BoxCollider>();
                box.size = new Vector3(TrackModels.BarrierThickness, 14f, segment.Length);
                box.sharedMaterial = _slick;
            }
            foreach (TrackSpot spot in _layout.Obstacles)
            {
                var post = new GameObject("Obstacle") { layer = GameLayers.Barrier };
                post.transform.SetParent(root, false);
                post.transform.position = _layout.WorldOf(spot).ToWorld(3f);
                var capsule = post.AddComponent<CapsuleCollider>();
                capsule.radius = spot.Radius;
                capsule.height = 14f + spot.Radius * 2f;
                capsule.sharedMaterial = _slick;
            }
        }

        private static Transform Folder(string name, Transform parent)
        {
            var folder = new GameObject(name).transform;
            folder.SetParent(parent, false);
            return folder;
        }
    }
}
