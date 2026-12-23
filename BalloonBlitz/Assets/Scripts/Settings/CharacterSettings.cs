using UnityEngine;

namespace BalloonBlitz
{
    [CreateAssetMenu(menuName = "Balloon Blitz/Character Settings")]
    public sealed class CharacterSettings : ScriptableObject
    {
        [Min(1f)] public float RunSpeed = 9f;
        [Min(1f)] public float Acceleration = 55f;
        [Min(1f)] public float AirControl = 12f;
        [Min(1f)] public float TurnSpeed = 14f;
        [Min(1f)] public float JumpSpeed = 8f;
        [Min(1f)] public float Gravity = 24f;
        [Min(0f)] public float MinimumAirTime = 0.5f;
        [Header("Bumped by a passing car")]
        public float BumpSpeedThreshold = 9f, BumpRadius = 1.9f, BumpPush = 9f, BumpLift = 5f, BumpCooldown = 1.4f;
    }
}
