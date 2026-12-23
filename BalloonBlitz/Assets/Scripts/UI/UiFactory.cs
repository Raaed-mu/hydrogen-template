using System;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.UI;

namespace BalloonBlitz
{
    /// <summary>Small layout vocabulary so every screen shares the same visual identity.</summary>
    public sealed class UiFactory
    {
        public static readonly Vector2 TopLeft = new Vector2(0, 1), Top = new Vector2(0.5f, 1), TopRight = Vector2.one, Left = new Vector2(0, 0.5f), Centre = new Vector2(0.5f, 0.5f),
            Right = new Vector2(1, 0.5f), BottomLeft = Vector2.zero, Bottom = new Vector2(0.5f, 0), BottomRight = new Vector2(1, 0);

        private readonly AudioHub _audio;
        public UiTheme Theme { get; }

        public UiFactory(UiTheme theme, AudioHub audio) { Theme = theme; _audio = audio; }

        public RectTransform Canvas(Transform parent, string name, int order)
        {
            var go = new GameObject(name, typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster)) { layer = 5 };
            go.transform.SetParent(parent, false);
            var canvas = go.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = order;
            var scaler = go.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
            scaler.matchWidthOrHeight = 1f;
            EnsureEventSystem();
            RectTransform safe = Group(go.transform, "Safe Area");
            safe.gameObject.AddComponent<SafeArea>();
            return safe;
        }

        private static void EnsureEventSystem()
        {
            if (EventSystem.current != null) return;
            var go = new GameObject("Event System", typeof(EventSystem));
            go.AddComponent<InputSystemUIInputModule>().AssignDefaultActions();
        }

        public RectTransform Group(Transform parent, string name)
        {
            var rect = new GameObject(name, typeof(RectTransform)) { layer = 5 }.GetComponent<RectTransform>();
            rect.SetParent(parent, false);
            rect.anchorMin = Vector2.zero;
            rect.anchorMax = Vector2.one;
            rect.offsetMin = rect.offsetMax = Vector2.zero;
            return rect;
        }

        public RectTransform Place(RectTransform rect, Vector2 anchor, Vector2 position, Vector2 size, Vector2? pivot = null)
        {
            rect.anchorMin = rect.anchorMax = anchor;
            rect.pivot = pivot ?? anchor;
            rect.anchoredPosition = position;
            rect.sizeDelta = size;
            return rect;
        }

        public Image Image(Transform parent, string name, Sprite sprite, Color color, Vector2 anchor, Vector2 position, Vector2 size, Vector2? pivot = null)
        {
            var image = new GameObject(name, typeof(RectTransform)) { layer = 5 }.AddComponent<Image>();
            image.transform.SetParent(parent, false);
            image.sprite = sprite;
            image.color = color;
            image.raycastTarget = false;
            if (sprite != null && sprite.border.sqrMagnitude > 0f) image.type = UnityEngine.UI.Image.Type.Sliced;
            else image.preserveAspect = sprite != null;
            Place(image.rectTransform, anchor, position, size, pivot);
            return image;
        }

        public Image Panel(Transform parent, string name, Color color, Vector2 anchor, Vector2 position, Vector2 size, Vector2? pivot = null) =>
            Image(parent, name, Theme.Panel, color, anchor, position, size, pivot);

        public Text Text(Transform parent, string value, int size, Color color, TextAnchor align, Vector2 anchor, Vector2 position, Vector2 box, float outline = 3f, Vector2? pivot = null)
        {
            var text = new GameObject("Text", typeof(RectTransform)) { layer = 5 }.AddComponent<Text>();
            text.transform.SetParent(parent, false);
            text.font = Theme.Font;
            text.text = value;
            text.fontSize = size;
            text.color = color;
            text.alignment = align;
            text.raycastTarget = false;
            text.supportRichText = true;
            text.horizontalOverflow = HorizontalWrapMode.Overflow;
            text.verticalOverflow = VerticalWrapMode.Overflow;
            Place(text.rectTransform, anchor, position, box, pivot);
            if (outline > 0f)
            {
                var edge = text.gameObject.AddComponent<Outline>();
                edge.effectColor = new Color(0.08f, 0.09f, 0.28f, 0.95f);
                edge.effectDistance = new Vector2(outline, -outline);
                edge.useGraphicAlpha = true;
            }
            return text;
        }

        public Button Button(Transform parent, string label, Color color, Vector2 anchor, Vector2 position, Vector2 size, Action click, int fontSize = 44, Sprite icon = null, bool back = false)
        {
            Image image = Image(parent, label + " Button", Theme.Button, color, anchor, position, size);
            image.raycastTarget = true;
            var button = image.gameObject.AddComponent<Button>();
            button.transition = Selectable.Transition.None;
            button.gameObject.AddComponent<PressBounce>();
            button.onClick.AddListener(() =>
            {
                _audio.Play(back ? Sfx.UiBack : Sfx.UiClick);
                click?.Invoke();
            });
            if (icon != null) Image(image.transform, "Icon", icon, Color.white, string.IsNullOrEmpty(label) ? Centre : Left, new Vector2(string.IsNullOrEmpty(label) ? 0f : 26f, 4f), Vector2.one * (size.y * 0.52f));
            if (!string.IsNullOrEmpty(label)) Text(image.transform, label, fontSize, Color.white, TextAnchor.MiddleCenter, Centre, new Vector2(icon != null ? size.y * 0.24f : 0f, 5f), size, 2.5f);
            return button;
        }

        public Slider Slider(Transform parent, Vector2 anchor, Vector2 position, Vector2 size, float min, float max, float value, Color fill, Action<float> changed)
        {
            Image track = Image(parent, "Slider", Theme.Pill, new Color(0f, 0f, 0f, 0.35f), anchor, position, size);
            track.raycastTarget = true;
            RectTransform fillArea = Group(track.transform, "Fill Area");
            fillArea.offsetMin = new Vector2(5, 5);
            fillArea.offsetMax = new Vector2(-5, -5);
            Image bar = Image(fillArea, "Fill", Theme.Pill, fill, Left, Vector2.zero, Vector2.zero);
            RectTransform handleArea = Group(track.transform, "Handle Area");
            handleArea.offsetMin = new Vector2(size.y * 0.5f, 0);
            handleArea.offsetMax = new Vector2(-size.y * 0.5f, 0);
            Image handle = Image(handleArea, "Handle", Theme.Circle, Color.white, Left, Vector2.zero, new Vector2(size.y * 1.35f, size.y * 0.35f), Centre);
            handle.raycastTarget = true;
            var slider = track.gameObject.AddComponent<Slider>();
            slider.transition = Selectable.Transition.None;
            slider.fillRect = bar.rectTransform;
            slider.handleRect = handle.rectTransform;
            slider.targetGraphic = handle;
            slider.minValue = min;
            slider.maxValue = max;
            slider.value = value;
            slider.onValueChanged.AddListener(v => changed(v));
            return slider;
        }

        public HoldButton Hold(Transform parent, string name, Sprite icon, Color color, Vector2 anchor, Vector2 position, float size, Action<bool> changed)
        {
            Image image = Image(parent, name, Theme.RoundButton, new Color(color.r, color.g, color.b, 0.86f), anchor, position, Vector2.one * size, Centre);
            image.raycastTarget = true;
            image.raycastPadding = Vector4.one * -18f;
            Image(image.transform, "Icon", icon, Color.white, Centre, new Vector2(0, 6), Vector2.one * (size * 0.5f));
            var hold = image.gameObject.AddComponent<HoldButton>();
            hold.Changed += changed;
            return hold;
        }

        public static void Stretch(RectTransform rect)
        {
            rect.anchorMin = Vector2.zero;
            rect.anchorMax = Vector2.one;
            rect.offsetMin = rect.offsetMax = Vector2.zero;
        }
    }
}
