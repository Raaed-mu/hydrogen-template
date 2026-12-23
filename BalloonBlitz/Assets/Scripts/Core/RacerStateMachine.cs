using System;

namespace BalloonBlitz.Core
{
    public enum RacerState { Driving, Ejecting, OnFoot, Hijacking }

    public sealed class RacerStateMachine
    {
        public RacerState Current { get; private set; }
        public float EnteredAt { get; private set; }

        public event Action<RacerState, RacerState> Changed;

        public RacerStateMachine(RacerState initial = RacerState.Driving) { Current = initial; }

        public static bool IsAllowed(RacerState from, RacerState to)
        {
            switch (from)
            {
                case RacerState.Driving: return to == RacerState.Ejecting;
                case RacerState.Ejecting: return to == RacerState.OnFoot;
                case RacerState.OnFoot: return to == RacerState.Hijacking;
                case RacerState.Hijacking: return to == RacerState.Driving;
                default: return false;
            }
        }

        public bool TryTransition(RacerState next, float now)
        {
            if (!IsAllowed(Current, next)) return false;
            RacerState previous = Current;
            Current = next;
            EnteredAt = now;
            Changed?.Invoke(previous, next);
            return true;
        }
    }
}
