using BalloonBlitz.Core;
using BalloonBlitz.ProceduralArt;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Turntable preview of the selected car and driver behind the main menu.</summary>
    public sealed class MenuShowroom : MonoBehaviour
    {
        private GameCatalog _catalog;
        private GameObject _display;
        private float _pop = 1f;

        public void Initialize(GameCatalog catalog)
        {
            _catalog = catalog;
            Refresh();
        }

        public void Refresh()
        {
            if (_display != null) Destroy(_display);
            PlayerProfile profile = PlayerProfile.Current;
            VehicleEntry entry = _catalog.Vehicles[Mathf.Clamp(profile.VehicleIndex, 0, _catalog.Vehicles.Length - 1)];
            Color paint = _catalog.Cosmetics.ColorOf(profile.PaintId, Palette.RacerColors[0].ToColor());

            Vehicle vehicle = Instantiate(entry.Prefab, transform);
            _display = vehicle.gameObject;
            vehicle.Controller.Body.isKinematic = true;
            vehicle.Controller.enabled = false;
            vehicle.Balloons.Initialize(MatchSettings.Default, _catalog.BalloonPrefab);
            TintCache.Paint(_display, paint);
            _pop = 0f;
        }

        private void Update()
        {
            transform.Rotate(0f, 22f * Time.deltaTime, 0f);
            _pop = Mathf.Min(1f, _pop + Time.deltaTime * 2.6f);
            transform.localScale = Vector3.one * (1f - 0.22f * Mathf.Exp(-_pop * 7f) * Mathf.Cos(_pop * 14f));
        }
    }
}
