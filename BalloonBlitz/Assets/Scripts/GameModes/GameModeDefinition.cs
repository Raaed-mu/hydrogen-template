using System.Collections.Generic;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>
    /// Rules a match needs from its mode. Last Car Standing, Elimination and Chaos Arena are new subclasses:
    /// override how the match ends and how racers are ranked; driving, combat and hijacking stay untouched.
    /// </summary>
    public abstract class GameModeDefinition : ScriptableObject
    {
        public string Title = "Mode";
        [TextArea] public string Description = "";

        public abstract int LapsFor(RaceSettings settings);
        public abstract bool IsOver(RaceField field, RaceSettings settings, float now);
        public abstract List<Racer> Rank(RaceField field);
    }
}
