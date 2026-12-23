using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace BalloonBlitz
{
    /// <summary>Home, vehicle selection, cosmetics, profile and settings.</summary>
    public sealed class MainMenuController : MonoBehaviour
    {
        [SerializeField] private GameCatalog catalog;
        [SerializeField] private MenuShowroom showroom;

        private readonly Dictionary<string, GameObject> _pages = new Dictionary<string, GameObject>();
        private UiFactory _ui;
        private AudioHub _audio;
        private RectTransform _root;
        private Text _coins, _vehicleName, _vehicleTagline, _notice;
        private Image[] _bars;
        private RectTransform _title;
        private Action _refreshCosmetics;
        private float _noticeUntil;

        public void Configure(GameCatalog gameCatalog, MenuShowroom room) { catalog = gameCatalog; showroom = room; }

        private void Start()
        {
            _audio = new GameObject("Audio").AddComponent<AudioHub>();
            _audio.Initialize(catalog.Audio, catalog.Audio.MenuMusic);
            gameObject.AddComponent<QualityGovernor>().Initialize(Camera.main, PlayerProfile.Current.LowPower);
            showroom.Initialize(catalog);
            _ui = new UiFactory(catalog.Theme, _audio);
            _root = _ui.Canvas(transform, "Menu Canvas", 10);
            BuildHeader();
            BuildHome();
            BuildVehicles();
            BuildCosmetics();
            BuildProfile();
            BuildSettings();
            Open("Home");
        }

        private UiTheme Theme => _ui.Theme;
        private static PlayerProfile Profile => PlayerProfile.Current;

        private void BuildHeader()
        {
            Image purse = _ui.Panel(_root, "Coins", Tint(Theme.Navy, 0.8f), UiFactory.TopRight, new Vector2(-36, -30), new Vector2(290, 92));
            _ui.Image(purse.transform, "Coin", Theme.IconCoin, Theme.Yellow, UiFactory.Left, new Vector2(18, 0), new Vector2(66, 66));
            _coins = _ui.Text(purse.transform, "", 50, Color.white, TextAnchor.MiddleRight, UiFactory.Right, new Vector2(-28, 3), new Vector2(190, 70));
            _notice = _ui.Text(_root, "", 50, Theme.Yellow, TextAnchor.MiddleCenter, UiFactory.Bottom, new Vector2(0, 30), new Vector2(1200, 70));
            RefreshCoins();
        }

        private static Color Tint(Color c, float a) => new Color(c.r, c.g, c.b, a);
        private void RefreshCoins() => _coins.text = Profile.Coins.ToString("N0");

        private RectTransform Page(string id)
        {
            RectTransform page = _ui.Group(_root, id);
            _pages[id] = page.gameObject;
            return page;
        }

        private RectTransform CardPage(string id, string title, float width, float height)
        {
            RectTransform page = Page(id);
            Image card = _ui.Panel(page, "Card", Tint(Theme.Navy, 0.92f), UiFactory.Left, new Vector2(56, -40), new Vector2(width, height));
            _ui.Text(card.transform, title, 70, Theme.Yellow, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(44, -26), new Vector2(width - 80, 84), 4f);
            _ui.Button(page, "BACK", Theme.Red, UiFactory.TopLeft, new Vector2(56, -30), new Vector2(230, 100), () => Open("Home"), 46, Theme.IconLeft, true);
            return card.rectTransform;
        }

        private void Open(string id)
        {
            foreach (KeyValuePair<string, GameObject> page in _pages) page.Value.SetActive(page.Key == id);
        }

        private void BuildHome()
        {
            RectTransform page = Page("Home");
            _title = _ui.Group(page, "Title");
            _ui.Place(_title, UiFactory.TopLeft, new Vector2(70, -50), new Vector2(900, 330));
            _ui.Text(_title, "BALLOON", 168, Theme.Yellow, TextAnchor.UpperLeft, UiFactory.TopLeft, Vector2.zero, new Vector2(900, 180), 8f);
            _ui.Text(_title, "BLITZ!", 196, Theme.Pink, TextAnchor.UpperLeft, UiFactory.TopLeft, new Vector2(58, -146), new Vector2(900, 200), 8f);
            _ui.Button(page, "PLAY", Theme.Green, UiFactory.Left, new Vector2(80, -95), new Vector2(560, 170), Play, 96);
            _ui.Button(page, "VEHICLES", Theme.Blue, UiFactory.Left, new Vector2(80, -255), new Vector2(272, 116), () => Open("Vehicles"), 42);
            _ui.Button(page, "COSMETICS", Theme.Pink, UiFactory.Left, new Vector2(368, -255), new Vector2(272, 116), () => Open("Cosmetics"), 40);
            _ui.Button(page, "PROFILE", Theme.Orange, UiFactory.Left, new Vector2(80, -385), new Vector2(272, 116), () => Open("Profile"), 42);
            _ui.Button(page, "SETTINGS", Tint(new Color(0.45f, 0.5f, 0.75f), 1f), UiFactory.Left, new Vector2(368, -385), new Vector2(272, 116), () => Open("Settings"), 42);
            _ui.Text(page, catalog.Modes[0].Title.ToUpperInvariant() + "  -  COCONUT COVE", 38, Color.white, TextAnchor.LowerRight, UiFactory.BottomRight, new Vector2(-44, 36), new Vector2(900, 50));
        }

        private void Play() => SceneManager.LoadScene(SceneNames.Race);

        private void BuildVehicles()
        {
            RectTransform card = CardPage("Vehicles", "PICK YOUR RIDE", 690, 640);
            _vehicleName = _ui.Text(card, "", 62, Color.white, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(44, -126), new Vector2(600, 74), 3.5f);
            _vehicleTagline = _ui.Text(card, "", 31, Theme.Cyan, TextAnchor.UpperLeft, UiFactory.TopLeft, new Vector2(44, -204), new Vector2(600, 80), 2f);
            _vehicleTagline.horizontalOverflow = HorizontalWrapMode.Wrap;
            string[] labels = { "SPEED", "HANDLING", "WEIGHT" };
            Color[] colors = { Theme.Red, Theme.Green, Theme.Orange };
            _bars = new Image[3];
            for (int i = 0; i < 3; i++)
            {
                float y = -300 - i * 68;
                _ui.Text(card, labels[i], 34, Color.white, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(44, y), new Vector2(200, 44), 2f);
                Image back = _ui.Image(card, "Bar", Theme.Pill, new Color(0, 0, 0, 0.4f), UiFactory.TopLeft, new Vector2(240, y - 5), new Vector2(400, 34));
                _bars[i] = _ui.Image(back.transform, "Fill", Theme.Pill, colors[i], UiFactory.Left, Vector2.zero, new Vector2(100, 34));
            }
            _ui.Button(card, "", Theme.Blue, UiFactory.BottomLeft, new Vector2(44, 34), new Vector2(160, 110), () => Cycle(-1), 40, Theme.IconLeft);
            _ui.Button(card, "", Theme.Blue, UiFactory.BottomLeft, new Vector2(220, 34), new Vector2(160, 110), () => Cycle(1), 40, Theme.IconRight);
            _ui.Button(card, "RACE!", Theme.Green, UiFactory.BottomLeft, new Vector2(400, 34), new Vector2(246, 110), Play, 52);
            Cycle(0);
        }

        private void Cycle(int step)
        {
            int count = catalog.Vehicles.Length;
            Profile.VehicleIndex = ((Profile.VehicleIndex + step) % count + count) % count;
            VehicleStats stats = catalog.Vehicles[Profile.VehicleIndex].Stats;
            _vehicleName.text = stats.DisplayName.ToUpperInvariant();
            _vehicleTagline.text = stats.Tagline;
            float[] ratings = { stats.SpeedRating, stats.HandlingRating, stats.WeightRating };
            for (int i = 0; i < 3; i++) _bars[i].rectTransform.sizeDelta = new Vector2(400f * ratings[i], 34f);
            if (step == 0) return;
            Profile.Save();
            showroom.Refresh();
        }

        private void BuildCosmetics()
        {
            RectTransform card = CardPage("Cosmetics", "COSMETICS", 860, 740);
            var refreshers = new List<Action>();
            foreach (CosmeticSlot slot in Enum.GetValues(typeof(CosmeticSlot)))
            {
                float top = -122 - (int)slot * 300;
                _ui.Text(card, slot == CosmeticSlot.VehiclePaint ? "CAR PAINT & HELMET" : "RACING SUIT", 38, Theme.Cyan, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(46, top), new Vector2(500, 50));
                int column = 0;
                foreach (CosmeticItem item in catalog.Cosmetics.Items)
                {
                    if (item.Slot != slot) continue;
                    CosmeticItem captured = item;
                    var position = new Vector2(44 + column++ * 128, top - 60);
                    Button button = _ui.Button(card, "", item.Color, UiFactory.TopLeft, position, new Vector2(118, 128), () => Pick(captured));
                    Text tag = _ui.Text(button.transform, "", 29, Color.white, TextAnchor.MiddleCenter, UiFactory.Bottom, new Vector2(0, -52), new Vector2(130, 44), 2.5f);
                    refreshers.Add(() =>
                    {
                        tag.text = Profile.IsEquipped(captured) ? "ON" : Profile.Owns(captured) ? "OWNED" : captured.Price.ToString();
                        tag.color = Profile.IsEquipped(captured) ? Theme.Green : Profile.Owns(captured) ? Color.white : Theme.Yellow;
                    });
                }
            }
            _refreshCosmetics = () => { foreach (Action refresh in refreshers) refresh(); };
            _refreshCosmetics();
        }

        private void Pick(CosmeticItem item)
        {
            bool owned = Profile.Owns(item);
            if (!Profile.TryBuy(item)) { Notify($"NEED {item.Price - Profile.Coins} MORE COINS - WIN RACES!"); return; }
            if (!owned) { _audio.Play(Sfx.Coin); Notify(item.DisplayName.ToUpperInvariant() + " UNLOCKED!"); }
            Profile.Equip(item);
            RefreshCoins();
            _refreshCosmetics();
            showroom.Refresh();
        }

        private void Notify(string message)
        {
            _notice.text = message;
            _noticeUntil = Time.unscaledTime + 2.2f;
        }

        private void BuildProfile()
        {
            RectTransform card = CardPage("Profile", "RACER PROFILE", 700, 680);
            PlayerProfile p = Profile;
            (string, string)[] rows =
            {
                ("Races", p.Races.ToString()), ("Wins", p.Wins.ToString()), ("Podiums", p.Podiums.ToString()), ("Win rate", p.Races > 0 ? $"{100f * p.Wins / p.Races:0}%" : "-"),
                ("Balloons popped", p.Pops.ToString()), ("Cars hijacked", p.Hijacks.ToString()), ("Times ejected", p.Ejections.ToString())
            };
            for (int i = 0; i < rows.Length; i++)
            {
                Image row = _ui.Panel(card, rows[i].Item1, new Color(1, 1, 1, 0.09f), UiFactory.Top, new Vector2(0, -124 - i * 76), new Vector2(620, 68));
                _ui.Text(row.transform, rows[i].Item1, 37, Color.white, TextAnchor.MiddleLeft, UiFactory.Left, new Vector2(26, 0), new Vector2(360, 60), 2f);
                _ui.Text(row.transform, rows[i].Item2, 43, Theme.Yellow, TextAnchor.MiddleRight, UiFactory.Right, new Vector2(-26, 0), new Vector2(200, 60), 2.5f);
            }
        }

        private void BuildSettings()
        {
            RectTransform card = CardPage("Settings", "SETTINGS", 820, 700);
            SliderRow(card, 0, "Music", 0f, 1f, Profile.MusicVolume, Theme.Pink, v => { Profile.MusicVolume = v; _audio.ApplyVolumes(); });
            SliderRow(card, 1, "Effects", 0f, 1f, Profile.SfxVolume, Theme.Cyan, v => { Profile.SfxVolume = v; _audio.ApplyVolumes(); });
            SliderRow(card, 2, "Steering", 0.6f, 1.4f, Profile.SteerSensitivity, Theme.Green, v => Profile.SteerSensitivity = v);
            ToggleRow(card, 3, "Auto accelerate", () => Profile.AutoGas, v => Profile.AutoGas = v);
            ToggleRow(card, 4, "Battery saver (30 FPS)", () => Profile.LowPower, v => Profile.LowPower = v);
        }

        private void SliderRow(RectTransform card, int index, string label, float min, float max, float value, Color color, Action<float> changed)
        {
            float y = -140 - index * 104;
            _ui.Text(card, label, 42, Color.white, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(46, y), new Vector2(260, 60), 2.5f);
            _ui.Slider(card, UiFactory.TopRight, new Vector2(-50, y - 8), new Vector2(430, 42), min, max, value, color, v => { changed(v); Profile.Save(); });
        }

        private void ToggleRow(RectTransform card, int index, string label, Func<bool> get, Action<bool> set)
        {
            float y = -140 - index * 104;
            _ui.Text(card, label, 42, Color.white, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(46, y), new Vector2(480, 60), 2.5f);
            Button button = null;
            Text caption = null;
            void Show()
            {
                caption.text = get() ? "ON" : "OFF";
                button.image.color = get() ? Theme.Green : new Color(0.5f, 0.53f, 0.7f);
            }
            button = _ui.Button(card, "OFF", Theme.Green, UiFactory.TopRight, new Vector2(-50, y + 14), new Vector2(190, 92), () => { set(!get()); Profile.Save(); Show(); }, 44);
            caption = button.GetComponentInChildren<Text>();
            Show();
        }

        private void Update()
        {
            if (_title == null) return;
            _title.localRotation = Quaternion.Euler(0f, 0f, 3f + Mathf.Sin(Time.time * 1.7f) * 0.8f);
            _title.localScale = Vector3.one * (1f + Mathf.Sin(Time.time * 2.6f) * 0.012f);
            _notice.enabled = Time.unscaledTime < _noticeUntil;
        }
    }
}
