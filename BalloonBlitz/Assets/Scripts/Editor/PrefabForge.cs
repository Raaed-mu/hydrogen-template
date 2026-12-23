using System.Collections.Generic;
using BalloonBlitz.ProceduralArt;
using UnityEditor;
using UnityEngine;

namespace BalloonBlitz.EditorTools
{
    public sealed class PrefabForge
    {
        private readonly MeshForge _meshes;
        private readonly MaterialForge _materials;

        public PrefabForge(MeshForge meshes, MaterialForge materials) { _meshes = meshes; _materials = materials; }

        public Vehicle Vehicle(VehicleStats stats, ArtLibrary library, PhysicsMaterial slick)
        {
            var root = new GameObject(stats.name) { layer = GameLayers.Vehicle };
            var body = root.AddComponent<Rigidbody>();
            body.mass = stats.Mass;
            body.linearDamping = 0f;
            body.angularDamping = 1.5f;
            body.interpolation = RigidbodyInterpolation.Interpolate;
            body.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            body.constraints = RigidbodyConstraints.FreezeRotationX | RigidbodyConstraints.FreezeRotationZ;
            var box = root.AddComponent<BoxCollider>();
            box.center = new Vector3(0f, 0.56f, 0f);
            box.size = new Vector3(2.1f, 1.1f, 4.3f);
            box.sharedMaterial = slick;

            GameObject model = library.Instantiate("Vehicles/" + stats.name, root.transform);
            Transform chassis = Find(model, "Body"), low = Find(model, "Body_LOD1"), fl = Find(model, "WheelFL");
            Bounds shell = chassis.GetComponent<MeshFilter>().sharedMesh.bounds;
            if (shell.size.z < 3.8f || shell.size.z > 5.5f || shell.size.y > 2f) throw new System.InvalidOperationException($"{stats.name} imported with unexpected size {shell.size}; expected about 2 x 1.2 x 4.5 m facing +Z");
            var lods = model.AddComponent<LODGroup>();
            lods.SetLODs(new[] { new LOD(0.16f, new Renderer[] { chassis.GetComponent<MeshRenderer>() }), new LOD(0.004f, new Renderer[] { low.GetComponent<MeshRenderer>() }) });
            lods.RecalculateBounds();
            Transform seat = Child("Seat", chassis, new Vector3(0f, 0.1f, -0.1f));
            Transform rack = Child("Balloon Rack", chassis, new Vector3(0f, 0.98f, -1.72f));
            GameObject shield = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Object.DestroyImmediate(shield.GetComponent<Collider>());
            shield.name = "Shield";
            shield.transform.SetParent(root.transform, false);
            shield.transform.localPosition = new Vector3(0f, 0.9f, -0.1f);
            var shieldRenderer = shield.GetComponent<MeshRenderer>();
            shieldRenderer.sharedMaterial = _materials.Shield;
            shieldRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            shield.SetActive(false);

            root.AddComponent<VehicleController>().Configure(stats);
            root.AddComponent<BalloonSystem>().Configure(rack);
            root.AddComponent<VehicleHealth>();
            root.AddComponent<VehicleIdentity>();
            root.AddComponent<DriverController>().Configure(seat);
            root.AddComponent<Vehicle>();
            root.AddComponent<VehicleVisuals>().Configure(chassis, fl, Find(model, "WheelFR"), Find(model, "WheelRL"), Find(model, "WheelRR"), shield, fl.position.y - root.transform.position.y);
            root.AddComponent<VehicleAudio>();
            return Store(root, ForgePaths.Vehicles).GetComponent<Vehicle>();
        }

        public Racer Racer()
        {
            var root = new GameObject("Racer") { layer = GameLayers.Character };
            var controller = root.AddComponent<CharacterController>();
            controller.center = new Vector3(0f, 0.85f, 0f);
            controller.height = 1.65f;
            controller.radius = 0.38f;
            controller.stepOffset = 0.35f;
            controller.enabled = false;
            var parts = new Dictionary<string, Transform>();
            _meshes.Hierarchy(CharacterModel.Build(), "Character", root.transform, parts);
            GameObject hammer = _meshes.Create("Hammer", CharacterModel.Hammer(), parts["ArmRHand"]);
            hammer.transform.localRotation = Quaternion.Euler(78f, 0f, 0f);
            hammer.SetActive(false);
            root.AddComponent<CharacterMotor>();
            root.AddComponent<CharacterRig>().Configure(parts, hammer);
            root.AddComponent<MeleeAttack>();
            root.AddComponent<Racer>();
            return Store(root, ForgePaths.Characters).GetComponent<Racer>();
        }

        public BalloonView Balloon(ArtLibrary library)
        {
            var root = new GameObject("Balloon");
            GameObject envelope = library.Instantiate("Props/BalloonEnvelope", root.transform);
            library.Instantiate("Props/BalloonString", root.transform);
            root.AddComponent<BalloonView>().Configure(envelope.transform);
            return Store(root, ForgePaths.Balloons).GetComponent<BalloonView>();
        }

        public Dictionary<string, GameObject> Props(ArtLibrary library)
        {
            var props = new Dictionary<string, GameObject>();
            foreach (string path in ArtLibrary.PropModels)
            {
                string name = System.IO.Path.GetFileName(path);
                var root = new GameObject(name);
                GameObject model = library.Instantiate(path, root.transform);
                Transform near = Find(model, name + "_LOD0", false), far = Find(model, name + "_LOD1", false);
                var group = root.AddComponent<LODGroup>();
                Renderer[] all = root.GetComponentsInChildren<Renderer>();
                bool large = name == "Gantry" || name == "BeachBungalow";
                group.SetLODs(near != null && far != null
                    ? new[] { new LOD(0.22f, new[] { near.GetComponent<Renderer>() }), new LOD(0.012f, new[] { far.GetComponent<Renderer>() }) }
                    : new[] { new LOD(large ? 0.01f : 0.03f, all) });
                group.RecalculateBounds();
                if (name == "NitroPad" || name == "Gazania" || name == "PickupRing")
                    foreach (Renderer renderer in all) renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                props[name] = Store(root, ForgePaths.Environment);
            }
            return props;
        }

        private static Transform Find(GameObject model, string name, bool required = true)
        {
            foreach (Transform child in model.GetComponentsInChildren<Transform>(true))
                if (child.name == name) return child;
            if (required) throw new System.InvalidOperationException($"{model.name} has no part named '{name}'");
            return null;
        }

        private static Transform Child(string name, Transform parent, Vector3 position)
        {
            var child = new GameObject(name).transform;
            child.SetParent(parent, false);
            child.localPosition = position;
            return child;
        }

        private static GameObject Store(GameObject instance, string folder)
        {
            GameObject prefab = PrefabUtility.SaveAsPrefabAsset(instance, $"{folder}/{instance.name}.prefab");
            Object.DestroyImmediate(instance);
            return prefab;
        }
    }
}
