using System.Collections.Generic;

namespace BalloonBlitz.ProceduralArt
{
    public readonly struct Swatch
    {
        public readonly uint Rgb;
        public readonly float Smoothness, Metallic, Emission, Alpha;
        public Swatch(uint rgb, float smoothness = 0.25f, float metallic = 0f, float emission = 0f, float alpha = 1f)
        { Rgb = rgb; Smoothness = smoothness; Metallic = metallic; Emission = emission; Alpha = alpha; }
    }

    /// <summary>One shared colour identity for every generated asset. Keys double as material names.</summary>
    public static class Palette
    {
        public const string Paint = "Paint", Accent = "Accent", Suit = "Suit";

        public static readonly Dictionary<string, Swatch> Swatches = new Dictionary<string, Swatch>
        {
            [Paint] = new Swatch(0xFF3B4E, 0.82f, 0.05f), [Accent] = new Swatch(0xFFF4E0, 0.7f), [Suit] = new Swatch(0x2F7BFF, 0.3f),
            ["Glass"] = new Swatch(0xBFEFFF, 0.95f, 0f, 0f, 0.35f), ["Tyre"] = new Swatch(0x24262E, 0.15f), ["Rim"] = new Swatch(0xE6EAF2, 0.8f, 0.5f),
            ["Chrome"] = new Swatch(0xD8DEE8, 0.9f, 0.7f), ["Seat"] = new Swatch(0x3A2B35, 0.3f), ["Headlight"] = new Swatch(0xFFF7C8, 0.9f, 0f, 0.8f),
            ["Taillight"] = new Swatch(0xFF2A3A, 0.8f, 0f, 0.7f), ["Skin"] = new Swatch(0xFFC59A, 0.3f), ["White"] = new Swatch(0xFFFFFF, 0.5f),
            ["Black"] = new Swatch(0x1B1B26, 0.6f), ["Mouth"] = new Swatch(0x8C1F33, 0.3f), ["Glove"] = new Swatch(0xFFFFFF, 0.3f), ["Shoe"] = new Swatch(0xFF8A1E, 0.4f),
            ["HammerHead"] = new Swatch(0xFF4FA0, 0.6f), ["HammerStripe"] = new Swatch(0xFFE34D, 0.6f), ["Wood"] = new Swatch(0xB9783F, 0.2f), ["WoodDark"] = new Swatch(0x7F4E2A, 0.2f),
            ["Asphalt"] = new Swatch(0x575F78, 0.12f), ["AsphaltDark"] = new Swatch(0x4C5369, 0.12f), ["Line"] = new Swatch(0xFFFFFF, 0.2f), ["LineYellow"] = new Swatch(0xFFD23F, 0.2f),
            ["CurbRed"] = new Swatch(0xFF4B4B, 0.3f), ["CurbWhite"] = new Swatch(0xFAFAFA, 0.3f), ["Sand"] = new Swatch(0xFFE2A3, 0.05f), ["SandWet"] = new Swatch(0xE8C27F, 0.4f),
            ["Grass"] = new Swatch(0x7ED957, 0.08f), ["GrassDark"] = new Swatch(0x5CBF4A, 0.08f), ["Sea"] = new Swatch(0x1FB6E8, 0.92f), ["SeaShallow"] = new Swatch(0x63E0E8, 0.9f), ["Foam"] = new Swatch(0xF4FFFF, 0.3f),
            ["Trunk"] = new Swatch(0xB98A56, 0.1f), ["TrunkDark"] = new Swatch(0x94683D, 0.1f), ["Leaf"] = new Swatch(0x37B24D, 0.25f), ["LeafLight"] = new Swatch(0x6BD35B, 0.25f), ["Coconut"] = new Swatch(0x6B4226, 0.3f),
            ["Coral"] = new Swatch(0xFF7F6B, 0.2f), ["Mint"] = new Swatch(0x7FE7C4, 0.2f), ["Lemon"] = new Swatch(0xFFE66D, 0.2f), ["Lilac"] = new Swatch(0xC4A5FF, 0.2f), ["Sky"] = new Swatch(0x6FC8FF, 0.2f),
            ["Roof"] = new Swatch(0xFF9F45, 0.15f), ["Thatch"] = new Swatch(0xE3B866, 0.05f), ["Window"] = new Swatch(0x4FB3E8, 0.85f, 0f, 0.15f), ["Rock"] = new Swatch(0x9AA3B5, 0.1f), ["RockDark"] = new Swatch(0x7D879B, 0.1f),
            ["NitroBase"] = new Swatch(0x1E2A78, 0.6f), ["NitroGlow"] = new Swatch(0x35F2FF, 0.6f, 0f, 1.6f), ["Cloud"] = new Swatch(0xFFFFFF, 0.05f, 0f, 0.25f)
        };

        public static readonly uint[] BalloonColors = { 0xFF3B5C, 0xFFC928, 0x2ED3FF, 0x9B5CFF, 0x4BE07A, 0xFF8A2B };
        public static readonly uint[] RacerColors = { 0xFF3B4E, 0x2F7BFF, 0xFFB81F, 0x9B4DFF, 0x22C77A };
        public static readonly string[] Pastels = { "Coral", "Mint", "Lemon", "Lilac", "Sky" };
    }
}
