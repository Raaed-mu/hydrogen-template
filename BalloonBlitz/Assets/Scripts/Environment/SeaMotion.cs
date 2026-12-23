using UnityEngine;

namespace BalloonBlitz
{
    /// <summary>Drifts the wave normals so the lagoon glints.</summary>
    [RequireComponent(typeof(MeshRenderer))]
    public sealed class SeaMotion : MonoBehaviour
    {
        private static readonly int Waves = Shader.PropertyToID("_DetailAlbedoMap_ST");

        [SerializeField] private Vector2 drift = new Vector2(0.035f, 0.022f);
        [SerializeField] private float tiling = 230f;

        private MeshRenderer _renderer;
        private Material _material;

        private void Awake()
        {
            _renderer = GetComponent<MeshRenderer>();
            _material = _renderer.material;
        }

        private void Update()
        {
            Vector2 offset = drift * Time.time;
            _material.SetVector(Waves, new Vector4(tiling, tiling, Mathf.Repeat(offset.x, 1f), Mathf.Repeat(offset.y, 1f)));
        }

        private void OnDestroy() => Destroy(_material);
    }
}
