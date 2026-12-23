using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    public sealed class PlayerBrain : RacerBrain
    {
        private PlayerInputReader _input;
        private Transform _camera;

        public void Bind(PlayerInputReader input, Transform cameraTransform)
        {
            _input = input;
            _camera = cameraTransform;
        }

        public override void Drive(Vehicle vehicle, float now, float dt)
        {
            vehicle.Controller.Input = new DriveInput { Steer = _input.Steer, Throttle = _input.Gas, Brake = _input.Brake, Drift = _input.Drift };
            Self.Rig.Steer = _input.Steer;
        }

        public override void Run(float now, float dt)
        {
            Vector3 forward = _camera.forward.Flat().normalized, right = _camera.right.Flat().normalized;
            Self.Motor.MoveInput = forward * _input.Move.y + right * _input.Move.x;
        }

        private void Update()
        {
            if (_input == null || Time.timeScale == 0f) return;
            bool attack = _input.ConsumeAttack(), jump = _input.ConsumeJump();
            if (Self.State != RacerState.OnFoot || !Field.IsLive) return;
            if (attack) Self.Melee.TrySwing();
            if (jump) Self.Motor.QueueJump();
        }
    }
}
