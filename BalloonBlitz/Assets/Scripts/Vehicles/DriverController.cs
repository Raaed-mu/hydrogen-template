using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>The seat: exactly zero or one racer, and the only place that parents a racer to a car.</summary>
    public sealed class DriverController : MonoBehaviour
    {
        [SerializeField] private Transform seat;

        private VehicleController _controller;

        public Transform Seat => seat;
        public Racer Occupant { get; private set; }

        public void Configure(Transform seatTransform) => seat = seatTransform;

        private void Awake() => _controller = GetComponent<VehicleController>();

        public bool TrySeat(Racer racer)
        {
            if (Occupant != null) return false;
            Occupant = racer;
            _controller.ResetMotion();
            _controller.Powered = true;
            racer.Motor.AttachTo(seat);
            racer.SetVisible(false);
            return true;
        }

        public Racer Release()
        {
            Racer racer = Occupant;
            Occupant = null;
            _controller.Powered = false;
            _controller.Surface = 1f;
            if (racer != null)
            {
                racer.Motor.Detach();
                racer.SetVisible(true);
            }
            return racer;
        }
    }
}
