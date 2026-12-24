import { ACRYLIC_COLOR_FRAGMENT_COMMON } from "./colorCommon";
import { ACRYLIC_PBR_PROBE_FRAGMENT_COMMON } from "./pbrProbe";
import {
  ACRYLIC_SHADOW_VERTEX_ASSIGNMENTS,
  ACRYLIC_SHADOW_VERTEX_DECLARATIONS
} from "./shadow";

function createAcrylicVertexShader({ shadows }: { shadows: boolean }) {
  return `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 tangent;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform float normalFlip;
${shadows ? ACRYLIC_SHADOW_VERTEX_DECLARATIONS : ""}
varying vec2 vUV;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec4 vClipPosition;
mat3 unityNormalMatrix(mat3 objectToWorld) {
  vec3 column0 = objectToWorld[0];
  vec3 column1 = objectToWorld[1];
  vec3 column2 = objectToWorld[2];
  float determinant = dot(column0, cross(column1, column2));
  return mat3(
    cross(column1, column2),
    cross(column2, column0),
    cross(column0, column1)
  ) * (sign(determinant) / max(abs(determinant), 1.0e-8));
}
void main(void) {
  vec4 worldPosition = world * vec4(position, 1.0);
  vec4 clipPosition = worldViewProjection * vec4(position, 1.0);
  mat3 objectToWorld = mat3(world);
  mat3 normalToWorld = unityNormalMatrix(objectToWorld);
  vUV = uv;
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(normalToWorld * normal) * mix(1.0, -1.0, step(0.5, normalFlip));
  vWorldTangent = normalize(objectToWorld * tangent.xyz);
  vWorldBitangent = normalize(cross(vWorldNormal, vWorldTangent) * tangent.w);
  vClipPosition = clipPosition;
${shadows ? ACRYLIC_SHADOW_VERTEX_ASSIGNMENTS : ""}
  gl_Position = clipPosition;
}`;
}

export const ACRYLIC_COMMON_VERTEX_SHADER = createAcrylicVertexShader({ shadows: true });

export const ACRYLIC_REFRACTION_VERTEX_SHADER = createAcrylicVertexShader({ shadows: false });

export const ACRYLIC_REFRACTION_FRAGMENT_COMMON = ACRYLIC_COLOR_FRAGMENT_COMMON;

export const ACRYLIC_LIT_FRAGMENT_COMMON = `
${ACRYLIC_COLOR_FRAGMENT_COMMON}
${ACRYLIC_PBR_PROBE_FRAGMENT_COMMON}`;
