using System.Collections;
using System.Collections.Generic;
using BalloonBlitz.Core;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace BalloonBlitz.Tests
{
    /// <summary>Runs against the real race scene: PhysX contacts, CharacterController, animation timing and rules together.</summary>
    public class HijackLoopPlayTests
    {
        private RaceManager _race;

        [UnitySetUp]
        public IEnumerator LoadRace()
        {
            yield return SceneManager.LoadSceneAsync(SceneNames.Race);
            _race = Object.FindAnyObjectByType<RaceManager>();
            Assert.IsNotNull(_race, "Run 'Balloon Blitz > Build Project Content' first");
            yield return WaitFor(() => _race.Phase == RacePhase.Racing, 8f, "race start");
        }

        [TearDown]
        public void RestoreTime() => Time.timeScale = 1f;

        private static IEnumerator WaitFor(System.Func<bool> condition, float seconds, string what)
        {
            float limit = Time.realtimeSinceStartup + seconds;
            while (!condition())
            {
                if (Time.realtimeSinceStartup > limit) Assert.Fail("Timed out waiting for " + what);
                yield return null;
            }
        }

        private static void Teleport(Vehicle vehicle, Vector3 position, Quaternion rotation, Vector3 velocity)
        {
            Rigidbody body = vehicle.Controller.Body;
            body.position = vehicle.transform.position = position;
            body.rotation = vehicle.transform.rotation = rotation;
            body.linearVelocity = velocity;
            body.angularVelocity = Vector3.zero;
            Physics.SyncTransforms();
        }

        [UnityTest]
        public IEnumerator PlayerLoop_RamEjectRunSmashHijackDrive()
        {
            RaceField field = _race.Field;
            Racer player = field.Player, rival = field.Racers[0];
            Vehicle playerCar = player.Vehicle, rivalCar = rival.Vehicle;
            var states = new List<RacerState>();
            player.StateChanged += (from, to) => states.Add(to);

            TrackPoint point = field.Track.Layout.Path.Sample(60f);
            Quaternion facing = Quaternion.LookRotation(point.Tangent.ToWorld());
            for (int hit = 0; hit < 6 && player.State == RacerState.Driving; hit++)
            {
                Teleport(playerCar, point.Position.ToWorld(0.02f), facing, Vector3.zero);
                Teleport(rivalCar, point.Position.ToWorld(0.02f) - point.Tangent.ToWorld() * 7f, facing, point.Tangent.ToWorld() * 20f);
                yield return new WaitForSeconds(1.3f);
            }
            Assert.AreNotEqual(RacerState.Driving, player.State, "Rear rams must empty the car and eject the driver");
            Assert.IsNull(playerCar.Driver.Occupant);
            yield return WaitFor(() => player.State == RacerState.OnFoot, 5f, "landing");
            Assert.IsTrue(player.Motor.Grounded);

            for (int swing = 0; swing < 14 && player.State == RacerState.OnFoot; swing++)
            {
                Vector3 beside = player.transform.position + player.transform.forward * 2.6f;
                Teleport(rivalCar, new Vector3(beside.x, 0.02f, beside.z), Quaternion.LookRotation(player.transform.right), Vector3.zero);
                player.Melee.TrySwing();
                yield return new WaitForSeconds(0.5f);
            }
            yield return WaitFor(() => player.State == RacerState.Driving, 4f, "hijack");
            Assert.AreSame(rivalCar, player.Vehicle);
            Assert.AreEqual(field.Rules.Settings.StartingBalloons, rivalCar.Balloons.Count);
            Assert.AreNotSame(rivalCar, rival.Vehicle);
            CollectionAssert.AreEqual(new[] { RacerState.Ejecting, RacerState.OnFoot, RacerState.Hijacking, RacerState.Driving }, states);
        }

        [UnityTest]
        public IEnumerator HeadOnCrash_DoesNotPopBalloons()
        {
            RaceField field = _race.Field;
            Vehicle a = field.Player.Vehicle, b = field.Racers[0].Vehicle;
            int before = a.Balloons.Count + b.Balloons.Count;
            TrackPoint point = field.Track.Layout.Path.Sample(60f);
            Vector3 forward = point.Tangent.ToWorld();
            Teleport(a, point.Position.ToWorld(0.02f), Quaternion.LookRotation(forward), forward * 12f);
            Teleport(b, point.Position.ToWorld(0.02f) + forward * 9f, Quaternion.LookRotation(-forward), forward * -12f);
            yield return new WaitForSeconds(0.7f);
            Assert.AreEqual(before, a.Balloons.Count + b.Balloons.Count);
        }

        [UnityTest, Timeout(240000)]
        public IEnumerator AutopilotRace_ReachesTheFinishWithoutErrors()
        {
            _race.UseAutopilotNow();
            Time.timeScale = 4f;
            yield return WaitFor(() => _race.Phase == RacePhase.Finished, 180f, "race finish");
        }
    }
}
