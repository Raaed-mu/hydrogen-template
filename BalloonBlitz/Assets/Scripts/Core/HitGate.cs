namespace BalloonBlitz.Core
{
    /// <summary>Per-target hit cooldown plus temporary or permanent immunity.</summary>
    public sealed class HitGate
    {
        private float _closedUntil = float.NegativeInfinity;

        public bool IsOpen(float now) => now >= _closedUntil;

        public bool TryPass(float now, float cooldown)
        {
            if (!IsOpen(now)) return false;
            _closedUntil = now + cooldown;
            return true;
        }

        public void GrantImmunity(float until) { if (until > _closedUntil) _closedUntil = until; }
    }
}
