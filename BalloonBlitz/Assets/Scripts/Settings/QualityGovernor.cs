using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace BalloonBlitz
{
    /// <summary>Targets 60 FPS and steps down to a stable 30 FPS profile when a device cannot hold it.</summary>
    public sealed class QualityGovernor : MonoBehaviour
    {
        [SerializeField] private float slowFrame = 1f / 45f;
        [SerializeField] private float patience = 5f;

        private float _average = 1f / 60f, _slowFor;
        private Camera _camera;

        private static bool _downgraded;

        public static bool LowPower { get; private set; }

        public void Initialize(Camera target, bool forceLowPower)
        {
            _camera = target;
            LowPower = forceLowPower || _downgraded;
            Apply();
        }

        private void Update()
        {
            if (LowPower || Time.timeSinceLevelLoad < 4f) return;
            _average = Mathf.Lerp(_average, Time.unscaledDeltaTime, 0.05f);
            _slowFor = _average > slowFrame ? _slowFor + Time.unscaledDeltaTime : 0f;
            if (_slowFor < patience) return;
            LowPower = _downgraded = true;
            Apply();
        }

        private void Apply()
        {
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = LowPower ? 30 : 60;
            if (_camera == null) return;
            UniversalAdditionalCameraData data = _camera.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = !LowPower;
            data.renderShadows = !LowPower || !Application.isMobilePlatform;
            if (LowPower && !Application.isEditor && GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset pipeline)
                pipeline.renderScale = 0.75f;
        }
    }
}
