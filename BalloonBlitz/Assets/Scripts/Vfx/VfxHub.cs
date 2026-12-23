using BalloonBlitz.ProceduralArt;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>One shared world-space ParticleSystem per effect; bursts are emitted, never instantiated.</summary>
    public sealed class VfxHub : MonoBehaviour
    {
        private ParticleSystem _confetti, _shreds, _spark, _dust, _flame, _smoke, _star, _ring;

        public void Initialize(Material soft, Material confetti)
        {
            _confetti = Create("Confetti", confetti, 700, 1.7f, 0.2f, 9f, 1.5f, Fade.Shrink);
            _shreds = Create("Shreds", confetti, 160, 0.55f, 0.26f, 9f, 1.1f, Fade.Shrink);
            _spark = Create("Sparks", soft, 220, 0.4f, 0.2f, 13f, 1.6f, Fade.Shrink);
            _dust = Create("Dust", soft, 200, 0.75f, 1.1f, 3f, -0.05f, Fade.Alpha);
            _flame = Create("Nitro", soft, 320, 0.26f, 0.75f, 0.6f, 0f, Fade.Shrink);
            _smoke = Create("Smoke", soft, 260, 1.3f, 0.9f, 0.7f, -0.22f, Fade.Alpha);
            _star = Create("Stars", soft, 160, 0.85f, 0.42f, 9f, 0.35f, Fade.Shrink);
            _ring = Create("Ring", soft, 160, 0.38f, 0.5f, 14f, 0f, Fade.Shrink);
        }

        private enum Fade { Shrink, Alpha }

        private ParticleSystem Create(string effect, Material material, int max, float life, float size, float speed, float gravity, Fade fade)
        {
            var child = new GameObject(effect);
            child.transform.SetParent(transform, false);
            var system = child.AddComponent<ParticleSystem>();
            system.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);

            ParticleSystem.MainModule main = system.main;
            main.playOnAwake = false;
            main.loop = true;
            main.maxParticles = max;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startLifetime = new ParticleSystem.MinMaxCurve(life * 0.6f, life);
            main.startSize = new ParticleSystem.MinMaxCurve(size * 0.6f, size);
            main.startSpeed = new ParticleSystem.MinMaxCurve(speed * 0.35f, speed);
            main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
            main.gravityModifier = gravity;

            ParticleSystem.EmissionModule emission = system.emission;
            emission.rateOverTime = 0f;
            ParticleSystem.ShapeModule shape = system.shape;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.25f;

            if (fade == Fade.Shrink)
            {
                ParticleSystem.SizeOverLifetimeModule shrink = system.sizeOverLifetime;
                shrink.enabled = true;
                shrink.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(new Keyframe(0f, 1f), new Keyframe(0.6f, 0.9f), new Keyframe(1f, 0f)));
            }
            else
            {
                ParticleSystem.SizeOverLifetimeModule grow = system.sizeOverLifetime;
                grow.enabled = true;
                grow.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 0.45f, 1f, 1.5f));
                ParticleSystem.ColorOverLifetimeModule color = system.colorOverLifetime;
                color.enabled = true;
                var gradient = new Gradient();
                gradient.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                    new[] { new GradientAlphaKey(0.75f, 0f), new GradientAlphaKey(0f, 1f) });
                color.color = gradient;
            }
            if (material != null && (effect == "Confetti" || effect == "Shreds"))
            {
                ParticleSystem.RotationOverLifetimeModule spin = system.rotationOverLifetime;
                spin.enabled = true;
                spin.z = new ParticleSystem.MinMaxCurve(-9f, 9f);
                ParticleSystem.LimitVelocityOverLifetimeModule drag = system.limitVelocityOverLifetime;
                drag.enabled = true;
                drag.dampen = 0.09f;
                drag.limit = 2.5f;
            }
            var renderer = child.GetComponent<ParticleSystemRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            system.Play();
            return system;
        }

        private static void Emit(ParticleSystem system, Vector3 position, Color color, int count, Vector3? velocity = null, bool ringShape = false)
        {
            if (QualityGovernor.LowPower) count = Mathf.Max(1, count / 2);
            system.transform.position = position;
            for (int i = 0; i < count; i++)
            {
                var p = new ParticleSystem.EmitParams { startColor = color, applyShapeToPosition = true };
                if (velocity.HasValue) p.velocity = velocity.Value + Random.insideUnitSphere * 0.8f;
                if (ringShape)
                {
                    float a = i * Mathf.PI * 2f / count;
                    p.velocity = new Vector3(Mathf.Cos(a), 0.05f, Mathf.Sin(a)) * 12f;
                }
                system.Emit(p, 1);
            }
        }

        public void BalloonPop(Vector3 position, Color color)
        {
            Emit(_shreds, position, color, 14);
            foreach (uint rgb in Palette.BalloonColors) Emit(_confetti, position, rgb.ToColor(), 5);
            Emit(_ring, position, Color.white, 14, null, true);
        }

        public void Impact(Vector3 position, float strength)
        {
            Emit(_spark, position, new Color(1f, 0.86f, 0.35f), Mathf.RoundToInt(Mathf.Lerp(5f, 22f, strength)));
            if (strength > 0.4f) Emit(_dust, position, new Color(1f, 1f, 1f, 0.6f), 5);
        }

        public void HammerHit(Vector3 position)
        {
            Emit(_star, position, new Color(1f, 0.9f, 0.25f), 14);
            Emit(_ring, position, new Color(1f, 0.55f, 0.8f), 18, null, true);
        }

        public void Landing(Vector3 position)
        {
            Emit(_dust, position, new Color(1f, 0.95f, 0.82f, 0.8f), 12);
            Emit(_ring, position + Vector3.up * 0.1f, new Color(1f, 0.95f, 0.8f), 16, null, true);
        }

        public void Hijack(Vector3 position)
        {
            Emit(_star, position + Vector3.up, new Color(1f, 0.85f, 0.2f), 34);
            Emit(_ring, position + Vector3.up * 0.5f, new Color(0.35f, 0.95f, 1f), 30, null, true);
            Celebrate(position, 6);
        }

        public void Celebrate(Vector3 position, int perColor = 16)
        {
            foreach (uint rgb in Palette.BalloonColors) Emit(_confetti, position + Vector3.up * 2.5f, rgb.ToColor(), perColor);
        }

        public void NitroFlame(Vector3 position, Vector3 velocity) => Emit(_flame, position, Random.value < 0.5f ? new Color(0.25f, 0.9f, 1f) : new Color(1f, 0.6f, 0.15f), 2, velocity);
        public void TyreSmoke(Vector3 position) => Emit(_smoke, position, new Color(1f, 1f, 1f, 0.45f), 1);
        public void WreckSmoke(Vector3 position) => Emit(_smoke, position, new Color(0.25f, 0.25f, 0.3f, 0.7f), 1);
    }
}
