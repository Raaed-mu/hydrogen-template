using UnityEngine;
using UnityEngine.EventSystems;

namespace BalloonBlitz
{
    public sealed class PressBounce : MonoBehaviour, IPointerDownHandler, IPointerUpHandler
    {
        private float _target = 1f;

        public void OnPointerDown(PointerEventData eventData) => _target = 0.92f;
        public void OnPointerUp(PointerEventData eventData) => _target = 1f;
        private void OnDisable() { _target = 1f; transform.localScale = Vector3.one; }
        private void Update() => transform.localScale = Vector3.one * Mathf.Lerp(transform.localScale.x, _target, VectorExtensions.Damp(26f, Time.unscaledDeltaTime));
    }
}
