using UnityEngine;

namespace BalloonBlitz
{
    public sealed class VehicleAudio : MonoBehaviour
    {
        private VehicleController _controller;
        private AudioSource _engine, _skid;
        private float _volume = 1f;

        public void Initialize(VehicleController controller, AudioLibrary library)
        {
            _controller = controller;
            _engine = CreateLoop(library.EngineLoop);
            _skid = CreateLoop(library.SkidLoop);
        }

        public void SetFocus(bool isPlayerCar) => _volume = isPlayerCar ? 0.42f : 0.26f;

        private AudioSource CreateLoop(AudioClip clip)
        {
            var source = gameObject.AddComponent<AudioSource>();
            source.clip = clip;
            source.loop = true;
            source.spatialBlend = 1f;
            source.rolloffMode = AudioRolloffMode.Linear;
            source.minDistance = 6f;
            source.maxDistance = 55f;
            source.dopplerLevel = 0.35f;
            source.volume = 0f;
            if (clip != null) source.Play();
            return source;
        }

        private void Update()
        {
            if (_controller == null) return;
            float dt = Time.deltaTime, sfx = AudioHub.SfxVolume;
            float rev = _controller.Powered ? 0.75f + _controller.SpeedRatio * 1.25f + (_controller.IsNitro ? 0.35f : 0f) : 0.5f;
            _engine.pitch = Mathf.Lerp(_engine.pitch, rev, VectorExtensions.Damp(6f, dt));
            _engine.volume = Mathf.Lerp(_engine.volume, _controller.Powered ? _volume * sfx : 0f, VectorExtensions.Damp(5f, dt));
            _skid.volume = Mathf.Lerp(_skid.volume, _controller.IsDrifting ? 0.32f * sfx : 0f, VectorExtensions.Damp(14f, dt));
        }
    }
}
