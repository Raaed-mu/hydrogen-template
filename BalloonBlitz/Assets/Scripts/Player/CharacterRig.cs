using System.Collections.Generic;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>
    /// Procedural animation for the jointed cartoon character: idle, run, jump, eject tumble, fall, hammer swing,
    /// vehicle entry, seated driving and celebration. Negative X rotation swings a limb forward.
    /// </summary>
    public sealed class CharacterRig : MonoBehaviour
    {
        private const float SwingTime = 0.42f;

        [SerializeField] private Transform root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR;
        [SerializeField] private GameObject hammer;

        private readonly Dictionary<Transform, Quaternion> _targets = new Dictionary<Transform, Quaternion>();
        private Transform[] _joints;
        private CharacterMotor _motor;
        private Vector3 _hipsRest;
        private float _cycle, _swing = 1f, _squash, _celebrateUntil, _tumble, _seatDrop;

        public RacerState State { get; set; }
        public float Steer { get; set; }

        public void Configure(IReadOnlyDictionary<string, Transform> parts, GameObject heldHammer)
        {
            root = parts["Character"]; hips = parts["Hips"]; torso = parts["Torso"]; head = parts["Head"];
            armL = parts["ArmL"]; armR = parts["ArmR"]; foreL = parts["ArmLFore"]; foreR = parts["ArmRFore"];
            legL = parts["LegL"]; legR = parts["LegR"]; shinL = parts["LegLShin"]; shinR = parts["LegRShin"];
            hammer = heldHammer;
        }

        public void Initialize(CharacterMotor motor)
        {
            _motor = motor;
            _hipsRest = hips.localPosition;
            _joints = new[] { hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR };
        }

        public void PlaySwing() => _swing = 0f;
        public void PlayLand() => _squash = 1f;
        public void Celebrate(float seconds) => _celebrateUntil = Time.time + seconds;

        private void LateUpdate()
        {
            if (_joints == null) return;
            float dt = Time.deltaTime, t = Time.time;
            foreach (Transform joint in _joints) _targets[joint] = Quaternion.identity;
            float hipsLift = 0f, sharpness = 16f;
            bool showHammer = State == RacerState.OnFoot;
            if (hammer.activeSelf != showHammer) hammer.SetActive(showHammer);

            switch (State)
            {
                case RacerState.Driving: PoseSeated(t); break;
                case RacerState.Ejecting: PoseTumble(t, dt); break;
                case RacerState.Hijacking: PoseLeap(); break;
                default:
                    if (!_motor.Grounded) PoseAir(t);
                    else
                    {
                        float speed = _motor.Velocity.Flat().magnitude;
                        if (speed > 0.8f) hipsLift = PoseRun(speed, dt);
                        else { PoseIdle(t); hipsLift = Mathf.Sin(t * 2.6f) * 0.012f; }
                    }
                    break;
            }
            if (State != RacerState.Ejecting) _tumble = Mathf.MoveTowardsAngle(_tumble, 0f, 720f * dt);
            if (_swing < 1f) { PoseSwing(); sharpness = 34f; _swing = Mathf.Min(1f, _swing + dt / SwingTime); }

            float blend = VectorExtensions.Damp(sharpness, dt);
            foreach (Transform joint in _joints) joint.localRotation = Quaternion.Slerp(joint.localRotation, _targets[joint], blend);
            hips.localPosition = Vector3.Lerp(hips.localPosition, _hipsRest + Vector3.up * hipsLift, blend);
            float drop = State == RacerState.Driving ? 0.55f : State == RacerState.Hijacking ? 0.55f * _motor.EntryProgress : 0f;
            _seatDrop = Mathf.MoveTowards(_seatDrop, drop, 3.5f * dt);
            root.localRotation = Quaternion.Euler(_tumble, 0f, 0f);
            root.localPosition = Quaternion.Euler(_tumble, 0f, 0f) * new Vector3(0f, -0.8f, 0f) + new Vector3(0f, 0.8f - _seatDrop, 0f);
            _squash = Mathf.MoveTowards(_squash, 0f, dt * 3.6f);
            float squash = Mathf.Sin(_squash * Mathf.PI) * 0.28f;
            root.localScale = new Vector3(1f + squash * 0.6f, 1f - squash, 1f + squash * 0.6f);
        }

        private void Set(Transform joint, float x, float y = 0f, float z = 0f) => _targets[joint] = Quaternion.Euler(x, y, z);

        private void PoseSeated(float t)
        {
            Set(legL, -80f, -7f); Set(legR, -80f, 7f); Set(shinL, 26f); Set(shinR, 26f);
            if (t < _celebrateUntil)
            {
                float wave = Mathf.Sin(t * 14f) * 16f;
                Set(armL, -165f, 0f, -14f + wave); Set(armR, -165f, 0f, 14f + wave);
                Set(head, -12f, wave * 0.5f);
                return;
            }
            Set(armL, -62f - Steer * 22f, 12f); Set(armR, -62f + Steer * 22f, -12f);
            Set(foreL, -18f); Set(foreR, -18f);
            Set(torso, 4f, 0f, -Steer * 6f);
            Set(head, Mathf.Sin(t * 9f) * 1.2f, Steer * 24f, -Steer * 8f);
        }

        private void PoseIdle(float t)
        {
            if (t < _celebrateUntil)
            {
                float hop = Mathf.Sin(t * 15f) * 18f;
                Set(armL, -160f, 0f, -20f + hop); Set(armR, -160f, 0f, 20f + hop); Set(torso, -6f);
                return;
            }
            float b = Mathf.Sin(t * 2.6f);
            Set(torso, 2f + b * 1.6f); Set(head, -b * 2f, Mathf.Sin(t * 0.8f) * 16f);
            Set(armL, b * 4f, 0f, -14f); Set(armR, -38f + b * 3f, 0f, 12f);
            Set(foreL, -14f); Set(foreR, -42f);
        }

        private float PoseRun(float speed, float dt)
        {
            _cycle += speed * 1.75f * dt;
            float s = Mathf.Sin(_cycle), c = Mathf.Cos(_cycle), reach = Mathf.Clamp01(speed / 7f) * 58f;
            Set(legL, -s * reach); Set(legR, s * reach);
            Set(shinL, Mathf.Max(0f, -c) * 88f + 8f); Set(shinR, Mathf.Max(0f, c) * 88f + 8f);
            Set(armL, s * reach * 1.05f, 0f, -12f); Set(armR, -46f - s * reach * 0.45f, 0f, 14f);
            Set(foreL, -76f); Set(foreR, -52f);
            Set(torso, 15f, -s * 10f); Set(head, -11f, s * 7f); Set(hips, 0f, s * 9f, c * 3f);
            return Mathf.Abs(c) * 0.09f;
        }

        private void PoseAir(float t)
        {
            float f = Mathf.Sin(t * 19f) * 14f;
            Set(armL, -100f, 0f, -52f + f); Set(armR, -120f, 0f, 48f - f);
            Set(legL, -48f); Set(shinL, 62f); Set(legR, 18f); Set(shinR, 46f); Set(torso, 6f);
        }

        private void PoseTumble(float t, float dt)
        {
            _tumble = Mathf.Repeat(_tumble - 560f * dt, 360f);
            float f = Mathf.Sin(t * 27f), g = Mathf.Cos(t * 23f);
            Set(armL, -150f + f * 45f, 0f, -48f); Set(armR, -150f - g * 45f, 0f, 48f);
            Set(foreL, -22f); Set(foreR, -22f);
            Set(legL, -32f + g * 46f, 0f, -20f); Set(legR, -32f - f * 46f, 0f, 20f);
            Set(shinL, 38f); Set(shinR, 38f); Set(head, -16f, f * 22f);
        }

        private void PoseLeap()
        {
            float p = _motor.EntryProgress;
            Set(armL, -160f + p * 95f, 0f, -18f); Set(armR, -160f + p * 95f, 0f, 18f);
            Set(legL, Mathf.Lerp(-70f, -80f, p)); Set(legR, Mathf.Lerp(24f, -80f, p));
            Set(shinL, 58f - p * 30f); Set(shinR, 40f - p * 14f); Set(torso, 16f * (1f - p));
        }

        private void PoseSwing()
        {
            float p = _swing;
            if (p < 0.3f) { Set(armR, -190f, 0f, 14f); Set(foreR, -34f); Set(armL, -150f, 0f, -8f); Set(torso, -20f, 14f); }
            else if (p < 0.75f) { Set(armR, -28f, 0f, -6f); Set(foreR, -4f); Set(armL, -40f, 0f, 10f); Set(torso, 34f, -16f); Set(head, -22f); }
        }
    }
}
