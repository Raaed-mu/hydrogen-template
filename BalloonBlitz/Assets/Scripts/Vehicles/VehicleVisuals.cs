using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Wheels, body lean, tyre smoke, nitro flames, wreck smoke and the hijack shield bubble.</summary>
    public sealed class VehicleVisuals : MonoBehaviour
    {
        [SerializeField] private Transform chassis, wheelFL, wheelFR, wheelRL, wheelRR;
        [SerializeField] private GameObject shield;
        [SerializeField] private float wheelRadius = 0.385f, rollPerG = 0.9f, pitchPerG = 0.55f;

        private Vehicle _vehicle;
        private VfxHub _vfx;
        private float _spin, _steer, _roll, _pitch, _lastSpeed, _wobble, _emitAt;

        public Transform Chassis => chassis;

        public void Configure(Transform body, Transform fl, Transform fr, Transform rl, Transform rr, GameObject bubble, float radius)
        { chassis = body; wheelFL = fl; wheelFR = fr; wheelRL = rl; wheelRR = rr; shield = bubble; wheelRadius = radius; }

        public void Initialize(VfxHub vfx)
        {
            _vfx = vfx;
            _vehicle = GetComponent<Vehicle>();
            _vehicle.Health.Damaged += kind => _wobble = kind == HitKind.Melee ? 1f : 0.6f;
        }

        private void LateUpdate()
        {
            if (_vehicle == null) return;
            VehicleController car = _vehicle.Controller;
            float dt = Time.deltaTime;
            if (dt <= 0f) return;

            float speed = car.Speed;
            _spin = Mathf.Repeat(_spin + speed / wheelRadius * Mathf.Rad2Deg * dt, 360f);
            _steer = Mathf.Lerp(_steer, Mathf.Clamp(car.YawRate * 16f, -32f, 32f), VectorExtensions.Damp(12f, dt));
            Quaternion roll = Quaternion.Euler(_spin, 0f, 0f), steer = Quaternion.Euler(0f, _steer, 0f);
            wheelFL.localRotation = wheelFR.localRotation = steer * roll;
            wheelRL.localRotation = wheelRR.localRotation = roll;

            float forwardG = Mathf.Clamp((speed - _lastSpeed) / dt / 9.8f, -3f, 3f);
            _lastSpeed = speed;
            _roll = Mathf.Lerp(_roll, Mathf.Clamp(car.YawRate * speed / 9.8f * rollPerG, -7f, 7f), VectorExtensions.Damp(7f, dt));
            _pitch = Mathf.Lerp(_pitch, -forwardG * pitchPerG, VectorExtensions.Damp(6f, dt));
            _wobble = Mathf.MoveTowards(_wobble, 0f, dt * 0.9f);
            float shake = Mathf.Sin(Time.time * 34f) * _wobble * 7f, idle = Mathf.Sin(Time.time * 41f) * 0.14f * (1f - car.SpeedRatio);
            chassis.localRotation = Quaternion.Euler(_pitch + shake * 0.5f, 0f, _roll + shake + idle);
            chassis.localPosition = Vector3.up * (Mathf.Sin(Time.time * 17f + _vehicle.Id) * 0.012f * car.SpeedRatio);

            bool shielded = _vehicle.Health.IsShielded;
            if (shield.activeSelf != shielded) shield.SetActive(shielded);
            if (shielded) shield.transform.localScale = new Vector3(3f, 2.4f, 5.6f) * (1f + 0.03f * Mathf.Sin(Time.time * 12f));

            if (Time.time < _emitAt) return;
            _emitAt = Time.time + 0.04f;
            if (car.IsNitro)
                for (int s = -1; s <= 1; s += 2) _vfx.NitroFlame(transform.TransformPoint(s * 0.48f, 0.26f, -2.35f), -transform.forward * 5f + car.Velocity * 0.75f);
            if (car.IsDrifting)
                for (int s = -1; s <= 1; s += 2) _vfx.TyreSmoke(transform.TransformPoint(s * 0.86f, 0.12f, -1.35f));
            if (_vehicle.Health.IsAbandoned && !_vehicle.Health.IsClaimable) _vfx.WreckSmoke(transform.TransformPoint(0f, 1.1f, 1.2f));
        }
    }
}
