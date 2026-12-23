using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Applies the shared arcade DriveModel to a Rigidbody. No WheelColliders involved.</summary>
    [RequireComponent(typeof(Rigidbody))]
    public sealed class VehicleController : MonoBehaviour
    {
        [SerializeField] private VehicleStats stats;
        [SerializeField] private float groundProbe = 0.6f;

        private Rigidbody _body;
        private float _stunnedUntil, _nitroUntil;

        public VehicleStats Stats => stats;
        public DriveInput Input { get; set; }
        public float Surface { get; set; } = 1f;
        public bool Powered { get; set; }
        public bool Grounded { get; private set; }
        public Vector3 ImpactVelocity { get; private set; }
        public float YawRate { get; private set; }
        public Rigidbody Body => _body != null ? _body : _body = GetComponent<Rigidbody>();
        public Vector3 Velocity => Body.linearVelocity;
        public float Speed => Vector3.Dot(Body.linearVelocity, transform.forward);
        public float SideSpeed => Vector3.Dot(Body.linearVelocity, transform.right);
        public float SpeedRatio => Mathf.Clamp01(Mathf.Abs(Speed) / stats.Drive.MaxSpeed);
        public float Heading => transform.eulerAngles.y * Mathf.Deg2Rad;
        public bool IsNitro => Powered && Time.time < _nitroUntil;
        public bool IsStunned => Time.time < _stunnedUntil;
        public bool IsDrifting => Grounded && Mathf.Abs(SideSpeed) > 3.2f && Mathf.Abs(Speed) > 5f;

        public void Configure(VehicleStats vehicleStats) => stats = vehicleStats;

        public void ActivateNitro(float duration) => _nitroUntil = Mathf.Max(_nitroUntil, Time.time + duration);

        public void Stun(float duration, float speedKept)
        {
            _stunnedUntil = Mathf.Max(_stunnedUntil, Time.time + duration);
            _nitroUntil = 0f;
            Body.linearVelocity *= speedKept;
        }

        public void Kick(Vector3 velocityChange) => Body.AddForce(velocityChange, ForceMode.VelocityChange);

        public void ResetMotion()
        {
            _stunnedUntil = _nitroUntil = 0f;
            Input = default;
        }

        private void FixedUpdate()
        {
            Grounded = Physics.Raycast(transform.position + Vector3.up * 0.3f, Vector3.down, groundProbe, GameLayers.GroundMask, QueryTriggerInteraction.Ignore);
            Vector3 velocity = Body.linearVelocity;
            if (Grounded)
            {
                DriveInput input = Powered && !IsStunned ? Input : new DriveInput { Brake = Speed > 0.5f ? 0.45f : 0f };
                var state = new DriveState { Velocity = velocity.ToPlanar(), Heading = Heading, YawRate = Body.angularVelocity.y };
                state = DriveModel.Step(state, input, stats.Drive, IsNitro, Surface, Time.fixedDeltaTime);
                velocity = state.Velocity.ToWorld(velocity.y);
                Body.linearVelocity = velocity;
                Body.angularVelocity = new Vector3(0f, state.YawRate, 0f);
                YawRate = state.YawRate;
            }
            ImpactVelocity = velocity;
        }
    }
}
