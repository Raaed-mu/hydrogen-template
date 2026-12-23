using System;
using UnityEngine;

namespace BalloonBlitz
{
    public enum CosmeticSlot { VehiclePaint, Suit }

    [Serializable]
    public sealed class CosmeticItem
    {
        public string Id, DisplayName;
        public CosmeticSlot Slot;
        public Color Color = Color.white;
        [Min(0)] public int Price;
    }

    /// <summary>Items bought with race coins only. New slots extend CosmeticSlot and PlayerProfile.Equip.</summary>
    [CreateAssetMenu(menuName = "Balloon Blitz/Cosmetic Catalog")]
    public sealed class CosmeticCatalog : ScriptableObject
    {
        public CosmeticItem[] Items = new CosmeticItem[0];

        public CosmeticItem Find(string id) => Array.Find(Items, item => item.Id == id);
        public Color ColorOf(string id, Color fallback) => Find(id)?.Color ?? fallback;
    }
}
