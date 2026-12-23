using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Fixed pool of voices plus one music source.</summary>
    public sealed class AudioHub : MonoBehaviour
    {
        private const int Voices = 14;

        private AudioLibrary _library;
        private AudioSource[] _pool;
        private AudioSource _music;
        private int _next;

        public static float SfxVolume { get; private set; } = 1f;

        public void Initialize(AudioLibrary library, AudioClip music)
        {
            _library = library;
            _pool = new AudioSource[Voices];
            for (int i = 0; i < Voices; i++)
            {
                var child = new GameObject("Voice " + i);
                child.transform.SetParent(transform, false);
                var source = child.AddComponent<AudioSource>();
                source.playOnAwake = false;
                source.rolloffMode = AudioRolloffMode.Linear;
                source.minDistance = 8f;
                source.maxDistance = 75f;
                source.dopplerLevel = 0f;
                _pool[i] = source;
            }
            _music = gameObject.AddComponent<AudioSource>();
            _music.clip = music;
            _music.loop = true;
            _music.ignoreListenerPause = true;
            ApplyVolumes();
            if (music != null) _music.Play();
        }

        public void ApplyVolumes()
        {
            PlayerProfile profile = PlayerProfile.Current;
            SfxVolume = profile.SfxVolume;
            if (_music != null) _music.volume = profile.MusicVolume * 0.42f;
        }

        public void SetMusicPitch(float pitch) => _music.pitch = pitch;

        public void Play(Sfx id, float volume = 1f) => Emit(id, Vector3.zero, 0f, volume, 0f);
        public void PlayAt(Sfx id, Vector3 position, float volume = 1f, float pitchJitter = 0.08f) => Emit(id, position, 0.85f, volume, pitchJitter);

        private void Emit(Sfx id, Vector3 position, float spatial, float volume, float jitter)
        {
            AudioClip clip = _library.Get(id);
            if (clip == null || SfxVolume <= 0f) return;
            AudioSource source = _pool[_next];
            for (int i = 0; i < Voices && source.isPlaying; i++) source = _pool[_next = (_next + 1) % Voices];
            _next = (_next + 1) % Voices;
            source.transform.position = position;
            source.spatialBlend = spatial;
            source.clip = clip;
            source.volume = volume * SfxVolume;
            source.pitch = 1f + Random.Range(-jitter, jitter);
            source.ignoreListenerPause = spatial == 0f;
            source.Play();
        }
    }
}
