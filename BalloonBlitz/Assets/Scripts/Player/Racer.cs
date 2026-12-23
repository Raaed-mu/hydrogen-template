using System;
using BalloonBlitz.Core;
using UnityEngine;

namespace BalloonBlitz
{
    [Serializable]
    public struct RacerStatsLine
    {
        public int Pops, Hijacks, Ejections;
        public float TopSpeed;
    }

    /// <summary>A participant. Survives losing a car: the state machine, progress and score live here.</summary>
    [RequireComponent(typeof(CharacterMotor), typeof(CharacterRig), typeof(MeleeAttack))]
    public sealed class Racer : MonoBehaviour
    {
        public RacerStatsLine Stats;

        public CharacterMotor Motor { get; private set; }
        public CharacterRig Rig { get; private set; }
        public MeleeAttack Melee { get; private set; }
        public RacerBrain Brain { get; private set; }
        public RacerRecord Record { get; private set; }
        public RaceProgress Progress { get; private set; }
        public Vehicle Vehicle { get; private set; }
        public Vehicle EntryTarget { get; private set; }
        public string DisplayName { get; private set; }
        public Color Color { get; private set; }
        public bool IsPlayer { get; private set; }
        public int Id => Record.Id;
        public RacerState State => Record.State.Current;
        public Vector3 Position => Vehicle != null ? Vehicle.transform.position : transform.position;

        public event Action<RacerState, RacerState> StateChanged;

        public void Initialize(RacerRecord record, RaceProgress progress, string displayName, Color color, Color suit, bool isPlayer, CharacterSettings character, CombatSettings combat)
        {
            Record = record;
            Progress = progress;
            DisplayName = displayName;
            Color = color;
            IsPlayer = isPlayer;
            name = $"Racer {record.Id} ({displayName})";
            Motor = GetComponent<CharacterMotor>();
            Rig = GetComponent<CharacterRig>();
            Melee = GetComponent<MeleeAttack>();
            Motor.Initialize(character);
            Rig.Initialize(Motor);
            Melee.Initialize(this, combat);
            TintCache.Paint(gameObject, color, suit);
        }

        /// <summary>The coupes are closed, so a seated driver is behind dark glass and is not drawn.</summary>
        public void SetVisible(bool visible)
        {
            foreach (SkinnedMeshRenderer skin in GetComponentsInChildren<SkinnedMeshRenderer>(true)) skin.enabled = visible;
            foreach (MeshRenderer mesh in GetComponentsInChildren<MeshRenderer>(true)) mesh.enabled = visible;
        }

        public void SetBrain(RacerBrain brain, RaceField field)
        {
            if (Brain != null && Brain != brain) Destroy(Brain);
            Brain = brain;
            brain.Initialize(this, field);
        }

        public void TakeSeat(Vehicle vehicle)
        {
            if (!vehicle.Driver.TrySeat(this)) return;
            Vehicle = vehicle;
            EntryTarget = null;
            Brain?.OnEnteredVehicle(vehicle);
        }

        public void LeaveSeat(Vector3 velocity)
        {
            if (Vehicle != null) Vehicle.Driver.Release();
            Vehicle = null;
            Motor.Launch(velocity);
        }

        public void BeginEntry(Vehicle vehicle, float duration)
        {
            EntryTarget = vehicle;
            Motor.LeapInto(vehicle.Driver.Seat, duration);
        }

        public void ApplyState(RacerState from, RacerState to)
        {
            Rig.State = to;
            if (to == RacerState.OnFoot) Motor.EnterOnFoot();
            StateChanged?.Invoke(from, to);
        }
    }
}
