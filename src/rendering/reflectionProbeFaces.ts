type UnityCubeEdge = "left" | "right" | "top" | "bottom";

type UnityCubeSeam = {
  faceA: number;
  edgeA: UnityCubeEdge;
  faceB: number;
  edgeB: UnityCubeEdge;
  reversed?: boolean;
};

const UNITY_CUBE_SEAMS: UnityCubeSeam[] = [
  { faceA: 0, edgeA: "top", faceB: 2, edgeB: "right" },
  { faceA: 0, edgeA: "bottom", faceB: 3, edgeB: "right" },
  { faceA: 0, edgeA: "left", faceB: 4, edgeB: "right" },
  { faceA: 0, edgeA: "right", faceB: 5, edgeB: "left" },
  { faceA: 1, edgeA: "top", faceB: 2, edgeB: "left" },
  { faceA: 1, edgeA: "bottom", faceB: 3, edgeB: "left" },
  { faceA: 1, edgeA: "left", faceB: 5, edgeB: "right" },
  { faceA: 1, edgeA: "right", faceB: 4, edgeB: "left" },
  { faceA: 4, edgeA: "top", faceB: 2, edgeB: "bottom" },
  { faceA: 4, edgeA: "bottom", faceB: 3, edgeB: "top" },
  { faceA: 5, edgeA: "top", faceB: 2, edgeB: "top" },
  { faceA: 5, edgeA: "bottom", faceB: 3, edgeB: "bottom" }
];

export const UNITY_REFLECTION_PROBE_CUBE_FACE_INVERT_Y = {
  Pre_ReflectionProbe_001: true,
  Pre_ReflectionProbe_002: true
} as const;

function flipUnityCubemapFaceY(face: Float32Array, faceSize: number) {
  const rowLength = faceSize * 4;
  const row = new Float32Array(rowLength);

  for (let top = 0; top < Math.floor(faceSize / 2); top += 1) {
    const bottom = faceSize - 1 - top;
    const topOffset = top * rowLength;
    const bottomOffset = bottom * rowLength;
    row.set(face.subarray(topOffset, topOffset + rowLength));
    face.copyWithin(topOffset, bottomOffset, bottomOffset + rowLength);
    face.set(row, bottomOffset);
  }
}

function getUnityCubeEdgeTexel(
  edge: UnityCubeEdge,
  faceSize: number,
  index: number,
  inset: number
) {
  switch (edge) {
    case "left":
      return { x: inset, y: index };
    case "right":
      return { x: faceSize - 1 - inset, y: index };
    case "top":
      return { x: index, y: inset };
    case "bottom":
      return { x: index, y: faceSize - 1 - inset };
  }
}

function blendUnityCubeFaceTexel(
  face: Float32Array,
  faceSize: number,
  x: number,
  y: number,
  rgba: readonly [number, number, number, number],
  weight: number
) {
  const offset = (y * faceSize + x) * 4;
  face[offset] = face[offset] * (1 - weight) + rgba[0] * weight;
  face[offset + 1] = face[offset + 1] * (1 - weight) + rgba[1] * weight;
  face[offset + 2] = face[offset + 2] * (1 - weight) + rgba[2] * weight;
  face[offset + 3] = face[offset + 3] * (1 - weight) + rgba[3] * weight;
}

function applyUnitySeamlessCubemapFixup(
  faces: Float32Array[],
  faceSize: number,
  blendPixels: number
) {
  // Unity hides cubemap atlas seams during sampling; raw WebGL cube uploads need a small edge blend.
  const safeBlendPixels = Math.max(0, Math.min(blendPixels, Math.floor(faceSize / 2)));
  if (safeBlendPixels === 0) {
    return;
  }

  for (const seam of UNITY_CUBE_SEAMS) {
    for (let inset = 0; inset < safeBlendPixels; inset += 1) {
      const weight = 1 - inset / safeBlendPixels;

      for (let index = 0; index < faceSize; index += 1) {
        const otherIndex = seam.reversed ? faceSize - 1 - index : index;
        const texelA = getUnityCubeEdgeTexel(seam.edgeA, faceSize, index, inset);
        const texelB = getUnityCubeEdgeTexel(seam.edgeB, faceSize, otherIndex, inset);
        const faceA = faces[seam.faceA];
        const faceB = faces[seam.faceB];
        const offsetA = (texelA.y * faceSize + texelA.x) * 4;
        const offsetB = (texelB.y * faceSize + texelB.x) * 4;
        const average: [number, number, number, number] = [
          (faceA[offsetA] + faceB[offsetB]) * 0.5,
          (faceA[offsetA + 1] + faceB[offsetB + 1]) * 0.5,
          (faceA[offsetA + 2] + faceB[offsetB + 2]) * 0.5,
          (faceA[offsetA + 3] + faceB[offsetB + 3]) * 0.5
        ];

        blendUnityCubeFaceTexel(faceA, faceSize, texelA.x, texelA.y, average, weight);
        blendUnityCubeFaceTexel(faceB, faceSize, texelB.x, texelB.y, average, weight);
      }
    }
  }
}

export function prepareUnityCubemapFaces(
  faces: Float32Array[],
  faceSize: number,
  invertY: boolean,
  seamBlendPixels: number
) {
  if (invertY) {
    faces.forEach((face) => flipUnityCubemapFaceY(face, faceSize));
  }
  applyUnitySeamlessCubemapFixup(faces, faceSize, seamBlendPixels);
  return {
    faces,
    uploadInvertY: false as const
  };
}
