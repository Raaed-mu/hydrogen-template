using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    [CreateAssetMenu(menuName = "Balloon Blitz/Vehicle Stats")]
    public sealed class VehicleStats : ScriptableObject
    {
        public string DisplayName = "Roadster";
        [TextArea] public string Tagline = "";
        public DriveSpec Drive = DriveSpec.Default;
        [Min(1f)] public float Mass = 100f;
        [Range(0f, 1f)] public float SpeedRating = 0.6f, HandlingRating = 0.6f, WeightRating = 0.6f;
    }
}
