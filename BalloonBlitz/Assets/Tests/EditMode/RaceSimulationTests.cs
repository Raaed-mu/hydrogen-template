using NUnit.Framework;

namespace BalloonBlitz.Tests
{
    public class RaceSimulationTests
    {
        [Test]
        public void FiveCarRaces_FinishWithCombatAndNoIllegalStates([Range(1, 12)] int seed)
        {
            var sim = new RaceSimulation(5, 3, seed);
            bool finished = sim.Run(400f);
            string report = $"seed {seed}: t={sim.Time:0}s first={sim.Progress.FindAll(p => p.Finished).ConvertAll(p => p.FinishTime).ToArray().MinOrDefault():0}s " +
                            $"rams={sim.Rams} melee={sim.MeleePops} ejections={sim.Ejections} hijacks={sim.Hijacks} pickups={sim.Collected} stuck={sim.Stuck} longestOnFoot={sim.LongestOnFoot:0.0}s";
            TestContext.Out.WriteLine(report);
            Assert.IsTrue(finished, report);
            Assert.AreEqual(0, sim.Illegal, report);
            Assert.AreEqual(0, sim.Stuck, report);
            Assert.Greater(sim.Rams, 3, report);
            Assert.Greater(sim.Hijacks, 0, report);
            Assert.Less(sim.LongestOnFoot, 45f, report);
        }

        [Test]
        public void SoloDriver_CompletesCleanLaps()
        {
            var sim = new RaceSimulation(1, 3, 7);
            Assert.IsTrue(sim.Run(180f), $"Only reached {sim.Progress[0].Total:0} m");
            TestContext.Out.WriteLine($"length={sim.Layout.Path.Length:0}m 3 laps={sim.Progress[0].FinishTime:0.0}s");
        }
    }

    internal static class ArrayExtensions
    {
        public static float MinOrDefault(this float[] values)
        {
            float best = values.Length > 0 ? values[0] : -1f;
            foreach (float v in values) if (v < best) best = v;
            return best;
        }
    }
}
