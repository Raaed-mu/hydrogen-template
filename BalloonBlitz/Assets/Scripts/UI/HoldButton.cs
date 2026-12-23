using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;

namespace BalloonBlitz
{
    /// <summary>Multi-touch hold button. A held finger may slide on or off, so left/right steering can be swiped between.</summary>
    public sealed class HoldButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerEnterHandler, IPointerExitHandler
    {
        private readonly HashSet<int> _pointers = new HashSet<int>();

        public bool IsHeld => _pointers.Count > 0;
        public event Action<bool> Changed;

        public void OnPointerDown(PointerEventData eventData) => Set(eventData.pointerId, true);
        public void OnPointerUp(PointerEventData eventData) => Set(eventData.pointerId, false);
        public void OnPointerExit(PointerEventData eventData) => Set(eventData.pointerId, false);

        public void OnPointerEnter(PointerEventData eventData)
        {
            GameObject origin = eventData.rawPointerPress != null ? eventData.rawPointerPress : eventData.pointerPress;
            if (origin != null && origin != gameObject && origin.GetComponentInParent<HoldButton>() != null) Set(eventData.pointerId, true);
            else if (origin == gameObject) Set(eventData.pointerId, true);
        }

        private void Set(int pointer, bool held)
        {
            bool before = IsHeld;
            if (held) _pointers.Add(pointer); else _pointers.Remove(pointer);
            if (before != IsHeld) Changed?.Invoke(IsHeld);
        }

        private void OnDisable()
        {
            if (!IsHeld) return;
            _pointers.Clear();
            Changed?.Invoke(false);
        }

        private void Update() => transform.localScale = Vector3.one * Mathf.Lerp(transform.localScale.x, IsHeld ? 0.9f : 1f, VectorExtensions.Damp(30f, Time.unscaledDeltaTime));
    }
}
