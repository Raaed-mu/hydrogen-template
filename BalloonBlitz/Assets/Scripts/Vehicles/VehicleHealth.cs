using System;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    public enum HitKind { Ram, Melee }

    /// <summary>Read model for protection plus the physical reaction to a confirmed hit.</summary>
    public sealed class VehicleHealth : MonoBehaviour
    {
        private CarRecord _record;
        private VehicleController _controller;
        private float _shieldUntil;

        public bool IsShielded => Time.time < _shieldUntil;
        public bool IsImmune => _record != null && !_record.Gate.IsOpen(Time.time);
        public bool IsAbandoned => _record != null && _record.IsAbandoned;
        public bool IsClaimable => IsAbandoned && Time.time >= _record.LockedUntil;
        public event Action<HitKind> Damaged;

        public void Initialize(CarRecord record, VehicleController controller)
        {
            _record = record;
            _controller = controller;
        }

        public void ShowShield(float duration) => _shieldUntil = Time.time + duration;

        public void React(HitKind kind, Vector3 direction, CombatSettings settings)
        {
            if (kind == HitKind.Melee) _controller.Stun(settings.MeleeStun, settings.MeleeSpeedKept);
            else _controller.Kick(direction.Flat().normalized * settings.RamKick);
            Damaged?.Invoke(kind);
        }
    }
}
