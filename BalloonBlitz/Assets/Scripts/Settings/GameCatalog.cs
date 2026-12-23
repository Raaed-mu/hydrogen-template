using System;
using UnityEngine;

namespace BalloonBlitz
{
    [Serializable]
    public sealed class VehicleEntry
    {
        public VehicleStats Stats;
        public Vehicle Prefab;
    }

    /// <summary>Single asset that wires content to code. Scenes only need a reference to this.</summary>
    [CreateAssetMenu(menuName = "Balloon Blitz/Game Catalog")]
    public sealed class GameCatalog : ScriptableObject
    {
        public CombatSettings Combat;
        public CharacterSettings Character;
        public RaceSettings Race;
        public GameModeDefinition[] Modes;
        public VehicleEntry[] Vehicles;
        public Racer RacerPrefab;
        public BalloonView BalloonPrefab;
        public CosmeticCatalog Cosmetics;
        public AudioLibrary Audio;
        public UiTheme Theme;
        public GameObject PickupRing;
        public Material PaintMaterial, ParticleMaterial, ConfettiMaterial, ShieldMaterial;
    }
}
