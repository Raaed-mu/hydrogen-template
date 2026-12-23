using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    [CreateAssetMenu(menuName = "Balloon Blitz/Race Settings")]
    public sealed class RaceSettings : ScriptableObject
    {
        [Range(1, 9)] public int Laps = 3;
        [Range(1, 7)] public int Opponents = 4;
        [Range(1, 5)] public int CountdownSeconds = 3;
        [Min(0.1f)] public float NitroDuration = 1.5f;
        [Min(1f)] public float PickupRespawn = 14f;
        [Min(0f)] public float ResultsDelay = 3.2f;
        [Min(5f)] public float StragglerTimeout = 45f;
        public PackSettings Pack = PackSettings.Default;
        public AiPersonality[] Opposition = AiPersonality.Defaults;
        public int[] CoinRewards = { 120, 80, 55, 35, 25, 20, 15, 10 };
        public int CoinsPerPop = 3, CoinsPerHijack = 15;
    }
}
