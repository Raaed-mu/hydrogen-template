using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace BalloonBlitz.EditorTools
{
    /// <summary>Menu and command-line builds, e.g. -executeMethod BalloonBlitz.EditorTools.BuildPipelineMenu.AndroidApk</summary>
    public static class BuildPipelineMenu
    {
        [MenuItem("Balloon Blitz/Build/Android APK (test)", priority = 20)]
        public static void AndroidApk()
        {
            EditorUserBuildSettings.buildAppBundle = false;
            Run(BuildTarget.Android, "Builds/Android/BalloonBlitz.apk", BuildOptions.None);
        }

        [MenuItem("Balloon Blitz/Build/Android App Bundle (store)", priority = 21)]
        public static void AndroidBundle()
        {
            EditorUserBuildSettings.buildAppBundle = true;
            Run(BuildTarget.Android, "Builds/Android/BalloonBlitz.aab", BuildOptions.None);
        }

        [MenuItem("Balloon Blitz/Build/iOS Xcode Project", priority = 22)]
        public static void IosProject() => Run(BuildTarget.iOS, "Builds/iOS", BuildOptions.None);

        [MenuItem("Balloon Blitz/Build/Desktop (this computer)", priority = 23)]
        public static void Desktop()
        {
#if UNITY_EDITOR_WIN
            Run(BuildTarget.StandaloneWindows64, "Builds/Windows/BalloonBlitz.exe", BuildOptions.None);
#elif UNITY_EDITOR_OSX
            Run(BuildTarget.StandaloneOSX, "Builds/Mac/BalloonBlitz.app", BuildOptions.None);
#else
            Run(BuildTarget.StandaloneLinux64, "Builds/Linux/BalloonBlitz.x86_64", BuildOptions.None);
#endif
        }

        private static void Run(BuildTarget target, string output, BuildOptions options)
        {
            if (!File.Exists(ForgePaths.RaceScene)) ProjectForge.BuildEverything();
            Directory.CreateDirectory(Path.GetDirectoryName(output) ?? "Builds");
            BuildReport report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ForgePaths.MenuScene, ForgePaths.RaceScene }, locationPathName = output, target = target,
                targetGroup = BuildPipeline.GetBuildTargetGroup(target), options = options
            });
            if (report.summary.result != BuildResult.Succeeded) throw new BuildFailedException($"{target} build failed with {report.summary.totalErrors} error(s).");
            Debug.Log($"{target} build finished: {output} ({report.summary.totalSize / 1048576f:0.0} MB)");
        }
    }
}
