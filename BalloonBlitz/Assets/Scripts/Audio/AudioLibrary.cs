using System;
using UnityEngine;

namespace BalloonBlitz
{
    public enum Sfx
    {
        BalloonPop1, BalloonPop2, BalloonPop3, BalloonGet, Crash, RamHit, Nitro, Swing, HammerHit, Clank, Eject, Land, Hijack,
        Victory, Defeat, CountBeep, CountGo, UiClick, UiBack, Coin, Lap, VoiceYelp, VoiceCheer, VoiceOof, VoiceHup
    }

    /// <summary>Clips indexed by the Sfx enum; swap any of them in the Inspector.</summary>
    [CreateAssetMenu(menuName = "Balloon Blitz/Audio Library")]
    public sealed class AudioLibrary : ScriptableObject
    {
        public AudioClip[] Effects = new AudioClip[Enum.GetValues(typeof(Sfx)).Length];
        public AudioClip EngineLoop, SkidLoop, RaceMusic, MenuMusic;

        public AudioClip Get(Sfx id) => (int)id < Effects.Length ? Effects[(int)id] : null;
    }
}
