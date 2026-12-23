using System.Collections.Generic;
using BalloonBlitz.Core;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace BalloonBlitz
{
    /// <summary>Race HUD: position, laps, balloons, speed, progress, rivals, announcements and the on-foot target marker.</summary>
    public sealed class HudController : MonoBehaviour
    {
        private sealed class RivalRow { public Racer Racer; public Image Icon; public Text Label; public RectTransform Root; }

        private readonly List<RivalRow> _rivals = new List<RivalRow>();
        private readonly List<(Racer racer, RectTransform dot)> _dots = new List<(Racer, RectTransform)>();
        private RaceManager _race;
        private RaceField _field;
        private UiFactory _ui;
        private TimeFx _time;
        private PlayerInputReader _input;
        private RectTransform _root, _controls, _marker, _announceRect, _hintRect;
        private Text _position, _suffix, _lap, _speed, _announce, _hint, _markerText;
        private Image[] _balloons;
        private Image _speedFill, _speedLines, _markerIcon;
        private GameObject _pausePanel;
        private Camera _camera;
        private float _announceUntil, _announceStart, _hintUntil, _balloonPulse, _refreshAt;
        private int _shownBalloons = -1;

        public static string Ordinal(int n) => n + (n == 1 ? "ST" : n == 2 ? "ND" : n == 3 ? "RD" : "TH");

        public void Initialize(RaceManager race, PlayerInputReader input, AudioHub audioHub, TimeFx time)
        {
            _race = race;
            _field = race.Field;
            _input = input;
            _time = time;
            _camera = Camera.main;
            _ui = new UiFactory(race.Catalog.Theme, audioHub);
            _root = _ui.Canvas(transform, "HUD Canvas", 10);
            BuildSpeedLines();
            _controls = _ui.Group(_root, "Controls");
            _controls.gameObject.AddComponent<ControlsView>().Build(_ui, _controls, input, _field.Player);
            BuildStatus();
            BuildProgress();
            BuildRivals();
            BuildCentre();
            BuildPause();
            _field.Player.StateChanged += OnPlayerState;
            race.Combat.Popped += OnPopped;
            race.Combat.VehicleLocked += OnLocked;
            race.Combat.Hijacked += OnHijacked;
        }

        private UiTheme Theme => _ui.Theme;

        private void BuildSpeedLines()
        {
            _speedLines = _ui.Image(_root, "Speed Lines", Theme.SpeedLines, Color.clear, UiFactory.Centre, Vector2.zero, Vector2.zero);
            _speedLines.preserveAspect = false;
            UiFactory.Stretch(_speedLines.rectTransform);
        }

        private void BuildStatus()
        {
            Image card = _ui.Panel(_root, "Position Card", Alpha(Theme.Navy, 0.78f), UiFactory.TopLeft, new Vector2(34, -28), new Vector2(330, 150));
            _position = _ui.Text(card.transform, "1", 118, Theme.Yellow, TextAnchor.MiddleLeft, UiFactory.Left, new Vector2(30, 2), new Vector2(80, 140), 4f);
            _suffix = _ui.Text(card.transform, "ST", 44, Color.white, TextAnchor.MiddleLeft, UiFactory.Left, new Vector2(100, 22), new Vector2(80, 60));
            _lap = _ui.Text(card.transform, "LAP 1/3", 42, Theme.Cyan, TextAnchor.MiddleRight, UiFactory.Right, new Vector2(-28, -24), new Vector2(180, 60));

            int capacity = _race.Catalog.Combat.Match.MaxBalloons;
            _balloons = new Image[capacity];
            Image strip = _ui.Panel(_root, "Balloon Strip", Alpha(Theme.Navy, 0.62f), UiFactory.TopLeft, new Vector2(34, -190), new Vector2(40 + capacity * 58, 92));
            for (int i = 0; i < capacity; i++)
                _balloons[i] = _ui.Image(strip.transform, "Balloon " + i, Theme.IconBalloon, Color.white, UiFactory.Left, new Vector2(20 + i * 58, 0), new Vector2(56, 68));

            Image dial = _ui.Panel(_root, "Speed", Alpha(Theme.Navy, 0.78f), UiFactory.Bottom, new Vector2(0, 26), new Vector2(330, 112));
            _speed = _ui.Text(dial.transform, "0", 76, Color.white, TextAnchor.MiddleRight, UiFactory.Left, new Vector2(22, 10), new Vector2(170, 90), 3.5f);
            _ui.Text(dial.transform, "KM/H", 32, Theme.Cyan, TextAnchor.MiddleLeft, UiFactory.Left, new Vector2(206, 0), new Vector2(110, 60), 2f);
            Image back = _ui.Image(dial.transform, "Bar", Theme.Pill, new Color(0, 0, 0, 0.4f), UiFactory.Bottom, new Vector2(0, 13), new Vector2(284, 16));
            _speedFill = _ui.Image(back.transform, "Fill", Theme.Pill, Theme.Green, UiFactory.Left, Vector2.zero, new Vector2(0, 16));
        }

        private void BuildProgress()
        {
            Image bar = _ui.Image(_root, "Race Progress", Theme.Pill, Alpha(Theme.Navy, 0.72f), UiFactory.Top, new Vector2(0, -48), new Vector2(760, 26));
            _ui.Image(bar.transform, "Flag", Theme.IconFlag, Theme.Yellow, UiFactory.Right, new Vector2(48, 14), new Vector2(54, 54));
            for (int i = 0; i < _field.Racers.Count; i++)
            {
                Racer racer = _field.Racers[i];
                float size = racer.IsPlayer ? 54f : 36f;
                Image dot = _ui.Image(bar.transform, racer.DisplayName, Theme.Circle, Color.white, UiFactory.Left, Vector2.zero, Vector2.one * size, UiFactory.Centre);
                _ui.Image(dot.transform, "Colour", Theme.Circle, racer.Color, UiFactory.Centre, Vector2.zero, Vector2.one * (size - 9f));
                _dots.Add((racer, dot.rectTransform));
            }
        }

        private void BuildRivals()
        {
            RectTransform list = _ui.Place(_ui.Group(_root, "Rivals"), UiFactory.TopRight, new Vector2(-34, -150), new Vector2(270, 300));
            foreach (Racer racer in _field.Racers)
            {
                if (racer.IsPlayer) continue;
                Image row = _ui.Panel(list, racer.DisplayName, Alpha(Theme.Navy, 0.62f), UiFactory.TopRight, new Vector2(0, -_rivals.Count * 66f), new Vector2(258, 58));
                _ui.Image(row.transform, "Colour", Theme.Circle, racer.Color, UiFactory.Left, new Vector2(12, 0), new Vector2(36, 36));
                _ui.Text(row.transform, racer.DisplayName.ToUpperInvariant(), 29, Color.white, TextAnchor.MiddleLeft, UiFactory.Left, new Vector2(58, 0), new Vector2(120, 50), 2f);
                Image icon = _ui.Image(row.transform, "State", Theme.IconBalloon, racer.Color, UiFactory.Right, new Vector2(-46, 0), new Vector2(36, 40));
                Text label = _ui.Text(row.transform, "3", 33, Color.white, TextAnchor.MiddleRight, UiFactory.Right, new Vector2(-16, 0), new Vector2(40, 50), 2f);
                _rivals.Add(new RivalRow { Racer = racer, Icon = icon, Label = label, Root = row.rectTransform });
            }
        }

        private void BuildCentre()
        {
            _announce = _ui.Text(_root, "", 150, Theme.Yellow, TextAnchor.MiddleCenter, UiFactory.Centre, new Vector2(0, 170), new Vector2(1500, 220), 7f);
            _announceRect = _announce.rectTransform;
            _hint = _ui.Text(_root, "", 52, Color.white, TextAnchor.MiddleCenter, UiFactory.Centre, new Vector2(0, 50), new Vector2(1400, 90), 3.5f);
            _hintRect = _hint.rectTransform;
            _marker = _ui.Place(_ui.Group(_root.parent, "Target Marker"), UiFactory.BottomLeft, Vector2.zero, new Vector2(120, 120), UiFactory.Bottom);
            _markerIcon = _ui.Image(_marker, "Icon", Theme.IconHammer, Theme.Yellow, UiFactory.Bottom, Vector2.zero, new Vector2(84, 84));
            _markerText = _ui.Text(_marker, "", 34, Color.white, TextAnchor.MiddleCenter, UiFactory.Top, new Vector2(0, 14), new Vector2(200, 44), 2.5f);
            _marker.gameObject.SetActive(false);
        }

        private void BuildPause()
        {
            _ui.Button(_root, "", Theme.Blue, UiFactory.TopRight, new Vector2(-34, -28), new Vector2(104, 104), () => SetPaused(true), 40, Theme.IconPause);
            Image shade = _ui.Image(_root.parent, "Pause", null, new Color(0.03f, 0.05f, 0.2f, 0.72f), UiFactory.Centre, Vector2.zero, Vector2.zero);
            UiFactory.Stretch(shade.rectTransform);
            shade.raycastTarget = true;
            _pausePanel = shade.gameObject;
            Image card = _ui.Panel(shade.transform, "Card", Theme.Navy, UiFactory.Centre, Vector2.zero, new Vector2(700, 640));
            _ui.Text(card.transform, "PAUSED", 92, Theme.Yellow, TextAnchor.MiddleCenter, UiFactory.Top, new Vector2(0, -36), new Vector2(600, 110), 4f);
            _ui.Button(card.transform, "RESUME", Theme.Green, UiFactory.Top, new Vector2(0, -180), new Vector2(480, 118), () => SetPaused(false), 54);
            _ui.Button(card.transform, "RESTART", Theme.Orange, UiFactory.Top, new Vector2(0, -322), new Vector2(480, 118), () => Load(SceneManager.GetActiveScene().name), 54);
            _ui.Button(card.transform, "MAIN MENU", Theme.Red, UiFactory.Top, new Vector2(0, -464), new Vector2(480, 118), () => Load(SceneNames.Menu), 54, null, true);
            _pausePanel.SetActive(false);
        }

        private static Color Alpha(Color c, float a) => new Color(c.r, c.g, c.b, a);

        private void SetPaused(bool paused)
        {
            if (_race.Phase == RacePhase.Finished && paused) return;
            _time.SetPaused(paused);
            _pausePanel.SetActive(paused);
        }

        private void Load(string scene)
        {
            _time.SetPaused(false);
            SceneManager.LoadScene(scene);
        }

        private void OnApplicationPause(bool background)
        {
            if (background && _race != null && _race.Phase == RacePhase.Racing) SetPaused(true);
        }

        public void Announce(string message, float seconds, Color color)
        {
            _announce.text = message;
            _announce.color = color;
            _announceStart = Time.unscaledTime;
            _announceUntil = _announceStart + seconds;
        }

        public void Hint(string message, float seconds)
        {
            _hint.text = message;
            _hintUntil = Time.unscaledTime + seconds;
        }

        public void HideControls() => _controls.gameObject.SetActive(false);

        public void ShowResults(List<Racer> order, int place, RaceReward reward, float time)
        {
            _root.gameObject.SetActive(false);
            _marker.gameObject.SetActive(false);
            gameObject.AddComponent<ResultsScreen>().Build(_ui, transform, order, place, reward, _field.Player, time, () => Load(SceneManager.GetActiveScene().name), () => Load(SceneNames.Menu));
        }

        private void OnPlayerState(RacerState from, RacerState to)
        {
            if (_race.Phase != RacePhase.Racing) return;
            if (to == RacerState.Ejecting) Announce("EJECTED!", 1.3f, Theme.Red);
            else if (to == RacerState.OnFoot) Hint("SMASH A CAR'S BALLOONS TO HIJACK IT!", 3.5f);
        }

        private void OnHijacked(Racer racer, Vehicle vehicle)
        {
            if (!racer.IsPlayer || _race.Phase != RacePhase.Racing) return;
            Announce("HIJACKED!", 1.3f, Theme.Cyan);
            _hintUntil = 0f;
        }

        private void OnPopped(Racer attacker, Vehicle vehicle, Racer victim)
        {
            if (attacker.IsPlayer && vehicle.Balloons.Count > 0) Hint($"POP!  {vehicle.Balloons.Count} LEFT", 1f);
        }

        private void OnLocked(Racer racer)
        {
            if (racer.IsPlayer) Hint("STILL SMOKING - WAIT OR FIND ANOTHER CAR!", 1.4f);
        }

        private void Update()
        {
            if (_race == null || _field == null) return;
            if (_input.ConsumePause()) SetPaused(!_time.Paused);
            if (!_root.gameObject.activeInHierarchy) return;
            UpdateAnnouncements();
            UpdateMotion();
            if (Time.unscaledTime < _refreshAt) return;
            _refreshAt = Time.unscaledTime + 0.1f;
            RefreshTexts();
        }

        private void UpdateAnnouncements()
        {
            float now = Time.unscaledTime, age = now - _announceStart, left = _announceUntil - now;
            _announceRect.localScale = Vector3.one * (left <= 0f ? 0f : (1f + 0.9f * Mathf.Exp(-age * 13f)) * Mathf.Clamp01(left * 7f));
            float hintLeft = _hintUntil - now;
            _hintRect.localScale = Vector3.one * (hintLeft <= 0f ? 0f : Mathf.Clamp01(hintLeft * 7f) * (1f + 0.03f * Mathf.Sin(now * 9f)));
        }

        private void UpdateMotion()
        {
            Racer player = _field.Player;
            VehicleController car = player.Vehicle != null ? player.Vehicle.Controller : null;
            float ratio = car != null ? car.SpeedRatio : 0f;
            _speedFill.rectTransform.sizeDelta = new Vector2(Mathf.Max(16f, 284f * ratio), 16f);
            _speedFill.color = car != null && car.IsNitro ? Theme.Cyan : Color.Lerp(Theme.Green, Theme.Orange, ratio);
            float lines = car != null && car.IsNitro ? 0.5f : car != null && car.Surface > 1.08f && ratio > 0.8f ? 0.2f : 0f;
            Color c = _speedLines.color;
            _speedLines.color = new Color(1f, 1f, 1f, Mathf.MoveTowards(c.a, lines, Time.deltaTime * 2f));

            foreach ((Racer racer, RectTransform dot) in _dots)
                dot.anchoredPosition = new Vector2(Mathf.Lerp(dot.anchoredPosition.x, 760f * racer.Progress.Normalized, VectorExtensions.Damp(6f, Time.deltaTime)), 0f);

            int count = player.Vehicle != null ? player.Vehicle.Balloons.Count : 0;
            if (count != _shownBalloons)
            {
                _balloonPulse = 1f;
                _shownBalloons = count;
                for (int i = 0; i < _balloons.Length; i++)
                    _balloons[i].color = i < count ? ProceduralArt.Palette.BalloonColors[i % 6].ToColor() : new Color(1f, 1f, 1f, 0.16f);
            }
            _balloonPulse = Mathf.MoveTowards(_balloonPulse, 0f, Time.deltaTime * 3f);
            float danger = count == 1 ? 0.1f * Mathf.Abs(Mathf.Sin(Time.time * 6f)) : 0f;
            for (int i = 0; i < _balloons.Length; i++) _balloons[i].transform.localScale = Vector3.one * (1f + _balloonPulse * 0.25f + (i < count ? danger : 0f));
            UpdateMarker(player);
        }

        private void UpdateMarker(Racer player)
        {
            Vehicle best = null;
            if (player.State == RacerState.OnFoot && _race.Phase == RacePhase.Racing)
            {
                float bestScore = float.MaxValue;
                foreach (Vehicle vehicle in _field.Vehicles)
                {
                    float score = Vector3.Distance(vehicle.transform.position, player.Position) + vehicle.Balloons.Count * 3f;
                    if (vehicle.Health.IsAbandoned && !vehicle.Health.IsClaimable) score += 12f;
                    if (score < bestScore) { bestScore = score; best = vehicle; }
                }
            }
            Vector3 screen = best != null ? _camera.WorldToScreenPoint(best.transform.position + Vector3.up * 3.4f) : Vector3.zero;
            bool visible = best != null && screen.z > 0f;
            if (_marker.gameObject.activeSelf != visible) _marker.gameObject.SetActive(visible);
            if (!visible) return;
            float scale = _marker.lossyScale.x > 0f ? _marker.lossyScale.x : 1f;
            _marker.position = new Vector3(Mathf.Clamp(screen.x, 70f * scale, Screen.width - 70f * scale), Mathf.Clamp(screen.y, 90f * scale, Screen.height - 150f * scale) + Mathf.Sin(Time.time * 7f) * 9f * scale, 0f);
            bool free = best.Health.IsClaimable;
            _markerIcon.color = free ? Theme.Green : best.Health.IsAbandoned ? Theme.Red : Theme.Yellow;
            _markerText.text = free ? "FREE CAR" : $"{Vector3.Distance(best.transform.position, player.Position):0} M";
        }

        private void RefreshTexts()
        {
            Racer player = _field.Player;
            int place = _field.PositionOf(player);
            string ordinal = Ordinal(place);
            _position.text = place.ToString();
            _suffix.text = ordinal.Substring(ordinal.Length - 2);
            _lap.text = $"LAP {player.Progress.Lap}/{_race.Catalog.Race.Laps}";
            float speed = player.Vehicle != null ? Mathf.Abs(player.Vehicle.Controller.Speed) : player.Motor.Velocity.Flat().magnitude;
            _speed.text = Mathf.RoundToInt(speed * 7.2f).ToString();
            foreach (RivalRow row in _rivals)
            {
                bool driving = row.Racer.Vehicle != null;
                row.Icon.sprite = driving ? Theme.IconBalloon : Theme.IconFoot;
                row.Label.text = driving ? row.Racer.Vehicle.Balloons.Count.ToString() : "";
                row.Root.anchoredPosition = new Vector2(0f, Mathf.Lerp(row.Root.anchoredPosition.y, -RivalOrder(row.Racer) * 66f, 0.5f));
            }
        }

        private int RivalOrder(Racer racer)
        {
            int order = 0;
            foreach (RaceProgress entry in _field.Ranking)
            {
                if (entry.RacerId == racer.Id) return order;
                if (entry.RacerId != _field.Player.Id) order++;
            }
            return order;
        }
    }
}
