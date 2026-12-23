using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Sole owner of Time.timeScale: hit-stop, slow motion and pause never fight each other.</summary>
    public sealed class TimeFx : MonoBehaviour
    {
        private const float FixedStep = 0.02f;

        private float _slowScale = 1f, _slowLeft, _stopLeft;

        public bool Paused { get; private set; }

        public void HitStop(float seconds) => _stopLeft = Mathf.Max(_stopLeft, seconds);

        public void SlowMotion(float scale, float seconds)
        {
            _slowScale = scale;
            _slowLeft = seconds;
        }

        public void SetPaused(bool paused)
        {
            Paused = paused;
            AudioListener.pause = paused;
            Apply();
        }

        private void Update()
        {
            if (Paused) return;
            _stopLeft -= Time.unscaledDeltaTime;
            _slowLeft -= Time.unscaledDeltaTime;
            Apply();
        }

        private void Apply()
        {
            float scale = Paused ? 0f : _stopLeft > 0f ? 0.05f : _slowLeft > 0f ? Mathf.Lerp(1f, _slowScale, Mathf.Clamp01(_slowLeft / 0.25f)) : 1f;
            Time.timeScale = scale;
            Time.fixedDeltaTime = scale > 0f ? FixedStep * Mathf.Max(0.35f, scale) : FixedStep;
        }

        private void OnDestroy()
        {
            Time.timeScale = 1f;
            Time.fixedDeltaTime = FixedStep;
            AudioListener.pause = false;
        }
    }
}
