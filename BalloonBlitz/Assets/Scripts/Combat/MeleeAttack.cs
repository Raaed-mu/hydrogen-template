using System;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Forward hammer swing: aim assist, wind-up, then one overlap + line-of-sight query.</summary>
    public sealed class MeleeAttack : MonoBehaviour
    {
        private static readonly Collider[] Hits = new Collider[16];

        private Racer _racer;
        private CombatSettings _settings;
        private float _readyAt, _strikeAt = -1f;

        public bool IsReady => Time.time >= _readyAt;
        public float CooldownProgress => Mathf.Clamp01(1f - (_readyAt - Time.time) / _settings.MeleeCooldown);
        public event Action<Racer> Swung;
        public event Action<Racer, Vehicle, Vector3> Struck;

        public void Initialize(Racer racer, CombatSettings settings)
        {
            _racer = racer;
            _settings = settings;
        }

        public bool TrySwing()
        {
            if (_racer.State != Core.RacerState.OnFoot || !IsReady) return false;
            _readyAt = Time.time + _settings.MeleeCooldown;
            _strikeAt = Time.time + _settings.MeleeWindup;
            Vehicle nearby = FindTarget(_settings.AimAssistRange, 180f, out Vector3 point);
            if (nearby != null) _racer.Motor.FaceInstantly(point - transform.position);
            _racer.Rig.PlaySwing();
            Swung?.Invoke(_racer);
            return true;
        }

        private void Update()
        {
            if (_strikeAt < 0f || Time.time < _strikeAt) return;
            _strikeAt = -1f;
            if (_racer.State != Core.RacerState.OnFoot) return;
            Vehicle target = FindTarget(_settings.MeleeRange, _settings.MeleeHalfAngle, out Vector3 point);
            if (target != null) Struck?.Invoke(_racer, target, point);
        }

        public Vehicle FindTarget(float range, float halfAngle, out Vector3 point)
        {
            Vector3 origin = transform.position + Vector3.up * 0.9f;
            int count = Physics.OverlapSphereNonAlloc(origin, range, Hits, _settings.MeleeTargets, QueryTriggerInteraction.Ignore);
            Vehicle best = null;
            float bestScore = float.MaxValue;
            point = origin;
            for (int i = 0; i < count; i++)
            {
                Vehicle vehicle = Hits[i].GetComponentInParent<Vehicle>();
                if (vehicle == null) continue;
                Vector3 closest = Hits[i].ClosestPoint(origin), offset = (closest - origin).Flat();
                float distance = offset.magnitude;
                float angle = distance < 0.6f ? 0f : Vector3.Angle(transform.forward.Flat(), offset);
                if (angle > halfAngle) continue;
                if (Physics.Linecast(origin, closest, _settings.MeleeBlockers, QueryTriggerInteraction.Ignore)) continue;
                float score = distance + angle * 0.02f + (vehicle.Health.IsAbandoned && !vehicle.Health.IsClaimable ? 4f : 0f);
                if (score >= bestScore) continue;
                bestScore = score;
                best = vehicle;
                point = closest;
            }
            return best;
        }
    }
}
