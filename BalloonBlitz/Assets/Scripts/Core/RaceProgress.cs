using System.Collections.Generic;
using System.Numerics;

namespace BalloonBlitz.Core
{
    /// <summary>Per-racer progress. It follows the person, so it survives ejections and hijacks.</summary>
    public sealed class RaceProgress
    {
        private readonly TrackPath _path;
        private readonly int _laps;

        public int RacerId { get; }
        public float TrackDistance { get; private set; }
        public float Lateral { get; private set; }
        public float Total { get; private set; }
        public float FinishTime { get; private set; } = -1f;
        public bool Finished => FinishTime >= 0f;
        public int Lap => System.Math.Min(_laps, System.Math.Max(1, (int)System.Math.Floor(Total / _path.Length) + 1));
        public float Normalized => Planar.Clamp(Total / (_path.Length * _laps), 0f, 1f);

        public RaceProgress(int racerId, TrackPath path, int laps, Vector2 start)
        {
            RacerId = racerId;
            _path = path;
            _laps = laps;
            TrackDistance = path.Project(start, out float lateral);
            Lateral = lateral;
            Total = path.Delta(0f, TrackDistance);
        }

        public bool Update(Vector2 position, float now)
        {
            float next = _path.ProjectNear(position, TrackDistance, 30f, out float lateral);
            Lateral = lateral;
            Total += _path.Delta(TrackDistance, next);
            TrackDistance = next;
            if (Finished || Total < _path.Length * _laps) return false;
            FinishTime = now;
            return true;
        }

        public static void Rank(List<RaceProgress> entries) => entries.Sort(Compare);

        private static int Compare(RaceProgress a, RaceProgress b)
        {
            if (a.Finished != b.Finished) return a.Finished ? -1 : 1;
            int order = a.Finished ? a.FinishTime.CompareTo(b.FinishTime) : b.Total.CompareTo(a.Total);
            return order != 0 ? order : a.RacerId.CompareTo(b.RacerId);
        }
    }
}
