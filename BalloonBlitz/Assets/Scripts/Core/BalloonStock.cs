using System;

namespace BalloonBlitz.Core
{
    /// <summary>Individually addressable balloons. Depleted fires exactly once per fill.</summary>
    public sealed class BalloonStock
    {
        private readonly bool[] _alive;
        private bool _depleted;

        public int Capacity => _alive.Length;
        public int Count { get; private set; }
        public bool IsDepleted => _depleted;

        public event Action<int> Popped;
        public event Action<int> Added;
        public event Action Depleted;

        public BalloonStock(int capacity = 6, int initial = 3)
        {
            if (capacity < 1) throw new ArgumentOutOfRangeException(nameof(capacity));
            if (initial < 1 || initial > capacity) throw new ArgumentOutOfRangeException(nameof(initial));
            _alive = new bool[capacity];
            Fill(initial, false);
        }

        public bool IsAlive(int slot) => slot >= 0 && slot < _alive.Length && _alive[slot];

        public bool TryPop(int slot)
        {
            if (!IsAlive(slot)) return false;
            _alive[slot] = false;
            Count--;
            bool emptied = Count == 0 && !_depleted;
            if (emptied) _depleted = true;
            Popped?.Invoke(slot);
            if (emptied) Depleted?.Invoke();
            return true;
        }

        public bool TryPopLast(out int slot)
        {
            for (slot = _alive.Length - 1; slot >= 0; slot--)
                if (_alive[slot]) return TryPop(slot);
            return false;
        }

        /// <summary>A depleted stock can only be revived by Restore, never by a pickup.</summary>
        public bool TryAdd(out int slot)
        {
            slot = -1;
            if (_depleted || Count >= Capacity) return false;
            for (int i = 0; i < _alive.Length; i++)
            {
                if (_alive[i]) continue;
                slot = i;
                _alive[i] = true;
                Count++;
                Added?.Invoke(i);
                return true;
            }
            return false;
        }

        public void Restore(int count) => Fill(Math.Max(1, Math.Min(count, Capacity)), true);

        private void Fill(int count, bool notify)
        {
            _depleted = false;
            for (int i = 0; i < _alive.Length; i++)
            {
                bool wanted = i < count;
                bool added = wanted && !_alive[i];
                _alive[i] = wanted;
                if (added && notify) Added?.Invoke(i);
            }
            Count = count;
        }
    }
}
