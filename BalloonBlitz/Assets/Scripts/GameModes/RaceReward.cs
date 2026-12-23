using UnityEngine;

namespace BalloonBlitz
{
    public readonly struct RaceReward
    {
        public readonly int Place, Pops, Hijacks;
        public int Total => Place + Pops + Hijacks;

        private RaceReward(int place, int pops, int hijacks) { Place = place; Pops = pops; Hijacks = hijacks; }

        public static RaceReward Calculate(RaceSettings settings, int place, RacerStatsLine stats) => new RaceReward(
            settings.CoinRewards[Mathf.Clamp(place - 1, 0, settings.CoinRewards.Length - 1)],
            stats.Pops * settings.CoinsPerPop, stats.Hijacks * settings.CoinsPerHijack);
    }
}
