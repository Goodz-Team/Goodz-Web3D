import { Matrix, Vector2 } from "@babylonjs/core/Maths/math.vector";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { UnityCardBagShadowBinding, UnityCardBagShadowLightBinding } from "./unityShadows";

const SHADOW_IDENTITY_MATRIX = Matrix.Identity();
const SHADOW_DISABLED_VECTOR = new Vector2(1, 1);

const UNITY_SHADOW_MATERIAL_LIGHTS = [
  { bindingName: "key", uniformPrefix: "directionalKey" },
  { bindingName: "violet", uniformPrefix: "directionalViolet" }
] as const;

type UnityShadowMaterialPrefix = (typeof UNITY_SHADOW_MATERIAL_LIGHTS)[number]["uniformPrefix"];

function shadowVertexUniformName(prefix: UnityShadowMaterialPrefix) {
  return `${prefix}ShadowMatrix`;
}

function shadowFragmentUniformNames(prefix: UnityShadowMaterialPrefix) {
  return [
    `${prefix}ShadowDepthValues`,
    `${prefix}ShadowTexelSize`,
    `${prefix}ShadowBias`,
    `${prefix}ShadowSoftness`,
    `${prefix}ShadowMinimumVisibility`,
    `${prefix}ShadowStrength`,
    `${prefix}ShadowDepthIsFloat`
  ];
}

function shadowSamplerName(prefix: UnityShadowMaterialPrefix) {
  return `${prefix}ShadowTex`;
}

export const UNITY_SHADOW_VERTEX_UNIFORMS = [
  shadowVertexUniformName("directionalKey"),
  shadowVertexUniformName("directionalViolet")
] as const;

export const UNITY_SHADOW_FRAGMENT_UNIFORMS = [
  ...shadowFragmentUniformNames("directionalKey"),
  ...shadowFragmentUniformNames("directionalViolet"),
  "receiveShadows"
] as const;

export const UNITY_SHADOW_SHADER_UNIFORMS = [
  ...UNITY_SHADOW_VERTEX_UNIFORMS,
  ...UNITY_SHADOW_FRAGMENT_UNIFORMS
] as const;

export const UNITY_SHADOW_SHADER_SAMPLERS = [
  shadowSamplerName("directionalKey"),
  shadowSamplerName("directionalViolet")
] as const;

function applyUnityShadowLightUniforms(
  material: ShaderMaterial,
  prefix: UnityShadowMaterialPrefix,
  shadow: UnityCardBagShadowLightBinding | undefined,
  fallbackTexture: Texture,
  shadowsEnabled: boolean
) {
  const enabled = Boolean(shadowsEnabled && shadow?.enabled && shadow.texture);

  material.setMatrix(`${prefix}ShadowMatrix`, enabled && shadow ? shadow.getTransformMatrix() : SHADOW_IDENTITY_MATRIX);
  material.setTexture(`${prefix}ShadowTex`, enabled && shadow?.texture ? shadow.texture : fallbackTexture);
  material.setVector2(`${prefix}ShadowDepthValues`, shadow?.depthValues ?? SHADOW_DISABLED_VECTOR);
  material.setVector2(`${prefix}ShadowTexelSize`, shadow?.texelSize ?? SHADOW_DISABLED_VECTOR);
  material.setFloat(`${prefix}ShadowBias`, enabled && shadow ? shadow.receiverBias : 0);
  material.setFloat(`${prefix}ShadowSoftness`, enabled && shadow ? shadow.softnessTexels : 0);
  material.setFloat(`${prefix}ShadowMinimumVisibility`, enabled && shadow ? shadow.minimumVisibility : 1);
  material.setFloat(`${prefix}ShadowStrength`, enabled && shadow ? shadow.strength : 0);
  material.setFloat(`${prefix}ShadowDepthIsFloat`, enabled && shadow?.depthIsFloat ? 1 : 0);
}

export function applyUnityShadowMaterialUniforms(
  material: ShaderMaterial,
  shadows: UnityCardBagShadowBinding | undefined,
  fallbackTexture: Texture
) {
  const shadowsEnabled = Boolean(shadows?.enabled);

  material.setFloat("receiveShadows", shadowsEnabled ? 1 : 0);
  UNITY_SHADOW_MATERIAL_LIGHTS.forEach(({ bindingName, uniformPrefix }) => {
    applyUnityShadowLightUniforms(material, uniformPrefix, shadows?.[bindingName], fallbackTexture, shadowsEnabled);
  });
}
