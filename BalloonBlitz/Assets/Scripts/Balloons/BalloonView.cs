using System;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>One balloon: spring-driven string tilt from car motion and wind, with inflate and pop.</summary>
    public sealed class BalloonView : MonoBehaviour
    {
        [SerializeField] private Transform envelope;
        [SerializeField] private float stiffness = 38f, damping = 5.5f, velocityLean = 0.021f, windStrength = 0.16f, baseScale = 1f;

        private Vector3 _lean, _leanVelocity, _lastPosition, _rest;
        private float _phase, _inflation;

        public bool IsVisible { get; private set; }
        public Color Color { get; private set; }
        public Vector3 Centre => transform.position + transform.up * (1.43f * transform.lossyScale.y);

        public void Configure(Transform balloonEnvelope) => envelope = balloonEnvelope;

        public void Initialize(Color color, Vector3 restDirection, float scale, int index)
        {
            Color = color;
            _rest = restDirection.normalized;
            baseScale = scale;
            _phase = index * 1.7f;
            foreach (Renderer r in GetComponentsInChildren<Renderer>(true))
            {
                Material[] materials = r.sharedMaterials;
                for (int i = 0; i < materials.Length; i++)
                    if (materials[i] != null && materials[i].name == "Balloon") materials[i] = TintCache.Get(materials[i], color);
                r.sharedMaterials = materials;
            }
        }

        public void Show()
        {
            IsVisible = true;
            _inflation = 0f;
            _lean = _leanVelocity = Vector3.zero;
            _lastPosition = transform.position;
            gameObject.SetActive(true);
        }

        public void Hide()
        {
            IsVisible = false;
            gameObject.SetActive(false);
        }

        private void LateUpdate()
        {
            float dt = Mathf.Min(Time.deltaTime, 0.033f);
            if (dt <= 0f || transform.parent == null) return;
            Vector3 velocity = Vector3.ClampMagnitude((transform.position - _lastPosition) / dt, 45f);
            _lastPosition = transform.position;

            float t = Time.time;
            var wind = new Vector3(Mathf.Sin(t * 1.3f + _phase), 0f, Mathf.Cos(t * 1.7f + _phase * 1.4f)) * windStrength;
            Vector3 target = Vector3.ClampMagnitude(-velocity.Flat() * velocityLean, 1.1f) + wind;
            _leanVelocity += ((target - _lean) * stiffness - _leanVelocity * damping) * dt;
            _lean += _leanVelocity * dt;

            Vector3 up = (transform.parent.TransformDirection(_rest) + _lean).normalized;
            Quaternion twist = Quaternion.AngleAxis(Mathf.Sin(t * 0.9f + _phase) * 25f, Vector3.up);
            transform.rotation = Quaternion.FromToRotation(Vector3.up, up) * twist;

            _inflation = Mathf.Min(1f, _inflation + dt * 2.6f);
            float elastic = 1f + Mathf.Pow(2f, -9f * _inflation) * Mathf.Sin((_inflation - 0.075f) * 20.9f);
            float breathe = 1f + 0.025f * Mathf.Sin(t * 3.1f + _phase);
            transform.localScale = Vector3.one * (baseScale * Mathf.Max(0.01f, _inflation >= 1f ? 1f : elastic));
            if (envelope != null) envelope.localScale = new Vector3(breathe, 2f - breathe, breathe);
        }
    }
}
