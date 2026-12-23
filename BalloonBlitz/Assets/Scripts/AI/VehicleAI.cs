using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Opponent brain. Drives whichever car its racer currently owns and hunts for one when on foot.</summary>
    public sealed class VehicleAI : RacerBrain
    {
        private AiPersonality _personality;
        private AiDriver _driver;
        private AiRunner _runner;

        public AiIntent Intent => _driver?.Intent ?? AiIntent.Race;

        public void Configure(AiPersonality personality) => _personality = personality;

        public override void Initialize(Racer self, RaceField field)
        {
            base.Initialize(self, field);
            _driver = new AiDriver(_personality, field.Track.Layout, self.Id * 7919 + System.Environment.TickCount);
            _runner = new AiRunner(_personality, field.Track.Layout);
        }

        public override void Drive(Vehicle vehicle, float now, float dt)
        {
            float pace = Field.AiPace(Self);
            DriveInput input = _driver.Think(Field.Senses[vehicle.Id], Field.Senses, vehicle.Controller.Stats.Drive, pace, now, dt);
            vehicle.Controller.Input = input;
            vehicle.Controller.Surface *= Mathf.Max(1f, pace);
            Self.Rig.Steer = input.Steer;
        }

        public override void Run(float now, float dt)
        {
            RunnerInput input = _runner.Think(Self.Position.ToPlanar(), Field.Senses, Field.IsClaimable, Field.MeleeRange, now);
            Self.Motor.MoveInput = input.Move.ToWorld();
            if (input.Attack) Self.Melee.TrySwing();
        }

        public override void OnVehicleHit(float now) => _driver.NotifyHit(now);
        public override void OnRamLanded(float now) => _driver.NotifyRamLanded(now);
        public override void OnEnteredVehicle(Vehicle vehicle) => _driver?.ResetForNewCar();
    }
}
