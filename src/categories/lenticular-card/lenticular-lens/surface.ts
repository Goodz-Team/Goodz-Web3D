import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, type Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";

export type Lights = {
  keyDirection: Vector3; violetDirection: Vector3; lampPosition: Vector3; lampRange: number;
  keyPower: Color3; violetPower: Color3; lampPower: Color3;
};

export const lightUniforms = ["keyDirection", "violetDirection", "lampPosition", "keyPower", "violetPower",
    "lampPower", "lampRange", "transparentHost", "probeInfo"];

export function updateLighting(materials: ShaderMaterial[], eye: Vector3, outputLinear: number, lights: Lights) {
  for (const shader of materials) {
    shader.setVector3("eye", eye);
    shader.setFloat("outputLinear", outputLinear);
    shader.setVector3("keyDirection", lights.keyDirection);
    shader.setVector3("violetDirection", lights.violetDirection);
    shader.setVector3("lampPosition", lights.lampPosition);
    shader.setFloat("lampRange", lights.lampRange);
    shader.setColor3("keyPower", lights.keyPower);
    shader.setColor3("violetPower", lights.violetPower);
    shader.setColor3("lampPower", lights.lampPower);
  }
}

export function mountSheet(
  sheet: { mesh: Mesh; shader: ShaderMaterial }, face: AbstractMesh, environment: BaseTexture, probe: Vector4
) {
  sheet.shader.setFloat("transparentHost", sheet.mesh.getScene().clearColor.a === 0 ? 1 : 0);
  sheet.shader.setVector3("probeInfo", new Vector3(probe.x, probe.z, probe.w));
  sheet.shader.setTexture("environment", environment);
  sheet.mesh.parent = face;
  return sheet;
}
