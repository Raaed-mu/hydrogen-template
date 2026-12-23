using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Applies device-wide settings once at start-up, before any scene loads.</summary>
    public static class GameSettings
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Apply()
        {
            Screen.orientation = ScreenOrientation.AutoRotation;
            Screen.autorotateToPortrait = false;
            Screen.autorotateToPortraitUpsideDown = false;
            Screen.autorotateToLandscapeLeft = true;
            Screen.autorotateToLandscapeRight = true;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            GameLayers.ConfigureCollisions();
        }
    }
}
