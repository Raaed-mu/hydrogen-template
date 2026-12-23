using System.Collections;
using System.Collections.Generic;
using BalloonBlitz.Core;
using BalloonBlitz.ProceduralArt;
using UnityEngine;

namespace BalloonBlitz
{
    public enum RacePhase { Setup, Countdown, Racing, Finished }

    /// <summary>Composition root and lifecycle for one match.</summary>
    [DefaultExecutionOrder(-50)]
    public sealed class RaceManager : MonoBehaviour
    {
        [SerializeField] private GameCatalog catalog;
        [SerializeField] private RaceCamera raceCamera;
        [SerializeField] private bool playerIsAi;

        private CombatDirector _combat;
        private GameModeDefinition _mode;
        private AudioHub _audio;
        private VfxHub _vfx;
        private TimeFx _time;
        private PlayerInputReader _input;
        private HudController _hud;
        private float _startedAt;

        public RacePhase Phase { get; private set; } = RacePhase.Setup;
        public RaceField Field { get; private set; }
        public CombatDirector Combat => _combat;
        public GameCatalog Catalog => catalog;
        public float RaceTime => Phase == RacePhase.Racing || Phase == RacePhase.Finished ? Time.time - _startedAt : 0f;

        public void Configure(GameCatalog gameCatalog, RaceCamera cameraRig) { catalog = gameCatalog; raceCamera = cameraRig; }

        public void UseAutopilotNow() => AttachAutopilot(Field.Player);

        private void Start()
        {
            GameLayers.ConfigureCollisions();
            PlayerProfile profile = PlayerProfile.Current;
            _mode = catalog.Modes[0];
            _time = gameObject.AddComponent<TimeFx>();
            _audio = Service<AudioHub>("Audio");
            _audio.Initialize(catalog.Audio, catalog.Audio.RaceMusic);
            _vfx = Service<VfxHub>("Vfx");
            _vfx.Initialize(catalog.ParticleMaterial, catalog.ConfettiMaterial);
            gameObject.AddComponent<QualityGovernor>().Initialize(raceCamera.GetComponent<Camera>(), profile.LowPower);
            TrackRuntime track = Service<TrackRuntime>("Track Runtime");
            track.Initialize(catalog.Race, catalog.BalloonPrefab, catalog.PickupRing);

            Field = new RaceField(catalog, track);
            SpawnField(profile);
            _combat = new CombatDirector(Field, catalog.Combat, _vfx, _audio, raceCamera, _time);
            Field.LapCompleted += OnLap;
            Field.Finished += OnRacerFinished;
            track.NitroTaken += OnNitro;
            track.BalloonTaken += OnBalloonTaken;
            raceCamera.Follow(Field.Player);

            _hud = Service<HudController>("HUD");
            _hud.Initialize(this, _input, _audio, _time);
            StartCoroutine(Countdown());
        }

        private T Service<T>(string label) where T : Component
        {
            var child = new GameObject(label);
            child.transform.SetParent(transform, false);
            return child.AddComponent<T>();
        }

        private void SpawnField(PlayerProfile profile)
        {
            RaceSettings race = catalog.Race;
            int laps = _mode.LapsFor(race), playerSlot = race.Opponents;
            Color playerPaint = catalog.Cosmetics.ColorOf(profile.PaintId, Palette.RacerColors[0].ToColor());
            var rivals = new List<uint>();
            foreach (uint rgb in Palette.RacerColors)
                if (ColorDistance(rgb.ToColor(), playerPaint) > 0.25f) rivals.Add(rgb);

            for (int slot = 0; slot <= race.Opponents; slot++)
            {
                if (slot == playerSlot)
                {
                    Racer player = Field.Spawn(catalog.Vehicles[Mathf.Clamp(profile.VehicleIndex, 0, catalog.Vehicles.Length - 1)], "YOU", playerPaint,
                        catalog.Cosmetics.ColorOf(profile.SuitId, Palette.RacerColors[1].ToColor()), true, laps, _vfx);
                    _input = gameObject.AddComponent<PlayerInputReader>();
                    _input.AutoGas = profile.AutoGas;
                    _input.Sensitivity = profile.SteerSensitivity;
                    if (playerIsAi) AttachAutopilot(player);
                    else
                    {
                        var brain = player.gameObject.AddComponent<PlayerBrain>();
                        brain.Bind(_input, raceCamera.transform);
                        player.SetBrain(brain, Field);
                    }
                    continue;
                }
                AiPersonality personality = race.Opposition[slot % race.Opposition.Length];
                uint color = rivals[slot % rivals.Count];
                Racer rival = Field.Spawn(catalog.Vehicles[slot % catalog.Vehicles.Length], personality.Name, color.ToColor(),
                    rivals[(slot + 2) % rivals.Count].ToColor(), false, laps, _vfx);
                AttachAi(rival, personality);
            }
        }

        private static float ColorDistance(Color a, Color b) => Mathf.Abs(a.r - b.r) + Mathf.Abs(a.g - b.g) + Mathf.Abs(a.b - b.b);

        private void AttachAi(Racer racer, AiPersonality personality)
        {
            var ai = racer.gameObject.AddComponent<VehicleAI>();
            ai.Configure(personality);
            racer.SetBrain(ai, Field);
        }

        private void AttachAutopilot(Racer racer) => AttachAi(racer, AiPersonality.Defaults[1]);

        private IEnumerator Countdown()
        {
            Phase = RacePhase.Countdown;
            yield return new WaitForSeconds(0.9f);
            for (int i = catalog.Race.CountdownSeconds; i > 0; i--)
            {
                _hud.Announce(i.ToString(), 0.85f, catalog.Theme.Yellow);
                _audio.Play(Sfx.CountBeep);
                yield return new WaitForSeconds(0.9f);
            }
            _hud.Announce("GO!", 1f, catalog.Theme.Green);
            _audio.Play(Sfx.CountGo);
            _vfx.Celebrate(Field.Track.Layout.Path.Sample(1f).Position.ToWorld(3f), 10);
            _startedAt = Time.time;
            Field.IsLive = true;
            Phase = RacePhase.Racing;
        }

        private void FixedUpdate()
        {
            if (Field == null) return;
            Field.Tick(Time.time, Time.fixedDeltaTime);
            if (Phase == RacePhase.Racing && _mode.IsOver(Field, catalog.Race, Time.time)) StartCoroutine(Finish());
        }

        private void OnLap(Racer racer)
        {
            if (!racer.IsPlayer) return;
            bool last = racer.Progress.Lap == _mode.LapsFor(catalog.Race);
            _hud.Announce(last ? "FINAL LAP!" : $"LAP {racer.Progress.Lap}", 1.4f, last ? catalog.Theme.Pink : catalog.Theme.Cyan);
            _audio.Play(Sfx.Lap);
            if (last) _audio.SetMusicPitch(1.1f);
        }

        private void OnNitro(Vehicle vehicle)
        {
            _audio.PlayAt(Sfx.Nitro, vehicle.transform.position, 0.8f);
            if (vehicle.Driver.Occupant != null && vehicle.Driver.Occupant.IsPlayer) raceCamera.Shake(0.25f);
        }

        private void OnBalloonTaken(Vehicle vehicle, Vector3 position) => _audio.PlayAt(Sfx.BalloonGet, position, 0.9f, 0.04f);

        private void OnRacerFinished(Racer racer)
        {
            if (racer.Vehicle != null) Field.Rules.Cars[racer.Vehicle.Id].Gate.GrantImmunity(float.MaxValue);
            _vfx.Celebrate(racer.Position);
            racer.Rig.Celebrate(4f);
        }

        private IEnumerator Finish()
        {
            Phase = RacePhase.Finished;
            List<Racer> order = _mode.Rank(Field);
            Racer player = Field.Player;
            int place = order.IndexOf(player) + 1;
            RaceReward reward = RaceReward.Calculate(catalog.Race, place, player.Stats);
            PlayerProfile.Current.RecordRace(place, player.Stats, reward.Total);

            _audio.SetMusicPitch(1f);
            _audio.Play(place == 1 ? Sfx.Victory : place <= 3 ? Sfx.Hijack : Sfx.Defeat);
            _hud.Announce(place == 1 ? "VICTORY!" : place <= 3 ? $"{HudController.Ordinal(place)} PLACE!" : "FINISH!", 2.6f, place == 1 ? catalog.Theme.Yellow : catalog.Theme.Cyan);
            _hud.HideControls();
            raceCamera.Celebrate();
            player.Rig.Celebrate(catalog.Race.ResultsDelay + 3f);
            _input.Touch.ReleaseAll();
            if (!playerIsAi) AttachAutopilot(player);
            for (float t = 0f; t < catalog.Race.ResultsDelay; t += 0.8f)
            {
                if (place <= 3) _vfx.Celebrate(player.Position, 8);
                yield return new WaitForSeconds(0.8f);
            }
            _hud.ShowResults(order, place, reward, RaceTime);
        }

        private void OnDestroy() => _combat?.Dispose();
    }
}
