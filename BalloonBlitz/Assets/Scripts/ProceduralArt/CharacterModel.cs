using System.Numerics;

namespace BalloonBlitz.ProceduralArt
{
    /// <summary>Big-headed racer in helmet and goggles. Feet at y = 0, faces +Z. Part names are the rig contract.</summary>
    public static class CharacterModel
    {
        public const float HipHeight = 0.62f;

        public static ModelPart Build()
        {
            var root = new ModelPart("Character", Vector3.Zero);
            var hips = new ModelPart("Hips", new Vector3(0, HipHeight, 0), Hips());
            root.Add(hips);
            var torso = new ModelPart("Torso", new Vector3(0, 0.08f, 0), Torso());
            hips.Add(torso);
            torso.Add(new ModelPart("Head", new Vector3(0, 0.5f, 0.02f), Head()));
            torso.Add(Arm("ArmL", -1));
            torso.Add(Arm("ArmR", 1));
            hips.Add(Leg("LegL", -1));
            hips.Add(Leg("LegR", 1));
            return root;
        }

        private static MeshData Hips()
        {
            var m = new MeshData();
            m.At(0, 0.02f, 0).Ellipsoid(Palette.Suit, 0.235f, 0.17f, 0.2f);
            m.At(0, 0.09f, 0).Torus(Palette.Accent, 0.2f, 0.045f, 20, 8);
            m.At(0, 0.09f, 0.225f).RoundedBox("LineYellow", 0.12f, 0.09f, 0.05f, 0.02f, 1);
            return m;
        }

        private static MeshData Torso()
        {
            var m = new MeshData();
            m.At(0, 0, 0).Lathe(Palette.Suit, 20, true, new Vector2(0.02f, -0.04f), new Vector2(0.2f, 0f), new Vector2(0.25f, 0.14f), new Vector2(0.25f, 0.28f), new Vector2(0.19f, 0.4f), new Vector2(0.09f, 0.46f), new Vector2(0f, 0.47f));
            m.At(0, 0.41f, 0).Torus(Palette.Accent, 0.13f, 0.055f, 18, 8);
            m.At(0, 0.22f, 0.215f, 0, -8f).Ellipsoid(Palette.Accent, 0.12f, 0.12f, 0.05f, 8, 16);
            m.At(0, 0.22f, 0.255f, 45f, 82f).RoundedBox("CurbRed", 0.1f, 0.03f, 0.1f, 0.012f, 1);
            return m;
        }

        private static MeshData Head()
        {
            var m = new MeshData();
            m.At(0, 0.3f, 0).Ellipsoid("Skin", 0.36f, 0.34f, 0.33f, 14, 22);
            m.At(0, 0.36f, -0.03f).Grid(Palette.Paint, 10, 24, (u, v) =>
            {
                float polar = u * 1.75f, az = v * 6.2831853f;
                float s = (float)System.Math.Sin(polar), c = (float)System.Math.Cos(polar), z = (float)System.Math.Sin(az);
                var dir = new Vector3(s * (float)System.Math.Cos(az), c, s * z);
                float open = z > 0.35f && c < 0.42f ? 0.8f : 1f;
                return (new Vector3(dir.X * 0.41f, dir.Y * 0.39f, dir.Z * 0.39f) * open, dir);
            });
            m.At(0, 0.36f, -0.03f).Grid(Palette.Accent, 14, 2, (u, v) =>
            {
                float a = u * 2.5f - 0.75f;
                var dir = new Vector3(0, (float)System.Math.Cos(a), -(float)System.Math.Sin(a));
                return (new Vector3((v - 0.5f) * 0.12f, dir.Y * 0.402f, dir.Z * 0.402f), dir);
            });
            foreach (int s in new[] { -1, 1 })
            {
                m.At(s * 0.4f, 0.27f, -0.03f, 0, 0, 90f).Cylinder(Palette.Accent, 0.12f, 0.12f, 0.04f, 16);
                m.At(s * 0.135f, 0.31f, 0.27f).Ellipsoid("White", 0.105f, 0.13f, 0.075f, 10, 14);
                m.At(s * 0.115f, 0.3f, 0.325f).Ellipsoid("Black", 0.05f, 0.066f, 0.034f, 8, 12);
                m.At(s * 0.098f, 0.33f, 0.352f).Ellipsoid("White", 0.017f, 0.021f, 0.012f, 6, 8);
                m.At(s * 0.15f, 0.455f, 0.3f, 0, 0, s * -16f).RoundedBox("Black", 0.17f, 0.045f, 0.05f, 0.02f, 2);
                m.At(s * 0.17f, 0.57f, 0.27f, s * 14f, -28f).Lathe("Chrome", 18, true, new Vector2(0.08f, -0.02f), new Vector2(0.135f, -0.02f), new Vector2(0.135f, 0.04f), new Vector2(0.1f, 0.05f));
            }
            foreach (int s in new[] { -1, 1 })
            {
                m.At(s * 0.15f, 0.55f, 0.32f, s * 14f, 62f).Torus("Chrome", 0.115f, 0.032f, 20, 8);
                m.At(s * 0.15f, 0.55f, 0.32f, s * 14f, -28f).Ellipsoid("Window", 0.11f, 0.11f, 0.035f, 8, 16);
            }
            m.At(0, 0.225f, 0.34f).Ellipsoid("Skin", 0.062f, 0.055f, 0.065f, 8, 12);
            m.At(0, 0.115f, 0.275f, 0, 12f).Ellipsoid("Mouth", 0.13f, 0.06f, 0.045f, 8, 16);
            m.At(0, 0.142f, 0.3f, 0, 12f).RoundedBox("White", 0.17f, 0.035f, 0.035f, 0.014f, 1);
            return m;
        }

        private static ModelPart Arm(string name, int side)
        {
            var upper = new MeshData();
            upper.At(0, 0, 0).Limb(Palette.Suit, 0.09f, 0.075f, 0.2f);
            var arm = new ModelPart(name, new Vector3(side * 0.26f, 0.33f, 0), upper);
            var lower = new MeshData();
            lower.At(0, 0, 0).Limb(Palette.Suit, 0.075f, 0.07f, 0.15f);
            lower.At(0, -0.17f, 0).Torus(Palette.Accent, 0.07f, 0.03f, 14, 6);
            lower.At(0, -0.27f, 0).Ellipsoid("Glove", 0.105f, 0.115f, 0.1f, 10, 14);
            lower.At(side * -0.07f, -0.24f, 0.07f).Ellipsoid("Glove", 0.045f, 0.06f, 0.045f, 6, 10);
            var fore = new ModelPart(name + "Fore", new Vector3(0, -0.21f, 0), lower);
            fore.Add(new ModelPart(name + "Hand", new Vector3(0, -0.27f, 0)));
            return arm.Add(fore);
        }

        private static ModelPart Leg(string name, int side)
        {
            var upper = new MeshData();
            upper.At(0, 0, 0).Limb(Palette.Suit, 0.115f, 0.09f, 0.22f);
            var leg = new ModelPart(name, new Vector3(side * 0.125f, -0.03f, 0), upper);
            var lower = new MeshData();
            lower.At(0, 0, 0).Limb(Palette.Suit, 0.09f, 0.08f, 0.17f);
            lower.At(0, -0.2f, 0).Torus(Palette.Accent, 0.085f, 0.03f, 14, 6);
            lower.At(0, -0.27f, 0.06f).RoundedBox("Shoe", 0.21f, 0.17f, 0.36f, 0.08f);
            lower.At(0, -0.335f, 0.06f).RoundedBox("White", 0.225f, 0.06f, 0.375f, 0.028f, 2);
            return leg.Add(new ModelPart(name + "Shin", new Vector3(0, -0.23f, 0), lower));
        }

        /// <summary>Oversized toy mallet; grip at the origin, head up along +Y.</summary>
        public static MeshData Hammer()
        {
            var m = new MeshData();
            m.At(0, -0.18f, 0).Cylinder("Wood", 0.045f, 0.055f, 1.05f, 12);
            m.At(0, -0.2f, 0).Ellipsoid("HammerStripe", 0.075f, 0.06f, 0.075f, 8, 12);
            m.At(0, 0.95f, 0, 0, 90f).Lathe("HammerHead", 24, true, new Vector2(0.0f, -0.42f), new Vector2(0.25f, -0.42f), new Vector2(0.3f, -0.37f), new Vector2(0.3f, -0.28f), new Vector2(0.24f, -0.22f), new Vector2(0.24f, 0.22f), new Vector2(0.3f, 0.28f), new Vector2(0.3f, 0.37f), new Vector2(0.25f, 0.42f), new Vector2(0f, 0.42f));
            foreach (float z in new[] { -0.12f, 0.12f }) m.At(0, 0.95f, z, 0, 90f).Torus("HammerStripe", 0.235f, 0.035f, 24, 6);
            return m;
        }

        /// <summary>Balloon with knot; string anchor at the origin, envelope centre one unit up.</summary>
        public static MeshData Balloon()
        {
            var m = new MeshData();
            m.At(0, 0, 0).Lathe("Balloon", 22, true, new Vector2(0.001f, 0.61f), new Vector2(0.1f, 0.69f), new Vector2(0.23f, 0.83f), new Vector2(0.32f, 1.0f), new Vector2(0.345f, 1.14f), new Vector2(0.32f, 1.29f), new Vector2(0.24f, 1.41f), new Vector2(0.13f, 1.475f), new Vector2(0f, 1.495f));
            m.At(0, 0.545f, 0).Lathe("Balloon", 12, true, new Vector2(0.065f, 0f), new Vector2(0.02f, 0.06f), new Vector2(0.03f, 0.09f));
            m.At(0.15f, 1.27f, 0.2f, 35f, -35f).Ellipsoid("White", 0.045f, 0.075f, 0.018f, 6, 10);
            m.At(0, 0, 0).Cylinder("White", 0.009f, 0.009f, 0.56f, 5);
            return m;
        }
    }
}
