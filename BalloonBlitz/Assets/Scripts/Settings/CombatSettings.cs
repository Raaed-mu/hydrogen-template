using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    [CreateAssetMenu(menuName = "Balloon Blitz/Combat Settings")]
    public sealed class CombatSettings : ScriptableObject
    {
        [Header("Balloons, ramming and hijack rules")]
        public MatchSettings Match = MatchSettings.Default;

        [Header("Melee")]
        [Min(0.5f)] public float MeleeRange = 3.5f;
        [Range(10f, 180f)] public float MeleeHalfAngle = 75f;
        [Min(0.05f)] public float MeleeCooldown = 0.45f;
        [Min(0f)] public float MeleeWindup = 0.13f;
        [Min(1f)] public float AimAssistRange = 5.5f;
        public LayerMask MeleeTargets = GameLayers.VehicleMask;
        public LayerMask MeleeBlockers = GameLayers.BarrierMask;

        [Header("Hit reactions")]
        [Min(0f)] public float MeleeStun = 1.3f;
        [Range(0f, 1f)] public float MeleeSpeedKept = 0.25f;
        [Min(0f)] public float RamKick = 4f;

        [Header("Ejection")]
        public float EjectUpSpeed = 12.5f, EjectBackSpeed = 5f, EjectSideSpeed = 3.5f;
        [Min(0.1f)] public float EntryDuration = 0.65f;
    }
}
