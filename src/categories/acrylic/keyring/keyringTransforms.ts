import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Quaternion } from "@babylonjs/core/Maths/math.vector";

const UNITY_KEYRING_MAIN_RING_MESH_ROTATION_Z_DEGREES = -45;
const UNITY_KEYRING_MAIN_RING_MESH_ROTATION = [
  0,
  0,
  Math.sin(UNITY_KEYRING_MAIN_RING_MESH_ROTATION_Z_DEGREES * Math.PI / 360),
  Math.cos(UNITY_KEYRING_MAIN_RING_MESH_ROTATION_Z_DEGREES * Math.PI / 360)
] as const;

type UnityAcrylicKeyringTransform = {
  unityMeshName: string;
  position: readonly [number, number, number];
  rotation: readonly [number, number, number, number];
  modelRotation?: readonly [number, number, number, number];
  eulerHintDegrees: readonly [number, number, number];
};

const UNITY_ACRYLIC_KEYRING_TRANSFORMS: readonly UnityAcrylicKeyringTransform[] = [
  {
    unityMeshName: "Keyring_001",
    position: [0, 0.43211913, 0],
    rotation: [0, 0, 0, 1],
    // 来源是 MeshFilter 指向的 Mod_Keyring_001.fbx / Keyring_001 网格预览缺口方向；
    // 这不是 prefab Transform，只补 mesh-space 平面内旋转，不改变主环平面姿态。
    modelRotation: UNITY_KEYRING_MAIN_RING_MESH_ROTATION,
    eulerHintDegrees: [4.2923493, 2.522389, -5.396322]
  },
  {
    unityMeshName: "Keyring_001_001",
    position: [0.0010424805, 0.28192672, 0.0005109954],
    rotation: [-0.005603233, -0.7115963, -0.017020382, 0.7023601],
    eulerHintDegrees: [180, 90, 180]
  },
  {
    unityMeshName: "Keyring_001_002",
    position: [0.0007128906, 0.22158462, 0.00036678315],
    rotation: [-0.0005247608, -0.9995841, -0.011423306, -0.026476266],
    eulerHintDegrees: [0, -180, 0]
  },
  {
    unityMeshName: "Keyring_001_003",
    position: [0.00060058595, 0.16144577, 0.00041115045],
    rotation: [-0.008279856, -0.73986936, -0.013412967, 0.6725659],
    eulerHintDegrees: [0, 90, 0]
  },
  {
    unityMeshName: "Keyring_001_004",
    position: [0.00037597655, 0.10102859, -0.00010743379],
    rotation: [-0.008535275, -0.08243772, -0.0042736474, 0.9965505],
    eulerHintDegrees: [0, 0, 0]
  },
  {
    unityMeshName: "Keyring_001_005",
    position: [0.0000045100032, 0.04016137, -0.00000011946159],
    rotation: [0.053846117, 0.6759323, 0.049584523, 0.7333195],
    eulerHintDegrees: [0, 90, 0]
  }
] as const;

function matchesKeyringMeshName(meshName: string, unityMeshName: string) {
  const normalizedMeshName = meshName.toLowerCase();
  const normalizedUnityName = unityMeshName.toLowerCase();

  return normalizedMeshName === normalizedUnityName ||
    normalizedMeshName.startsWith(`${normalizedUnityName}.`);
}

export function applyUnityAcrylicKeyringTransforms(meshes: readonly AbstractMesh[]) {
  const transformedMeshNames: string[] = [];

  meshes.forEach((mesh) => {
    const transform = UNITY_ACRYLIC_KEYRING_TRANSFORMS.find(({ unityMeshName }) =>
      matchesKeyringMeshName(mesh.name, unityMeshName)
    );

    if (!transform) {
      return;
    }

    const [positionX, positionY, positionZ] = transform.position;
    const [rotationX, rotationY, rotationZ, rotationW] = transform.rotation;
    const sceneRotation = new Quaternion(rotationX, rotationY, rotationZ, rotationW).normalize();
    const modelRotation = transform.modelRotation
      ? new Quaternion(
        transform.modelRotation[0],
        transform.modelRotation[1],
        transform.modelRotation[2],
        transform.modelRotation[3]
      ).normalize()
      : Quaternion.Identity();
    mesh.position.set(positionX, positionY, positionZ);
    mesh.rotationQuaternion = sceneRotation.multiply(modelRotation).normalize();
    mesh.rotation.setAll(0);
    mesh.scaling.setAll(1);
    mesh.computeWorldMatrix(true);
    transformedMeshNames.push(mesh.name);
  });

  return transformedMeshNames;
}
