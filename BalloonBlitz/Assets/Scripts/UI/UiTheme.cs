using UnityEngine;

namespace BalloonBlitz
{
    [CreateAssetMenu(menuName = "Balloon Blitz/UI Theme")]
    public sealed class UiTheme : ScriptableObject
    {
        public Font Font;
        public Sprite Panel, Button, Pill, Circle, RoundButton, Ring, SpeedLines;
        public Sprite IconLeft, IconRight, IconGas, IconBrake, IconDrift, IconHammer, IconJump, IconBalloon, IconPause, IconCoin, IconFlag, IconSkull, IconFoot;
        public Color Navy = new Color32(28, 34, 92, 255), Blue = new Color32(47, 123, 255, 255), Cyan = new Color32(53, 226, 255, 255);
        public Color Pink = new Color32(255, 79, 160, 255), Yellow = new Color32(255, 210, 63, 255), Green = new Color32(61, 214, 110, 255);
        public Color Red = new Color32(255, 75, 75, 255), Orange = new Color32(255, 146, 43, 255), White = Color.white;
    }
}
