using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace BalloonBlitz.EditorTools
{
    /// <summary>One entry point that turns source into a playable project: materials, meshes, prefabs, data, scenes, settings.</summary>
    [InitializeOnLoad]
    public static class ProjectForge
    {
        private const string AttemptKey = "BalloonBlitz.Forge.Attempted";

        static ProjectForge()
        {
            if (Application.isBatchMode || File.Exists(ForgePaths.RaceScene) || SessionState.GetBool(AttemptKey, false)) return;
            EditorApplication.update += RunWhenIdle;
        }

        private static void RunWhenIdle()
        {
            if (EditorApplication.isCompiling || EditorApplication.isUpdating || EditorApplication.isPlayingOrWillChangePlaymode) return;
            EditorApplication.update -= RunWhenIdle;
            SessionState.SetBool(AttemptKey, true);
            BuildEverything();
        }

        [MenuItem("Balloon Blitz/Build Project Content", priority = 1)]
        public static void BuildEverything()
        {
            if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            try
            {
                Step("Folders", 0.02f, ForgePaths.EnsureFolders);
                Step("Player settings", 0.05f, PlayerConfigurator.Apply);
                Step("Sprites", 0.1f, DataForge.ImportSprites);
                var materials = new MaterialForge();
                Step("Materials", 0.2f, materials.Build);
                var meshes = new MeshForge(materials);
                var prefabs = new PrefabForge(meshes, materials);
                GameCatalog catalog = null;
                Dictionary<string, GameObject> props = null;
                PhysicsMaterial slick = null;
                var library = new ArtLibrary();
                Step("Imported models", 0.28f, library.Build);
                Step("Vehicles and characters", 0.35f, () => { slick = Slick(); catalog = Catalog(prefabs, materials, library, slick); });
                Step("Environment", 0.55f, () => { props = prefabs.Props(library); catalog.PickupRing = props["PickupRing"]; EditorUtility.SetDirty(catalog); });
                AssetDatabase.SaveAssets();
                var scenes = new SceneForge(catalog, library, props, slick);
                Step("Race scene", 0.75f, scenes.Race);
                Step("Menu scene", 0.9f, scenes.Menu);
                EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ForgePaths.MenuScene, true), new EditorBuildSettingsScene(ForgePaths.RaceScene, true) };
                AssetDatabase.SaveAssets();
                Debug.Log("Balloon Blitz content built. Open Assets/Scenes/MainMenu.unity and press Play.");
            }
            finally { EditorUtility.ClearProgressBar(); }
        }

        [MenuItem("Balloon Blitz/Play From Main Menu", priority = 2)]
        public static void PlayFromMenu()
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            EditorSceneManager.OpenScene(ForgePaths.MenuScene);
            EditorApplication.isPlaying = true;
        }

        private static void Step(string label, float progress, Action work)
        {
            if (!Application.isBatchMode) EditorUtility.DisplayProgressBar("Balloon Blitz", label, progress);
            try { work(); }
            catch (Exception exception) { throw new BuildFailedException($"Balloon Blitz content step '{label}' failed: {exception}"); }
        }

        private static PhysicsMaterial Slick() => ForgePaths.Save(new PhysicsMaterial("Slick")
        {
            dynamicFriction = 0f, staticFriction = 0f, bounciness = 0.22f,
            frictionCombine = PhysicsMaterialCombine.Minimum, bounceCombine = PhysicsMaterialCombine.Average
        }, ForgePaths.Materials + "/Slick.asset");

        private static GameCatalog Catalog(PrefabForge prefabs, MaterialForge materials, ArtLibrary library, PhysicsMaterial slick)
        {
            GameCatalog catalog = ForgePaths.LoadOrCreate<GameCatalog>("GameCatalog", null);
            catalog.Combat = ForgePaths.LoadOrCreate<CombatSettings>("CombatSettings", null);
            catalog.Character = ForgePaths.LoadOrCreate<CharacterSettings>("CharacterSettings", null);
            catalog.Race = ForgePaths.LoadOrCreate<RaceSettings>("RaceSettings", null);
            catalog.Modes = new GameModeDefinition[]
            {
                ForgePaths.LoadOrCreate<ClassicBalloonRace>("Mode_ClassicBalloonRace", mode =>
                {
                    mode.Title = "Classic Balloon Race";
                    mode.Description = "Three laps. Pop, smash and hijack your way to first place.";
                })
            };
            catalog.Cosmetics = DataForge.Cosmetics();
            catalog.Audio = DataForge.Audio();
            catalog.Theme = DataForge.Theme();
            catalog.BalloonPrefab = prefabs.Balloon(library);
            catalog.RacerPrefab = prefabs.Racer();
            catalog.Vehicles = Array.ConvertAll(DataForge.Vehicles(), stats => new VehicleEntry { Stats = stats, Prefab = prefabs.Vehicle(stats, library, slick) });
            catalog.PaintMaterial = library.Material(TintCache.VehiclePaint);
            catalog.ParticleMaterial = materials.Particle;
            catalog.ConfettiMaterial = materials.Confetti;
            catalog.ShieldMaterial = materials.Shield;
            EditorUtility.SetDirty(catalog);
            return catalog;
        }
    }
}
