using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Decision source for a racer. Called every FixedUpdate only in states where input is meaningful.</summary>
    public abstract class RacerBrain : MonoBehaviour
    {
        protected Racer Self { get; private set; }
        protected RaceField Field { get; private set; }

        public virtual void Initialize(Racer self, RaceField field)
        {
            Self = self;
            Field = field;
        }

        public abstract void Drive(Vehicle vehicle, float now, float dt);
        public abstract void Run(float now, float dt);
        public virtual void OnVehicleHit(float now) { }
        public virtual void OnRamLanded(float now) { }
        public virtual void OnEnteredVehicle(Vehicle vehicle) { }
    }
}
