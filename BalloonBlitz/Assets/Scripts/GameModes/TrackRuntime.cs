using System;
using System.Collections.Generic;
using BalloonBlitz.Core;
using BalloonBlitz.ProceduralArt;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Live track elements: nitro pads and respawning balloon pickups, tested by distance instead of triggers.</summary>
    public sealed class TrackRuntime : MonoBehaviour
    {
        private sealed class Pickup
        {
            public Vector3 Position;
            public float Radius, ReadyAt;
            public BalloonView View;
        }

        private readonly List<Pickup> _pickups = new List<Pickup>();
        private readonly List<Vector3> _pads = new List<Vector3>();
        private RaceSettings _settings;

        public TrackLayout Layout { get; } = TrackLayout.CoconutCove();
        public event Action<Vehicle> NitroTaken;
        public event Action<Vehicle, Vector3> BalloonTaken;

        public void Initialize(RaceSettings settings, BalloonView balloonPrefab, GameObject ringPrefab)
        {
            _settings = settings;
            foreach (TrackSpot pad in Layout.NitroPads) _pads.Add(Layout.WorldOf(pad).ToWorld());
            for (int i = 0; i < Layout.Pickups.Count; i++)
            {
                TrackSpot spot = Layout.Pickups[i];
                Vector3 position = Layout.WorldOf(spot).ToWorld();
                if (ringPrefab != null) Instantiate(ringPrefab, position, Quaternion.LookRotation(Layout.Path.Sample(spot.Distance).Tangent.ToWorld()), transform);
                var anchor = new GameObject("Pickup " + i).transform;
                anchor.SetParent(transform, false);
                anchor.position = position + Vector3.up * 0.1f;
                BalloonView view = Instantiate(balloonPrefab, anchor);
                view.Initialize(Palette.BalloonColors[i % Palette.BalloonColors.Length].ToColor(), Vector3.up, 0.85f, i);
                view.Show();
                _pickups.Add(new Pickup { Position = position, Radius = spot.Radius + 1.1f, View = view });
            }
        }

        public void Tick(IReadOnlyList<Vehicle> vehicles, MatchRules rules, float now)
        {
            foreach (Pickup pickup in _pickups)
                if (!pickup.View.IsVisible && now >= pickup.ReadyAt) pickup.View.Show();

            for (int v = 0; v < vehicles.Count; v++)
            {
                Vehicle vehicle = vehicles[v];
                if (!vehicle.Controller.Powered) continue;
                Vector3 position = vehicle.transform.position;
                for (int i = 0; i < _pads.Count; i++)
                {
                    if ((_pads[i] - position).Flat().sqrMagnitude > 3.2f * 3.2f) continue;
                    if (!vehicle.Controller.IsNitro) NitroTaken?.Invoke(vehicle);
                    vehicle.Controller.ActivateNitro(_settings.NitroDuration);
                }
                foreach (Pickup pickup in _pickups)
                {
                    if (!pickup.View.IsVisible || (pickup.Position - position).Flat().sqrMagnitude > pickup.Radius * pickup.Radius) continue;
                    if (!rules.TryCollectBalloon(vehicle.Id)) continue;
                    pickup.ReadyAt = now + _settings.PickupRespawn;
                    pickup.View.Hide();
                    BalloonTaken?.Invoke(vehicle, pickup.Position);
                }
            }
        }
    }
}
