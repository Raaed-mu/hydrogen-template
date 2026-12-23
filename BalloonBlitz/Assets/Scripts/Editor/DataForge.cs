using System;
using BalloonBlitz.Core;
using UnityEditor;
using UnityEngine;

namespace BalloonBlitz.EditorTools
{
    /// <summary>Creates the tunable ScriptableObjects, imports sprites and audio, and links the theme.</summary>
    public static class DataForge
    {
        public static VehicleStats[] Vehicles() => new[]
        {
            Car("Vehicle_Coastline", "Coastline GT", "Balanced grand tourer. Easy to love, hard to catch.", 100f, 0.7f, 0.72f, 0.5f, d => d),
            Car("Vehicle_Thunderbolt", "Thunderbolt", "Wide-body muscle. Hits like a coconut truck.", 135f, 0.82f, 0.5f, 0.92f, d =>
                { d.MaxSpeed = 26.2f; d.Acceleration = 13.6f; d.TurnRate = 2.05f; d.Grip = 6.6f; d.DriftGrip = 1.8f; return d; }),
            Car("Vehicle_DuneHopper", "Riptide RS", "Mid-engined featherweight. Turns on a sandcastle.", 80f, 0.58f, 0.94f, 0.3f, d =>
                { d.MaxSpeed = 24.2f; d.Acceleration = 17f; d.TurnRate = 2.65f; d.Grip = 8.6f; d.DriftGrip = 2.6f; return d; })
        };

        private static VehicleStats Car(string asset, string title, string tagline, float mass, float speed, float handling, float weight, Func<DriveSpec, DriveSpec> tune) =>
            ForgePaths.LoadOrCreate<VehicleStats>(asset, s =>
            {
                s.DisplayName = title; s.Tagline = tagline; s.Mass = mass;
                s.SpeedRating = speed; s.HandlingRating = handling; s.WeightRating = weight;
                s.Drive = tune(DriveSpec.Default);
            });

        public static CosmeticCatalog Cosmetics() => ForgePaths.LoadOrCreate<CosmeticCatalog>("Cosmetics", c => c.Items = new[]
        {
            Item("paint.cherry", "Cherry Bomb", CosmeticSlot.VehiclePaint, 0xFF3B4E, 0), Item("paint.ocean", "Ocean Blue", CosmeticSlot.VehiclePaint, 0x2F7BFF, 0),
            Item("paint.mango", "Mango", CosmeticSlot.VehiclePaint, 0xFFB81F, 100), Item("paint.lime", "Lime Zest", CosmeticSlot.VehiclePaint, 0x5FD13A, 150),
            Item("paint.grape", "Grape Soda", CosmeticSlot.VehiclePaint, 0x9B4DFF, 250), Item("paint.flamingo", "Flamingo", CosmeticSlot.VehiclePaint, 0xFF6FB5, 400),
            Item("suit.ocean", "Ocean Suit", CosmeticSlot.Suit, 0x2F7BFF, 0), Item("suit.cherry", "Cherry Suit", CosmeticSlot.Suit, 0xFF3B4E, 0),
            Item("suit.mint", "Mint Suit", CosmeticSlot.Suit, 0x2CCB9B, 80), Item("suit.sun", "Sunshine Suit", CosmeticSlot.Suit, 0xFFC928, 120),
            Item("suit.violet", "Violet Suit", CosmeticSlot.Suit, 0x8A4DFF, 200), Item("suit.tux", "Tuxedo", CosmeticSlot.Suit, 0x2A2C3E, 500)
        });

        private static CosmeticItem Item(string id, string title, CosmeticSlot slot, uint rgb, int price) =>
            new CosmeticItem { Id = id, DisplayName = title, Slot = slot, Color = rgb.ToColor(), Price = price };

        public static AudioLibrary Audio()
        {
            foreach (string guid in AssetDatabase.FindAssets("t:AudioClip", new[] { ForgePaths.Audio }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var importer = (AudioImporter)AssetImporter.GetAtPath(path);
                bool music = path.Contains("/Music/");
                AudioImporterSampleSettings settings = importer.defaultSampleSettings;
                settings.loadType = music ? AudioClipLoadType.CompressedInMemory : AudioClipLoadType.DecompressOnLoad;
                settings.compressionFormat = music ? AudioCompressionFormat.Vorbis : AudioCompressionFormat.ADPCM;
                settings.quality = 0.6f;
                importer.defaultSampleSettings = settings;
                importer.forceToMono = true;
                importer.SaveAndReimport();
            }
            AudioLibrary library = ForgePaths.LoadOrCreate<AudioLibrary>("AudioLibrary", null);
            string[] names = Enum.GetNames(typeof(Sfx));
            if (library.Effects == null || library.Effects.Length != names.Length) Array.Resize(ref library.Effects, names.Length);
            for (int i = 0; i < names.Length; i++)
                if (library.Effects[i] == null) library.Effects[i] = ForgePaths.Load<AudioClip>($"{ForgePaths.Audio}/Sfx/{names[i]}.wav");
            if (library.EngineLoop == null) library.EngineLoop = ForgePaths.Load<AudioClip>(ForgePaths.Audio + "/Sfx/EngineLoop.wav");
            if (library.SkidLoop == null) library.SkidLoop = ForgePaths.Load<AudioClip>(ForgePaths.Audio + "/Sfx/SkidLoop.wav");
            if (library.RaceMusic == null) library.RaceMusic = ForgePaths.Load<AudioClip>(ForgePaths.Audio + "/Music/RaceLoop.wav");
            if (library.MenuMusic == null) library.MenuMusic = ForgePaths.Load<AudioClip>(ForgePaths.Audio + "/Music/MenuLoop.wav");
            EditorUtility.SetDirty(library);
            return library;
        }

        public static void ImportSprites()
        {
            foreach (string guid in AssetDatabase.FindAssets("t:Texture2D", new[] { ForgePaths.Ui }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid), file = System.IO.Path.GetFileNameWithoutExtension(path);
                var importer = (TextureImporter)AssetImporter.GetAtPath(path);
                importer.mipmapEnabled = false;
                importer.alphaIsTransparency = true;
                importer.wrapMode = TextureWrapMode.Clamp;
                importer.maxTextureSize = 512;
                importer.textureType = file == "SoftDot" ? TextureImporterType.Default : TextureImporterType.Sprite;
                if (file != "SoftDot")
                {
                    importer.spriteImportMode = SpriteImportMode.Single;
                    importer.spritePixelsPerUnit = 100f;
                    importer.spriteBorder = file == "Panel" ? Vector4.one * 34f : file == "Button" ? new Vector4(36, 46, 36, 38) : file == "Pill" ? new Vector4(32, 31, 32, 31) : Vector4.zero;
                }
                importer.SaveAndReimport();
            }
        }

        public static UiTheme Theme()
        {
            UiTheme theme = ForgePaths.LoadOrCreate<UiTheme>("UiTheme", null);
            theme.Font = ForgePaths.Load<Font>(ForgePaths.Font);
            foreach (System.Reflection.FieldInfo field in typeof(UiTheme).GetFields())
                if (field.FieldType == typeof(Sprite)) field.SetValue(theme, ForgePaths.Load<Sprite>($"{ForgePaths.Ui}/{field.Name}.png"));
            EditorUtility.SetDirty(theme);
            return theme;
        }
    }
}
