using UnityEngine;

namespace BalloonBlitz
{
    public sealed class VehicleIdentity : MonoBehaviour
    {
        public int Id { get; private set; } = -1;
        public string ModelName { get; private set; } = "";
        public Color Paint { get; private set; } = Color.white;

        public void Initialize(int id, string modelName, Color paint)
        {
            Id = id;
            ModelName = modelName;
            Paint = paint;
            name = $"Vehicle {id} ({modelName})";
            TintCache.Paint(gameObject, paint);
        }
    }
}
