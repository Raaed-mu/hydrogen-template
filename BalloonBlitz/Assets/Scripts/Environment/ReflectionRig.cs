using UnityEngine;
using UnityEngine.Rendering;

namespace BalloonBlitz
{
    /// <summary>Realtime probe that travels with the camera so palms and sky slide across the paintwork. One face is refreshed per frame.</summary>
    public sealed class ReflectionRig : MonoBehaviour
    {
        [SerializeField] private float ahead = 6f, height = 1.6f;
        [SerializeField] private int resolution = 128;

        private ReflectionProbe _probe;
        private int _render = -1;

        private void Start()
        {
            var holder = new GameObject("Reflection Probe");
            _probe = holder.AddComponent<ReflectionProbe>();
            _probe.mode = ReflectionProbeMode.Realtime;
            _probe.refreshMode = ReflectionProbeRefreshMode.ViaScripting;
            _probe.timeSlicingMode = ReflectionProbeTimeSlicingMode.IndividualFaces;
            _probe.resolution = resolution;
            _probe.hdr = true;
            _probe.size = Vector3.one * 160f;
            _probe.farClipPlane = 160f;
            _probe.shadowDistance = 0f;
            _probe.cullingMask = ~(1 << GameLayers.Vehicle | 1 << GameLayers.Character | 1 << GameLayers.Trigger);
            Refresh();
        }

        private void LateUpdate()
        {
            if (QualityGovernor.LowPower || !_probe.IsFinishedRendering(_render)) return;
            Refresh();
        }

        private void Refresh()
        {
            Vector3 forward = Vector3.ProjectOnPlane(transform.forward, Vector3.up).normalized;
            Vector3 position = transform.position + forward * ahead;
            position.y = height;
            _probe.transform.position = position;
            _render = _probe.RenderProbe();
        }

        private void OnDestroy()
        {
            if (_probe != null) Destroy(_probe.gameObject);
        }
    }
}
