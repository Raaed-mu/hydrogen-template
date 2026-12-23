using System;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Facade over a vehicle's modules; also reports raw car-to-car contacts.</summary>
    [RequireComponent(typeof(VehicleController), typeof(BalloonSystem), typeof(VehicleHealth))]
    [RequireComponent(typeof(VehicleIdentity), typeof(DriverController))]
    public sealed class Vehicle : MonoBehaviour
    {
        public VehicleController Controller { get; private set; }
        public BalloonSystem Balloons { get; private set; }
        public VehicleHealth Health { get; private set; }
        public VehicleIdentity Identity { get; private set; }
        public DriverController Driver { get; private set; }
        public int Id => Identity.Id;

        public event Action<Vehicle, Vehicle, Vector3> TouchedVehicle;
        public event Action<Vehicle, Vector3, float> TouchedScenery;

        private void Awake()
        {
            Controller = GetComponent<VehicleController>();
            Balloons = GetComponent<BalloonSystem>();
            Health = GetComponent<VehicleHealth>();
            Identity = GetComponent<VehicleIdentity>();
            Driver = GetComponent<DriverController>();
        }

        public RamContact ContactWith(Vehicle target) => new RamContact
        {
            AttackerPosition = transform.position.ToPlanar(),
            AttackerVelocity = Controller.ImpactVelocity.ToPlanar(),
            AttackerForward = transform.forward.ToPlanar(),
            TargetPosition = target.transform.position.ToPlanar(),
            TargetVelocity = target.Controller.ImpactVelocity.ToPlanar(),
            TargetForward = target.transform.forward.ToPlanar()
        };

        private void OnCollisionEnter(Collision collision)
        {
            if (collision.gameObject.layer == GameLayers.Ground || collision.contactCount == 0) return;
            ContactPoint contact = collision.GetContact(0);
            Vehicle other = collision.rigidbody != null ? collision.rigidbody.GetComponent<Vehicle>() : null;
            if (other != null) TouchedVehicle?.Invoke(this, other, contact.point);
            else TouchedScenery?.Invoke(this, contact.point, Mathf.Abs(Vector3.Dot(Controller.ImpactVelocity, contact.normal)));
        }
    }
}
