using BalloonBlitz.Core;
using UnityEngine;
using UnityEngine.UI;

namespace BalloonBlitz
{
    /// <summary>State-dependent touch controls: only the set that applies right now is active.</summary>
    public sealed class ControlsView : MonoBehaviour
    {
        private GameObject _driving, _onFoot;
        private Image _attackCooldown;
        private Racer _player;

        public void Build(UiFactory ui, RectTransform parent, PlayerInputReader input, Racer player)
        {
            _player = player;
            ControlState touch = input.Touch;
            UiTheme t = ui.Theme;

            RectTransform drive = ui.Group(parent, "Driving Controls");
            _driving = drive.gameObject;
            ui.Hold(drive, "Steer Left", t.IconLeft, t.Blue, UiFactory.BottomLeft, new Vector2(170, 175), 230, held => touch.Left = held);
            ui.Hold(drive, "Steer Right", t.IconRight, t.Blue, UiFactory.BottomLeft, new Vector2(430, 175), 230, held => touch.Right = held);
            ui.Hold(drive, "Accelerate", t.IconGas, t.Green, UiFactory.BottomRight, new Vector2(-170, 190), 250, held => touch.Gas = held);
            ui.Hold(drive, "Brake", t.IconBrake, t.Red, UiFactory.BottomRight, new Vector2(-405, 135), 180, held => touch.Brake = held);
            ui.Hold(drive, "Drift", t.IconDrift, t.Orange, UiFactory.BottomRight, new Vector2(-370, 345), 165, held => touch.Drift = held);

            RectTransform foot = ui.Group(parent, "On-foot Controls");
            _onFoot = foot.gameObject;
            Image area = ui.Image(foot, "Joystick Area", null, Color.clear, UiFactory.BottomLeft, Vector2.zero, Vector2.zero);
            area.raycastTarget = true;
            area.rectTransform.anchorMax = new Vector2(0.5f, 0.85f);
            Image ring = ui.Image(area.transform, "Stick", t.Ring, new Color(1, 1, 1, 0.75f), UiFactory.BottomLeft, new Vector2(270, 240), Vector2.one * 300, UiFactory.Centre);
            Image knob = ui.Image(ring.transform, "Knob", t.RoundButton, new Color(1, 1, 1, 0.95f), UiFactory.Centre, Vector2.zero, Vector2.one * 135);
            var stick = area.gameObject.AddComponent<VirtualJoystick>();
            stick.Bind(ring.rectTransform, knob.rectTransform);
            stick.Moved += value => touch.Stick = value;

            HoldButton attack = ui.Hold(foot, "Attack", t.IconHammer, t.Pink, UiFactory.BottomRight, new Vector2(-215, 220), 310, held => { if (held) touch.PressAttack(); });
            _attackCooldown = ui.Image(attack.transform, "Cooldown", t.Circle, new Color(0, 0, 0, 0.32f), UiFactory.Centre, new Vector2(0, 4), Vector2.one * 280);
            _attackCooldown.type = Image.Type.Filled;
            _attackCooldown.fillMethod = Image.FillMethod.Radial360;
            ui.Hold(foot, "Jump", t.IconJump, t.Cyan, UiFactory.BottomRight, new Vector2(-460, 150), 170, held => { if (held) touch.PressJump(); });

            Apply(player.State);
            player.StateChanged += (from, to) => { touch.ReleaseAll(); Apply(to); };
        }

        private void Apply(RacerState state)
        {
            _driving.SetActive(state == RacerState.Driving);
            _onFoot.SetActive(state == RacerState.OnFoot);
        }

        private void Update()
        {
            if (_onFoot != null && _onFoot.activeSelf) _attackCooldown.fillAmount = 1f - _player.Melee.CooldownProgress;
        }
    }
}
