using System;
using BalloonBlitz.Core;
using BalloonBlitz.ProceduralArt;
using UnityEngine;
using UnityEngine.Events;

namespace BalloonBlitz
{
    /// <summary>Owns a vehicle's BalloonStock and keeps one visible balloon per live slot.</summary>
    public sealed class BalloonSystem : MonoBehaviour
    {
        [SerializeField] private Transform rack;
        [SerializeField] private UnityEvent onDepleted = new UnityEvent();

        private BalloonView[] _views;

        public BalloonStock Stock { get; private set; }
        public int Count => Stock?.Count ?? 0;
        public UnityEvent OnDepleted => onDepleted;
        public event Action<int> CountChanged;
        public event Action<Vector3, Color> Burst;

        public void Configure(Transform balloonRack) => rack = balloonRack;

        public void Initialize(MatchSettings settings, BalloonView prefab)
        {
            Stock = new BalloonStock(settings.MaxBalloons, settings.StartingBalloons);
            _views = new BalloonView[settings.MaxBalloons];
            for (int i = 0; i < _views.Length; i++)
            {
                float side = i % 3 - 1, row = i / 3;
                BalloonView view = Instantiate(prefab, rack);
                view.transform.localPosition = new Vector3(side * 0.16f, 0f, -row * 0.08f);
                view.Initialize(Palette.BalloonColors[i % Palette.BalloonColors.Length].ToColor(),
                    new Vector3(side * 0.36f, 1f, row > 0 ? -0.62f : side == 0f ? 0.16f : -0.14f), 1.05f + 0.13f * ((i * 2) % 3), i);
                _views[i] = view;
                if (Stock.IsAlive(i)) view.Show(); else view.Hide();
            }
            Stock.Popped += OnPopped;
            Stock.Added += OnAdded;
            Stock.Depleted += onDepleted.Invoke;
        }

        private void OnPopped(int slot)
        {
            BalloonView view = _views[slot];
            Vector3 position = view.Centre;
            view.Hide();
            Burst?.Invoke(position, view.Color);
            CountChanged?.Invoke(Stock.Count);
        }

        private void OnAdded(int slot)
        {
            _views[slot].Show();
            CountChanged?.Invoke(Stock.Count);
        }
    }
}
