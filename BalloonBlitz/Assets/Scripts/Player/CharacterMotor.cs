using System;
using UnityEngine;

namespace BalloonBlitz
{
    public enum MotorMode { Seated, Launched, OnFoot, Entering }

    /// <summary>Moves the character: seated in a car, flying after an ejection, running, or leaping into a seat.</summary>
    [RequireComponent(typeof(CharacterController))]
    public sealed class CharacterMotor : MonoBehaviour
    {
        private CharacterController _controller;
        private CharacterSettings _settings;
        private Vector3 _velocity, _entryStart;
        private Quaternion _entryRotation;
        private Transform _entrySeat;
        private float _launchedAt, _entryTime, _entryDuration, _bumpReadyAt;
        private bool _jumpQueued;

        public MotorMode Mode { get; private set; } = MotorMode.Seated;
        public Vector3 MoveInput { get; set; }
        public Vector3 Velocity => _velocity;
        public bool Grounded { get; private set; }
        public float EntryProgress => _entryDuration > 0f ? Mathf.Clamp01(_entryTime / _entryDuration) : 1f;

        public event Action Landed;
        public event Action EntryFinished;

        public void Initialize(CharacterSettings settings)
        {
            _settings = settings;
            _controller = GetComponent<CharacterController>();
        }

        public void AttachTo(Transform seat)
        {
            _controller.enabled = false;
            Mode = MotorMode.Seated;
            _velocity = Vector3.zero;
            transform.SetParent(seat, false);
            transform.localPosition = Vector3.zero;
            transform.localRotation = Quaternion.identity;
        }

        public void Detach() => transform.SetParent(null, true);

        public void Launch(Vector3 velocity)
        {
            transform.rotation = Quaternion.LookRotation(transform.forward.Flat().sqrMagnitude > 0.01f ? transform.forward.Flat() : Vector3.forward);
            _controller.enabled = true;
            _velocity = velocity;
            _launchedAt = Time.time;
            Grounded = false;
            MoveInput = Vector3.zero;
            Mode = MotorMode.Launched;
        }

        public void EnterOnFoot()
        {
            if (!_controller.enabled) _controller.enabled = true;
            Mode = MotorMode.OnFoot;
        }

        public void LeapInto(Transform seat, float duration)
        {
            _controller.enabled = false;
            _entrySeat = seat;
            _entryStart = transform.position;
            _entryRotation = transform.rotation;
            _entryDuration = duration;
            _entryTime = 0f;
            Mode = MotorMode.Entering;
        }

        public void QueueJump() => _jumpQueued = true;

        public void FaceInstantly(Vector3 direction)
        {
            if (direction.Flat().sqrMagnitude > 0.01f) transform.rotation = Quaternion.LookRotation(direction.Flat());
        }

        public bool TryBump(Vector3 away)
        {
            if (Mode != MotorMode.OnFoot || Time.time < _bumpReadyAt) return false;
            _bumpReadyAt = Time.time + _settings.BumpCooldown;
            _velocity = away.Flat().normalized * _settings.BumpPush + Vector3.up * _settings.BumpLift;
            Grounded = false;
            return true;
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            if (_settings == null || dt <= 0f) return;
            switch (Mode)
            {
                case MotorMode.Launched: StepLaunched(dt); break;
                case MotorMode.OnFoot: StepOnFoot(dt); break;
                case MotorMode.Entering: StepEntry(dt); break;
            }
        }

        private void StepLaunched(float dt)
        {
            Move(dt);
            if (Grounded && Time.time - _launchedAt >= _settings.MinimumAirTime) Landed?.Invoke();
        }

        private void StepOnFoot(float dt)
        {
            Vector3 wanted = Vector3.ClampMagnitude(MoveInput.Flat(), 1f) * _settings.RunSpeed;
            Vector3 planar = Vector3.MoveTowards(_velocity.Flat(), wanted, (Grounded ? _settings.Acceleration : _settings.AirControl) * dt);
            _velocity = new Vector3(planar.x, _velocity.y, planar.z);
            if (_jumpQueued && Grounded) { _velocity.y = _settings.JumpSpeed; Grounded = false; }
            _jumpQueued = false;
            if (wanted.sqrMagnitude > 0.05f)
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(wanted), VectorExtensions.Damp(_settings.TurnSpeed, dt));
            Move(dt);
        }

        private void Move(float dt)
        {
            _velocity.y -= _settings.Gravity * dt;
            if (Grounded && _velocity.y < 0f) _velocity.y = -2f;
            CollisionFlags hit = _controller.Move(_velocity * dt);
            Grounded = (hit & CollisionFlags.Below) != 0;
            if ((hit & CollisionFlags.Sides) != 0 && Mode == MotorMode.Launched) { _velocity.x *= 0.4f; _velocity.z *= 0.4f; }
        }

        private void StepEntry(float dt)
        {
            _entryTime += dt;
            float t = EntryProgress, eased = t * t * (3f - 2f * t);
            Vector3 arc = Vector3.up * (Mathf.Sin(t * Mathf.PI) * 1.7f);
            transform.SetPositionAndRotation(Vector3.Lerp(_entryStart, _entrySeat.position, eased) + arc, Quaternion.Slerp(_entryRotation, _entrySeat.rotation, eased));
            if (t >= 1f) EntryFinished?.Invoke();
        }
    }
}
