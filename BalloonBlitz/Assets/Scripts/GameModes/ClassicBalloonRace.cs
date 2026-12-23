using System.Collections.Generic;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>First across the line after all laps wins. Ends when the player finishes or is timed out by the pack.</summary>
    [CreateAssetMenu(menuName = "Balloon Blitz/Modes/Classic Balloon Race")]
    public sealed class ClassicBalloonRace : GameModeDefinition
    {
        public override int LapsFor(RaceSettings settings) => settings.Laps;

        public override bool IsOver(RaceField field, RaceSettings settings, float now)
        {
            if (field.Player.Progress.Finished) return true;
            float firstFinish = float.MaxValue;
            bool everyRivalDone = true;
            foreach (Racer racer in field.Racers)
            {
                if (racer.IsPlayer) continue;
                if (racer.Progress.Finished) firstFinish = Mathf.Min(firstFinish, racer.Progress.FinishTime);
                else everyRivalDone = false;
            }
            return everyRivalDone || now - firstFinish > settings.StragglerTimeout;
        }

        public override List<Racer> Rank(RaceField field)
        {
            var order = new List<Racer>();
            foreach (RaceProgress entry in field.Ranking) order.Add(field.Racers[entry.RacerId]);
            return order;
        }
    }
}
