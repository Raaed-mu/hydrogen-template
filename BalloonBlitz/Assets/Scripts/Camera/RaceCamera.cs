using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>One rig, four shots. Shot parameters are blended so every state change is a smooth move, never a cut.</summary>
    [RequireComponent(typeof(Camera))]
    public sealed class RaceCamera : MonoBehaviour
    {
        [System.Serializable]
        public struct Shot
        {
            public float Distance, Height, LookHeight, LookAhead, Fov, Follow, Turn;
            public static Shot Blend(in Shot a, in Shot b, float t) => new Shot
            {
                Distance = Mathf.Lerp(a.Distance, b.Distance, t), Height = Mathf.Lerp(a.Height, b.Height, t), LookHeight = Mathf.Lerp(a.LookHeight, b.LookHeight, t),
                LookAhead = Mathf.Lerp(a.LookAhead, b.LookAhead, t), Fov = Mathf.Lerp(a.Fov, b.Fov, t), Follow = Mathf.Lerp(a.Follow, b.Follow, t), Turn = Mathf.Lerp(a.Turn, b.Turn, t)
            };
        }

        [SerializeField] private Shot driving = new Shot { Distance = 5.9f, Height = 2.35f, LookHeight = 1.45f, LookAhead = 7f, Fov = 52f, Follow = 16f, Turn = 5.5f };
        [SerializeField] private Shot ejecting = new Shot { Distance = 7.5f, Height = 3.2f, LookHeight = 1f, LookAhead = 0f, Fov = 56f, Follow = 9f, Turn = 1.2f };
        [SerializeField] private Shot onFoot = new Shot { Distance = 7.2f, Height = 4.6f, LookHeight = 1.1f, LookAhead = 1.6f, Fov = 60f, Follow = 13f, Turn = 1.5f };
        [SerializeField] private Shot hijacking = new Shot { Distance = 6.2f, Height = 2.7f, LookHeight = 1.1f, LookAhead = 1f, Fov = 52f, Follow = 10f, Turn = 3f };
        [SerializeField] private float speedFov = 8f, speedDistance = 0.8f, nitroFov = 9f, maxShake = 1.6f, blendRate = 4.5f, bank = 2.2f, roadBuzz = 0.12f;
        [SerializeField] private LayerMask clipAgainst = 1;

        private Camera _camera;
        private Racer _target;
        private Shot _shot;
        private Vector3 _focus;
        private float _yaw, _bank, _trauma, _boost, _orbit;
        private bool _celebrating;

        public void Follow(Racer racer)
        {
            _camera = GetComponent<Camera>();
            _target = racer;
            _shot = driving;
            _focus = racer.Position;
            _yaw = racer.Vehicle != null ? racer.Vehicle.transform.eulerAngles.y : racer.transform.eulerAngles.y;
            _camera.fieldOfView = _shot.Fov;
            Place(1f);
        }

        public void Shake(float amount) => _trauma = Mathf.Clamp01(_trauma + amount);
        public void Celebrate() => _celebrating = true;

        private void LateUpdate()
        {
            if (_target != null && Time.deltaTime > 0f) Place(Time.deltaTime);
        }

        private Shot Desired()
        {
            switch (_target.State)
            {
                case RacerState.Ejecting: return ejecting;
                case RacerState.OnFoot: return onFoot;
                case RacerState.Hijacking: return hijacking;
                default: return driving;
            }
        }

        private void Place(float dt)
        {
            _shot = Shot.Blend(_shot, Desired(), VectorExtensions.Damp(blendRate, dt));
            Vector3 anchor = _target.Position;
            float speed = 0f, lean = 0f;
            if (_target.Vehicle != null)
            {
                VehicleController car = _target.Vehicle.Controller;
                speed = car.SpeedRatio;
                lean = Mathf.Clamp(-car.YawRate * bank * speed, -4f, 4f);
                float heading = car.transform.eulerAngles.y;
                if (car.Speed > 4f) heading = Mathf.LerpAngle(heading, Quaternion.LookRotation(car.Velocity.Flat() + car.transform.forward * 0.01f).eulerAngles.y, 0.35f);
                _yaw = Mathf.LerpAngle(_yaw, heading, VectorExtensions.Damp(_shot.Turn, dt));
                _boost = Mathf.Lerp(_boost, car.IsNitro ? 1f : 0f, VectorExtensions.Damp(6f, dt));
            }
            else
            {
                _boost = Mathf.Lerp(_boost, 0f, VectorExtensions.Damp(6f, dt));
                Vector3 move = _target.Motor.Velocity.Flat();
                float toward = Vector3.Dot(move.normalized, Quaternion.Euler(0f, _yaw, 0f) * Vector3.forward);
                if (move.magnitude > 2f && toward > -0.5f)
                    _yaw = Mathf.LerpAngle(_yaw, Quaternion.LookRotation(move).eulerAngles.y, VectorExtensions.Damp(_shot.Turn * (0.5f + 0.5f * toward), dt));
            }

            _orbit = _celebrating ? _orbit + dt * 24f : 0f;
            Quaternion turn = Quaternion.Euler(0f, _yaw + _orbit, 0f);
            _focus = Vector3.Lerp(_focus, anchor, VectorExtensions.Damp(_shot.Follow, dt));
            if ((_focus - anchor).sqrMagnitude > 900f) _focus = anchor;

            float distance = _shot.Distance + speed * speedDistance;
            Vector3 look = _focus + Vector3.up * _shot.LookHeight + turn * Vector3.forward * (_celebrating ? 0f : _shot.LookAhead);
            Vector3 pivot = _focus + Vector3.up * (_shot.LookHeight + 0.6f);
            Vector3 position = _focus + turn * new Vector3(0f, _shot.Height, -distance);
            Vector3 ray = position - pivot;
            if (Physics.SphereCast(pivot, 0.35f, ray.normalized, out RaycastHit hit, ray.magnitude, clipAgainst, QueryTriggerInteraction.Ignore))
                position = pivot + ray.normalized * Mathf.Max(1.5f, hit.distance);
            position.y = Mathf.Max(position.y, 0.7f);

            _trauma = Mathf.MoveTowards(_trauma, 0f, dt * 1.7f);
            _bank = Mathf.Lerp(_bank, lean, VectorExtensions.Damp(4f, dt));
            float shake = _trauma * _trauma * maxShake + speed * speed * roadBuzz, t = Time.unscaledTime * 24f;
            Quaternion jitter = Quaternion.Euler((Mathf.PerlinNoise(t, 0.3f) - 0.5f) * 2f * shake, (Mathf.PerlinNoise(0.7f, t) - 0.5f) * 2f * shake, (Mathf.PerlinNoise(t, t) - 0.5f) * shake + _bank);
            transform.SetPositionAndRotation(position, Quaternion.LookRotation(look - position) * jitter);
            _camera.fieldOfView = Mathf.Lerp(_camera.fieldOfView, _shot.Fov + speed * speedFov + _boost * nitroFov, VectorExtensions.Damp(7f, dt));
        }
    }
}
