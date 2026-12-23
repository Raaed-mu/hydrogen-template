using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Layer indices match ProjectSettings/TagManager.asset.</summary>
    public static class GameLayers
    {
        public const int Ground = 6, Vehicle = 7, Character = 8, Barrier = 9, Trigger = 10;
        public const int GroundMask = 1 << Ground, VehicleMask = 1 << Vehicle, BarrierMask = 1 << Barrier;

        public static void ConfigureCollisions()
        {
            Physics.IgnoreLayerCollision(Vehicle, Character, true);
            Physics.IgnoreLayerCollision(Character, Character, true);
            Physics.IgnoreLayerCollision(Trigger, Character, true);
        }
    }
}
