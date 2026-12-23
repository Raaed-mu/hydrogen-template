using System;
using System.Numerics;

namespace BalloonBlitz.Core
{
    public struct DriveInput
    {
        public float Throttle, Brake, Steer;
        public bool Drift;
    }

    public struct DriveState
    {
        public Vector2 Velocity;
        public float Heading;
        public float YawRate;
        public float ForwardSpeed => Vector2.Dot(Velocity, Planar.Forward(Heading));
    }

    [Serializable]
    public struct DriveSpec
    {
        public float MaxSpeed, Acceleration, BrakeForce, ReverseSpeed, CoastDrag;
        public float TurnRate, HighSpeedTurn, SteerResponse;
        public float Grip, DriftGrip, DriftTurnBoost;
        public float NitroSpeedMultiplier, NitroAcceleration;

        public static DriveSpec Default => new DriveSpec
        {
            MaxSpeed = 25f, Acceleration = 15f, BrakeForce = 34f, ReverseSpeed = 9f, CoastDrag = 5f,
            TurnRate = 2.3f, HighSpeedTurn = 0.62f, SteerResponse = 11f,
            Grip = 7.5f, DriftGrip = 2.1f, DriftTurnBoost = 1.35f,
            NitroSpeedMultiplier = 1.42f, NitroAcceleration = 34f
        };
    }

    /// <summary>Arcade handling shared by the Rigidbody controller and the headless simulation.</summary>
    public static class DriveModel
    {
        public static DriveState Step(DriveState s, in DriveInput input, in DriveSpec spec, bool nitro, float surface, float dt)
        {
            Vector2 forward = Planar.Forward(s.Heading);
            Vector2 right = Planar.Right(forward);
            float speed = Vector2.Dot(s.Velocity, forward);
            float slide = Vector2.Dot(s.Velocity, right);

            float top = spec.MaxSpeed * surface * (nitro ? spec.NitroSpeedMultiplier : 1f);
            float throttle = nitro ? 1f : Planar.Clamp(input.Throttle, 0f, 1f);
            if (input.Brake > 0.05f && !nitro)
            {
                if (speed > 0.5f) speed = Math.Max(0f, speed - spec.BrakeForce * input.Brake * dt);
                else speed = Planar.MoveTowards(speed, -spec.ReverseSpeed * input.Brake, spec.Acceleration * dt);
            }
            else if (throttle > 0.05f)
            {
                float wanted = top * throttle;
                float pull = nitro ? spec.NitroAcceleration : spec.Acceleration * (1.25f - 0.75f * Planar.Clamp(speed / top, 0f, 1f));
                if (speed < 0f) pull = spec.BrakeForce;
                speed = speed <= wanted ? Math.Min(wanted, speed + pull * dt) : Math.Max(wanted, speed - spec.CoastDrag * 2.2f * dt);
            }
            else speed = Planar.MoveTowards(speed, 0f, spec.CoastDrag * dt);

            bool drifting = input.Drift && speed > spec.MaxSpeed * 0.35f;
            float authority = Planar.Clamp(Math.Abs(speed) / 6f, 0f, 1f)
                              * Planar.Lerp(1f, spec.HighSpeedTurn, Math.Abs(speed) / spec.MaxSpeed);
            float yawTarget = Planar.Clamp(input.Steer, -1f, 1f) * spec.TurnRate * authority * (speed < -0.2f ? -1f : 1f);
            if (drifting) yawTarget *= spec.DriftTurnBoost;
            s.YawRate = Planar.Lerp(s.YawRate, yawTarget, 1f - (float)Math.Exp(-spec.SteerResponse * dt));
            slide *= (float)Math.Exp(-(drifting ? spec.DriftGrip : spec.Grip) * dt);

            s.Velocity = forward * speed + right * slide;
            s.Heading = Planar.WrapAngle(s.Heading + s.YawRate * dt);
            return s;
        }
    }
}
