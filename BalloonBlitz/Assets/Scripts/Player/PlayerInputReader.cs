using UnityEngine;
using UnityEngine.InputSystem;

namespace BalloonBlitz
{
    /// <summary>Merges Input System actions (keyboard, gamepad) with the on-screen controls.</summary>
    public sealed class PlayerInputReader : MonoBehaviour
    {
        private InputActionMap _map;
        private InputAction _steer, _gas, _brake, _drift, _move, _attack, _jump, _pause;
        private float _touchSteer;

        public ControlState Touch { get; } = new ControlState();
        public float Steer { get; private set; }
        public float Gas { get; private set; }
        public float Brake { get; private set; }
        public bool Drift { get; private set; }
        public Vector2 Move { get; private set; }
        public bool AutoGas { get; set; }
        public float Sensitivity { get; set; } = 1f;

        public bool ConsumeAttack() => _attack.WasPressedThisFrame() | Touch.ConsumeAttack();
        public bool ConsumeJump() => _jump.WasPressedThisFrame() | Touch.ConsumeJump();
        public bool ConsumePause() => _pause.WasPressedThisFrame() | Touch.ConsumePause();

        private void Awake()
        {
            _map = new InputActionMap("Gameplay");
            _steer = _map.AddAction("Steer", InputActionType.Value);
            _steer.AddCompositeBinding("1DAxis").With("Negative", "<Keyboard>/a").With("Positive", "<Keyboard>/d");
            _steer.AddCompositeBinding("1DAxis").With("Negative", "<Keyboard>/leftArrow").With("Positive", "<Keyboard>/rightArrow");
            _steer.AddBinding("<Gamepad>/leftStick/x");
            _gas = Button("Gas", "<Keyboard>/w", "<Keyboard>/upArrow", "<Gamepad>/rightTrigger");
            _brake = Button("Brake", "<Keyboard>/s", "<Keyboard>/downArrow", "<Gamepad>/leftTrigger");
            _drift = Button("Drift", "<Keyboard>/leftShift", "<Keyboard>/space", "<Gamepad>/rightShoulder");
            _move = _map.AddAction("Move", InputActionType.Value);
            _move.AddCompositeBinding("2DVector").With("Up", "<Keyboard>/w").With("Down", "<Keyboard>/s").With("Left", "<Keyboard>/a").With("Right", "<Keyboard>/d");
            _move.AddCompositeBinding("2DVector").With("Up", "<Keyboard>/upArrow").With("Down", "<Keyboard>/downArrow").With("Left", "<Keyboard>/leftArrow").With("Right", "<Keyboard>/rightArrow");
            _move.AddBinding("<Gamepad>/leftStick");
            _attack = Button("Attack", "<Keyboard>/f", "<Keyboard>/j", "<Keyboard>/enter", "<Gamepad>/buttonWest");
            _jump = Button("Jump", "<Keyboard>/space", "<Gamepad>/buttonSouth");
            _pause = Button("Pause", "<Keyboard>/escape", "<Gamepad>/start");
        }

        private InputAction Button(string actionName, params string[] bindings)
        {
            InputAction action = _map.AddAction(actionName, InputActionType.Button);
            foreach (string binding in bindings) action.AddBinding(binding);
            return action;
        }

        private void OnEnable() => _map.Enable();
        private void OnDisable() { _map.Disable(); Touch.ReleaseAll(); }
        private void OnDestroy() => _map.Dispose();

        private void Update()
        {
            float target = (Touch.Right ? 1f : 0f) - (Touch.Left ? 1f : 0f);
            _touchSteer = Mathf.MoveTowards(_touchSteer, target, Time.unscaledDeltaTime * (target == 0f ? 9f : 7f));
            Steer = Mathf.Clamp(Mathf.Clamp(_steer.ReadValue<float>() + _touchSteer, -1f, 1f) * Sensitivity, -1f, 1f);
            Brake = Touch.Brake ? 1f : Mathf.Clamp01(_brake.ReadValue<float>());
            Gas = Touch.Gas || (AutoGas && Brake < 0.1f) ? 1f : Mathf.Clamp01(_gas.ReadValue<float>());
            Drift = Touch.Drift || _drift.IsPressed();
            Move = Vector2.ClampMagnitude(_move.ReadValue<Vector2>() + Touch.Stick, 1f);
        }
    }
}
