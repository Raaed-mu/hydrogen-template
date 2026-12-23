using System;
using System.Collections.Generic;
using System.Numerics;
using BalloonBlitz.Core;
using NUnit.Framework;

namespace BalloonBlitz.Tests
{
    public class CoreRulesTests
    {
        private static RamContact Behind(float attackerSpeed = 20f, float targetSpeed = 10f) => new RamContact
        {
            AttackerPosition = new Vector2(0, -4), AttackerVelocity = new Vector2(0, attackerSpeed), AttackerForward = Vector2.UnitY,
            TargetPosition = Vector2.Zero, TargetVelocity = new Vector2(0, targetSpeed), TargetForward = Vector2.UnitY
        };

        private static MatchRules TwoRacers()
        {
            var rules = new MatchRules(MatchSettings.Default);
            rules.AddRacer();
            rules.AddRacer();
            return rules;
        }

        [Test]
        public void StateMachine_AllowsOnlyTheFourLegalTransitions()
        {
            int allowed = 0;
            foreach (RacerState from in Enum.GetValues(typeof(RacerState)))
                foreach (RacerState to in Enum.GetValues(typeof(RacerState)))
                {
                    var machine = new RacerStateMachine(from);
                    bool moved = machine.TryTransition(to, 1f);
                    Assert.AreEqual(moved ? to : from, machine.Current);
                    if (moved) allowed++;
                }
            Assert.AreEqual(4, allowed);
        }

        [Test]
        public void Balloons_StartAtThree_CapAtSix()
        {
            var stock = new BalloonStock();
            Assert.AreEqual(3, stock.Count);
            for (int i = 0; i < 3; i++) Assert.IsTrue(stock.TryAdd(out _));
            Assert.IsFalse(stock.TryAdd(out _));
            Assert.AreEqual(6, stock.Count);
        }

        [Test]
        public void Balloons_SameSlotCannotPopTwice_AndDepletedFiresOncePerFill()
        {
            var stock = new BalloonStock();
            int depleted = 0;
            stock.Depleted += () => depleted++;
            Assert.IsTrue(stock.TryPop(1));
            Assert.IsFalse(stock.TryPop(1));
            Assert.AreEqual(2, stock.Count);
            while (stock.TryPopLast(out _)) { }
            Assert.IsFalse(stock.TryPopLast(out _));
            Assert.IsFalse(stock.TryAdd(out _), "A pickup must not revive an empty car");
            Assert.AreEqual(1, depleted);
            stock.Restore(3);
            Assert.AreEqual(3, stock.Count);
            while (stock.TryPopLast(out _)) { }
            Assert.AreEqual(2, depleted);
        }

        [Test]
        public void Ram_AcceptsRearHit_RejectsHeadOnSideAndSlow()
        {
            RamSettings s = RamSettings.Default;
            Assert.AreEqual(RamVerdict.Valid, RamRules.Evaluate(Behind(), s));
            Assert.AreEqual(RamVerdict.TooSlow, RamRules.Evaluate(Behind(11f), s));

            RamContact headOn = Behind();
            headOn.TargetForward = -Vector2.UnitY;
            Assert.AreEqual(RamVerdict.NotBehind, RamRules.Evaluate(headOn, s));

            RamContact side = Behind();
            side.TargetForward = Vector2.UnitX;
            Assert.AreEqual(RamVerdict.NotBehind, RamRules.Evaluate(side, s));

            RamContact reversing = Behind();
            reversing.AttackerForward = -Vector2.UnitY;
            Assert.AreEqual(RamVerdict.NotFacing, RamRules.Evaluate(reversing, s));
        }

        [Test]
        public void Ram_RespectsPerTargetCooldown()
        {
            MatchRules rules = TwoRacers();
            Assert.AreEqual(HitResult.Popped, rules.TryRam(0, 1, Behind(), 0f));
            Assert.AreEqual(HitResult.Rejected, rules.TryRam(0, 1, Behind(), 0.5f));
            Assert.AreEqual(HitResult.Popped, rules.TryRam(0, 1, Behind(), 1.2f));
            Assert.AreEqual(1, rules.Cars[1].Balloons.Count);
        }

        [Test]
        public void FullLoop_DriveEjectRunHijackDrive()
        {
            MatchRules rules = TwoRacers();
            var states = new List<RacerState>();
            rules.StateChanged += (id, from, to) => { if (id == 1) states.Add(to); };
            float now = 0f;
            for (int i = 0; i < 3; i++) { rules.TryRam(0, 1, Behind(), now); now += 1.2f; }

            Assert.AreEqual(RacerState.Ejecting, rules.Racers[1].State.Current);
            Assert.AreEqual(MatchRules.None, rules.Cars[1].Occupant);
            Assert.AreEqual(HitResult.Rejected, rules.TryMelee(1, 0, now), "No attacking while airborne");
            Assert.IsTrue(rules.NotifyLanded(1, now));
            for (int i = 0; i < 2; i++) { Assert.AreEqual(HitResult.Popped, rules.TryMelee(1, 0, now)); now += 0.5f; }
            Assert.AreEqual(HitResult.HijackStarted, rules.TryMelee(1, 0, now));

            Assert.AreEqual(RacerState.Ejecting, rules.Racers[0].State.Current, "Enemy driver is thrown out");
            Assert.AreEqual(RacerState.Hijacking, rules.Racers[1].State.Current);
            Assert.IsTrue(rules.NotifyEntered(1, now));
            Assert.IsFalse(rules.NotifyEntered(1, now));
            Assert.AreEqual(1, rules.Cars[0].Occupant);
            Assert.AreEqual(3, rules.Cars[0].Balloons.Count);
            CollectionAssert.AreEqual(new[] { RacerState.Ejecting, RacerState.OnFoot, RacerState.Hijacking, RacerState.Driving }, states);
            Assert.AreEqual(HitResult.Rejected, rules.TryRam(1, 0, Behind(), now + 0.1f), "Fresh hijack is protected");
        }

        [Test]
        public void Hijack_TwoAttackersCannotWinTheSameCar()
        {
            var rules = new MatchRules(MatchSettings.Default);
            for (int i = 0; i < 3; i++) rules.AddRacer();
            foreach (int id in new[] { 1, 2 })
            {
                rules.Racers[id].State.TryTransition(RacerState.Ejecting, 0f);
                rules.NotifyLanded(id, 0f);
            }
            rules.TryMelee(1, 0, 1f);
            rules.TryMelee(1, 0, 2f);
            Assert.AreEqual(HitResult.HijackStarted, rules.TryMelee(1, 0, 3f));
            Assert.AreEqual(HitResult.Rejected, rules.TryMelee(2, 0, 3f));
            Assert.AreEqual(HitResult.Rejected, rules.TryMelee(2, 0, 9f));
            rules.NotifyEntered(1, 9f);
            Assert.AreEqual(1, rules.Cars[0].Occupant);
        }

        [Test]
        public void AbandonedCar_IsLockedThenClaimable()
        {
            MatchRules rules = TwoRacers();
            for (int i = 0; i < 3; i++) rules.TryRam(0, 1, Behind(), i * 1.2f);
            rules.NotifyLanded(1, 3f);
            Assert.AreEqual(HitResult.Locked, rules.TryMelee(1, 1, 4f));
            Assert.AreEqual(HitResult.HijackStarted, rules.TryMelee(1, 1, 20f));
        }

        [Test]
        public void Failsafe_ReleasesStuckTransientStates()
        {
            MatchRules rules = TwoRacers();
            for (int i = 0; i < 3; i++) rules.TryRam(0, 1, Behind(), i * 1.2f);
            rules.Tick(20f);
            Assert.AreEqual(RacerState.OnFoot, rules.Racers[1].State.Current);
            rules.TryMelee(1, 1, 21f);
            rules.Tick(40f);
            Assert.AreEqual(RacerState.Driving, rules.Racers[1].State.Current);
        }

        [Test]
        public void Track_IsWellFormed()
        {
            TrackLayout layout = TrackLayout.CoconutCove();
            TrackPath path = layout.Path;
            for (float d = 0; d < path.Length; d += 3f)
            {
                TrackPoint p = path.Sample(d);
                Assert.Less(Math.Abs(path.Delta(d, path.Project(p.Position, out _))), 1f);
                Assert.Less(Math.Abs(path.Curvature(d)) * p.HalfWidth, 0.95f, $"Inner edge folds at {d:0}");
                for (float e = d + 60f; e < d + path.Length - 60f; e += 3f)
                {
                    TrackPoint q = path.Sample(e);
                    Assert.Greater(Vector2.Distance(p.Position, q.Position), p.HalfWidth + q.HalfWidth + 3f, $"Track overlaps itself at {d:0}/{e:0}");
                }
            }
            foreach (TrackSpot spot in layout.Pickups) Assert.Less(Math.Abs(spot.Lateral), path.Sample(spot.Distance).HalfWidth - 1f);
            foreach (TrackSpot spot in layout.NitroPads) Assert.Less(Math.Abs(spot.Lateral), path.Sample(spot.Distance).HalfWidth - 1f);
        }

        [Test]
        public void Progress_CountsLapsForwardsOnly()
        {
            TrackPath path = TrackLayout.CoconutCove().Path;
            var progress = new RaceProgress(0, path, 2, path.Sample(-10f).Position);
            Assert.Less(progress.Total, 0f);
            progress.Update(path.Sample(5f).Position, 0f);
            progress.Update(path.Sample(-10f).Position, 0f);
            progress.Update(path.Sample(5f).Position, 0f);
            Assert.AreEqual(1, progress.Lap);
            bool finished = false;
            for (float d = 5f; d < path.Length * 2f + 5f; d += 4f) finished |= progress.Update(path.Sample(d).Position, d);
            Assert.IsTrue(finished);
        }

        [Test]
        public void DriveModel_ReachesTopSpeedBrakesAndReverses()
        {
            DriveSpec spec = DriveSpec.Default;
            var state = new DriveState();
            for (int i = 0; i < 400; i++) state = DriveModel.Step(state, new DriveInput { Throttle = 1f }, spec, false, 1f, 0.02f);
            Assert.AreEqual(spec.MaxSpeed, state.ForwardSpeed, 0.5f);
            for (int i = 0; i < 150; i++) state = DriveModel.Step(state, new DriveInput { Throttle = 1f }, spec, true, 1f, 0.02f);
            Assert.Greater(state.ForwardSpeed, spec.MaxSpeed * 1.3f);
            for (int i = 0; i < 200; i++) state = DriveModel.Step(state, new DriveInput { Brake = 1f }, spec, false, 1f, 0.02f);
            Assert.AreEqual(-spec.ReverseSpeed, state.ForwardSpeed, 0.5f);
        }
    }
}
