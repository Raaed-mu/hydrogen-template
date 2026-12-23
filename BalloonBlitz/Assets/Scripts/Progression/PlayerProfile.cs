using System;
using System.Collections.Generic;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Local save: currency, ownership, equipment, lifetime statistics and preferences.</summary>
    [Serializable]
    public sealed class PlayerProfile
    {
        private const string Key = "BalloonBlitz.Profile.v1";
        private static PlayerProfile _current;

        public int Coins, Races, Wins, Podiums, Pops, Hijacks, Ejections;
        public int VehicleIndex;
        public string PaintId = "paint.cherry", SuitId = "suit.ocean";
        public List<string> Owned = new List<string>();
        public float MusicVolume = 0.8f, SfxVolume = 1f, SteerSensitivity = 1f;
        public bool AutoGas, LowPower;

        public static PlayerProfile Current => _current ?? (_current = Load());

        private static PlayerProfile Load()
        {
            string json = PlayerPrefs.GetString(Key, "");
            if (string.IsNullOrEmpty(json)) return new PlayerProfile();
            try { return JsonUtility.FromJson<PlayerProfile>(json) ?? new PlayerProfile(); }
            catch (ArgumentException) { return new PlayerProfile(); }
        }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetForDomainlessPlay() => _current = null;

        public void Save()
        {
            PlayerPrefs.SetString(Key, JsonUtility.ToJson(this));
            PlayerPrefs.Save();
        }

        public void RecordRace(int place, RacerStatsLine stats, int coins)
        {
            Races++;
            if (place == 1) Wins++;
            if (place <= 3) Podiums++;
            Pops += stats.Pops;
            Hijacks += stats.Hijacks;
            Ejections += stats.Ejections;
            Coins += coins;
            Save();
        }

        public bool Owns(CosmeticItem item) => item.Price == 0 || Owned.Contains(item.Id);

        public bool TryBuy(CosmeticItem item)
        {
            if (Owns(item)) return true;
            if (Coins < item.Price) return false;
            Coins -= item.Price;
            Owned.Add(item.Id);
            Save();
            return true;
        }

        public void Equip(CosmeticItem item)
        {
            if (!Owns(item)) return;
            if (item.Slot == CosmeticSlot.VehiclePaint) PaintId = item.Id;
            else if (item.Slot == CosmeticSlot.Suit) SuitId = item.Id;
            Save();
        }

        public bool IsEquipped(CosmeticItem item) => item.Id == PaintId || item.Id == SuitId;
    }
}
