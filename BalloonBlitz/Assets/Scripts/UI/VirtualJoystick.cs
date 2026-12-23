using System;
using UnityEngine;
using UnityEngine.EventSystems;

namespace BalloonBlitz
{
    /// <summary>Floating stick: the base jumps to wherever the thumb lands and trails it beyond full deflection.</summary>
    public sealed class VirtualJoystick : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        [SerializeField] private float radius = 125f, deadZone = 0.12f;

        private RectTransform _area, _base, _knob;
        private Vector2 _home;
        private int _pointer = int.MinValue;

        public event Action<Vector2> Moved;

        public void Bind(RectTransform stickBase, RectTransform knob)
        {
            _area = (RectTransform)transform;
            _base = stickBase;
            _knob = knob;
            _home = stickBase.anchoredPosition;
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            if (_pointer != int.MinValue) return;
            _pointer = eventData.pointerId;
            if (Local(eventData, out Vector2 point)) _base.anchoredPosition = point;
            Apply(Vector2.zero);
        }

        public void OnDrag(PointerEventData eventData)
        {
            if (eventData.pointerId != _pointer || !Local(eventData, out Vector2 point)) return;
            Vector2 offset = point - _base.anchoredPosition;
            if (offset.magnitude > radius)
            {
                _base.anchoredPosition += offset - offset.normalized * radius;
                offset = offset.normalized * radius;
            }
            Apply(offset);
        }

        public void OnPointerUp(PointerEventData eventData)
        {
            if (eventData.pointerId == _pointer) Release();
        }

        private bool Local(PointerEventData eventData, out Vector2 point)
        {
            bool inside = RectTransformUtility.ScreenPointToLocalPointInRectangle(_area, eventData.position, eventData.pressEventCamera, out point);
            point -= new Vector2(_area.rect.xMin, _area.rect.yMin);
            return inside;
        }

        private void Apply(Vector2 offset)
        {
            _knob.anchoredPosition = offset;
            Vector2 value = offset / radius;
            Moved?.Invoke(value.magnitude < deadZone ? Vector2.zero : value);
        }

        private void Release()
        {
            _pointer = int.MinValue;
            _base.anchoredPosition = _home;
            Apply(Vector2.zero);
        }

        private void OnDisable() { if (_base != null) Release(); }
    }
}
