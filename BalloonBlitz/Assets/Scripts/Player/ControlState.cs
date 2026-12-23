using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Raw touch state written by on-screen widgets and read by PlayerInputReader.</summary>
    public sealed class ControlState
    {
        public bool Left, Right, Gas, Brake, Drift;
        public Vector2 Stick;
        private bool _attack, _jump, _pause;

        public void PressAttack() => _attack = true;
        public void PressJump() => _jump = true;
        public void PressPause() => _pause = true;
        public bool ConsumeAttack() => Consume(ref _attack);
        public bool ConsumeJump() => Consume(ref _jump);
        public bool ConsumePause() => Consume(ref _pause);

        public void ReleaseAll()
        {
            Left = Right = Gas = Brake = Drift = _attack = _jump = _pause = false;
            Stick = Vector2.zero;
        }

        private static bool Consume(ref bool flag)
        {
            bool value = flag;
            flag = false;
            return value;
        }
    }
}
