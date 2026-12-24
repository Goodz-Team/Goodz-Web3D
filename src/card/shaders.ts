import { Effect } from "@babylonjs/core/Materials/effect";

// LYP_FX/Card shader port (Forward Pass, 24 fragment stages).
//
// IMPORTANT: Card.shader is `UniversalMaterialType=Unlit`. There is no scene
// lighting term anywhere in this shader — every "lighting" effect is faked
// with cubemap reflections, ramps, and Fresnel. Do NOT add direct lighting
// terms here. If you need that look, change parameters, not the shader.
//
// Step 4 implements Stages 1, 2, and 24 (and the supporting TBN at 5). The
// remaining stages are no-ops (constants set to 0 by the material system) so
// the shader compiles and renders the main texture. Steps 5-7 fill in the
// rest.

export function registerUnityCardMaterialShaders() {
  // Always re-register to pick up shader edits (Vite HMR doesn't invalidate Effect.ShadersStore).
  delete Effect.ShadersStore["unityCardVertexShader"];
  delete Effect.ShadersStore["unityCardFragmentShader"];

  Effect.ShadersStore["unityCardVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 tangent;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldInverse;
uniform mat4 worldViewProjection;
uniform mat4 view;
uniform mat4 cardWorldMatrix;
uniform vec3 cameraPosition;
uniform float normalOffset;
varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec3 vWorldPosition;
varying vec3 vRawTangent;
varying vec4 vDebugMatCol01; // world matrix columns 0-1 (xy of each)
varying vec4 vDebugMatCol2P; // world matrix column 2 (xy) + position (xz)
varying vec4 vDebugWVPDiag; // worldViewProjection diagonal (00,11,22,33)
varying vec3 vRawPosition;
varying vec3 vAttrNormal;
varying vec4 vAttrTangent;
varying vec3 vObjSpaceViewDir;
varying vec3 vWorldCol0;
varying vec3 vWorldCol1;
varying vec3 vWorldCol2;
varying float vWorldHandedness;
void main(void) {
  vUV = uv;
  vRawTangent = tangent.xyz;
  vRawPosition = position;
  vAttrNormal = normal;
  vAttrTangent = tangent;
  vec3 displaced = position + normal * normalOffset;
  vec4 worldPosition = world * vec4(displaced, 1.0);
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(world) * normal);
  vWorldTangent = normalize(mat3(world) * tangent.xyz);
  vWorldBitangent = normalize(cross(vWorldNormal, vWorldTangent) * tangent.w);
  // Sign of the world matrix determinant: -1 when __root__ Z-flip is present, +1 otherwise.
  vWorldHandedness = determinant(mat3(world)) < 0.0 ? -1.0 : 1.0;
  // Object-space view direction  --  matches Unity's mul(ObjectToWorldMatrix, float4(ase_viewDirWS, 0)).
  // We compute this by transforming the world-space view direction through the
  // inverse-transpose of the world matrix (which is what mat3(world) gives us in
  // column-major GLSL for the TBN). This produces the same value range as Unity's
  // object-space projection, ensuring the correct number of ramp bands.
  vec3 viewDirWS = normalize(cameraPosition - worldPosition.xyz);
  // Use the TBN basis (world matrix columns) to transform: this gives the same
  // result as mul(ObjectToWorld, viewDir) in Unity because the columns of the
  // world matrix ARE the object-space axes expressed in world space.
  vObjSpaceViewDir = vec3(
    dot(viewDirWS, vec3(world[0][0], world[0][1], world[0][2])),
    dot(viewDirWS, vec3(world[1][0], world[1][1], world[1][2])),
    dot(viewDirWS, vec3(world[2][0], world[2][1], world[2][2]))
  );
  vDebugMatCol01 = vec4(world[0][0], world[0][1], world[1][0], world[1][1]);
  vDebugMatCol2P = vec4(world[2][0], world[2][1], worldPosition.x, worldPosition.z);
  vDebugWVPDiag = vec4(worldViewProjection[0][0], worldViewProjection[1][1], worldViewProjection[2][2], worldViewProjection[3][2]);
  // Pass unscaled world matrix columns for LightRamp tangent-space projection.
  // Unity's mul(ObjectToWorldMatrix, viewDir) uses the full column magnitudes
  // (which include object scale), whereas normalized tangent/bitangent lose that scale.
  vWorldCol0 = vec3(world[0][0], world[0][1], world[0][2]);
  vWorldCol1 = vec3(world[1][0], world[1][1], world[1][2]);
  vWorldCol2 = vec3(world[2][0], world[2][1], world[2][2]);
  gl_Position = worldViewProjection * vec4(displaced, 1.0);
}`;

  Effect.ShadersStore["unityCardFragmentShader"] = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
varying vec3 vWorldPosition;
varying vec3 vRawTangent;
varying float vWorldHandedness;
varying vec4 vDebugMatCol01;
varying vec4 vDebugMatCol2P;
varying vec4 vDebugWVPDiag;
varying vec3 vRawPosition;
varying vec3 vAttrNormal;
varying vec4 vAttrTangent;
varying vec3 vObjSpaceViewDir;
varying vec3 vWorldCol0;
varying vec3 vWorldCol1;
varying vec3 vWorldCol2;

// Samplers  --  TextureArray (7 merged textures) + remaining independent samplers
uniform highp sampler2DArray cardTexArray;
uniform sampler2D laserDistortTex;
uniform sampler2D coatingDistortTex;
uniform sampler2D lightRampTex;
uniform sampler2D glossOilDistortTex;
uniform sampler2D normalMap;
uniform samplerCube laserTex;
uniform sampler2D laserTex02Ramp;
uniform sampler2D glossOilMaskTex;
uniform sampler2D coatingMaskTex;
uniform sampler2D hotStampingDistortTex;
uniform samplerCube hotStampingCubeMap;
uniform sampler2D refPatternNormal;
uniform sampler2D refPatternMaskTex;

// Globals
uniform mat4 world;
uniform mat4 worldInverse;
uniform mat4 cardWorldMatrix;
uniform mat4 worldViewProjection;
uniform mat4 view;
uniform vec3 cameraPosition;
uniform float outputLinear;
uniform float _debugMode;

// Stage 1  --  Main + HotStamping reservation
uniform vec3 mainColor;
uniform vec4 mainTexST;
uniform vec4 hotStampingMaskTexST;
uniform float hotStampingEnabled;

// Stage 2  --  Laser-area main modulation
uniform vec4 laserMaskTexST;
uniform float laserMainLerp;

// Stage 3  --  Laser cubemap rotation
uniform float laserCubeRotator;

// Stage 4  --  Laser surface normal
uniform vec4 laserNormalMapST;
uniform float laserNormalPower;

// Stage 6  --  Laser distortion
uniform vec4 laserDistortTexST;
uniform vec4 coatingDistortTexST;
uniform float coatingDistortScale;
uniform float laserDistortCoating;
uniform float laserDistortScale;

// Stage 7  --  RefPattern parallax foil
uniform float refPatternEnabled;
uniform vec4 refPatternNormalST;
uniform vec4 refPatternMaskTexST;
uniform float refPatternNormalPower;
uniform vec3 refPatternRotationAxis;
uniform vec3 refPatternPoint;
uniform float refPatternRotator;
uniform float refPatternCycle;
uniform float refPatternSmooth;
uniform float refPatternLaserPower;
uniform float refPatternPower;

// Stage 8  --  LightRamp UV
uniform vec2 lightRampPivot;
uniform float rampAngle;
uniform float lightRampScale;

// Stage 9  --  Surface normal
uniform vec4 normalMapST;
uniform float normalPower;

// Stage 10/18  --  LightRamp + GlossOil distort feed
uniform vec4 glossOilDistortTexST;
uniform float glossOilDistortScale;
uniform vec4 lightRampTexST;
uniform float defaultDistortScaleGloss;

// Stage 11  --  Dual Fresnel
uniform float fresnelEnabled;
uniform float fresnelRange;
uniform float fresnelRangeSub;
uniform float fresnelPower;
uniform float fresnelSoft;
uniform float fresnelSoftSub;

// Stage 12  --  RefPattern x LightRamp x Fresnel
uniform float refPatternLightLerp;

// Stages 14-17  --  Laser sat/contrast/02 ramp/blend
uniform float laserSaturation;
uniform float laserContrast;
uniform vec4 laserTex02RampST;
uniform vec2 laserRampPivot;
uniform float laserRampScale;
uniform float laserPower;
uniform vec3 laserColor;
uniform vec3 laserColor02;
uniform float laserTex02Lerp;

// Stage 19/20  --  Laser x DefaultRamp + custom multiply
uniform float laserLightLerp;
uniform float laserLerp;

// Stage 21  --  Multi-effect summation
uniform vec3 lightColor;
uniform float glossOilEnabled;
uniform vec4 glossOilMaskTexST;
uniform float glossOilPower;
uniform float coatingEnabled;
uniform vec4 coatingMaskTexST;
uniform float coatingPower;
uniform vec4 hotStampingDistortTexST;
uniform float hotStampingDistortScale;
uniform float hotStampingPower;
uniform vec3 hotStampingColor;
uniform float defaultLightPower;
uniform float allLightPower;
uniform float lightMainLerp;

// Stage 22-23  --  HotStamping cubemap reflection
uniform vec3 hotStampingCubeColor;
uniform float hotStampingCubePower;
uniform float hotStampingCubeSaturation;
uniform float hotStampingCubeContrast;
uniform float hotStampingCubeNormalPower;
uniform float hotStampingCubeLightLerp;

// ----------------------------------------------------------------------------
// Utilities
// ----------------------------------------------------------------------------

vec3 srgbToLinear(vec3 srgb) {
  return mix(srgb / 12.92, pow((srgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, srgb));
}

vec3 linearToSrgb(vec3 linear) {
  return mix(linear * 12.92, 1.055 * pow(linear, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, linear));
}

// Card.shader's UnpackNormalScale equivalent for RGB-encoded normals.
// _NormalMap textures are imported as Default in Unity (RGB), so we treat the
// fetched texel as straight x/y normal.
vec3 unpackNormalScale(vec4 tex, float scale) {
  vec3 packed = tex.xyz * 2.0 - 1.0;
  packed.xy *= scale;
  packed.z = sqrt(max(1.0 - dot(packed.xy, packed.xy), 0.0));
  packed.z = mix(1.0, packed.z, clamp(scale, 0.0, 1.0));
  return packed;
}

// ASE-style row-major TBN multiply: worldN = mul(tangentN, TBN).
// (Stage 5 in Card.shader  --  used by Stages 4/7/9/22.)
vec3 tangentToWorldNormal(vec3 tangentNormal, vec3 wT, vec3 wB, vec3 wN) {
  return normalize(
    vec3(
      dot(vec3(wT.x, wB.x, wN.x), tangentNormal),
      dot(vec3(wT.y, wB.y, wN.y), tangentNormal),
      dot(vec3(wT.z, wB.z, wN.z), tangentNormal)
    )
  );
}

vec2 applyST(vec2 uv, vec4 st) {
  return uv * st.xy + st.zw;
}

const float PI = 3.14159265;

// TextureArray layer indices (must match CARD_TEX_ARRAY_LAYERS in constants.ts)
#define LAYER_MAIN 0
#define LAYER_NORMAL 1
#define LAYER_LASER_NORMAL 2
#define LAYER_LASER_MASK 3
#define LAYER_GLOSS_OIL_MASK 4
#define LAYER_COATING_MASK 5
#define LAYER_HOT_STAMPING_MASK 6

// Sample a specific layer from the card texture array.
// Uses if-chain with constant layer indices  --  GPU branch predictor handles this
// efficiently since all branches sample the same UV (only the float layer differs).
vec4 sampleCardTex(vec2 uv, int layer) {
  if (layer == 0) return texture(cardTexArray, vec3(uv, 0.0));
  if (layer == 1) return texture(cardTexArray, vec3(uv, 1.0));
  if (layer == 2) return texture(cardTexArray, vec3(uv, 2.0));
  if (layer == 3) return texture(cardTexArray, vec3(uv, 3.0));
  if (layer == 4) return texture(cardTexArray, vec3(uv, 4.0));
  if (layer == 5) return texture(cardTexArray, vec3(uv, 5.0));
  return texture(cardTexArray, vec3(uv, 6.0));
}

// ----------------------------------------------------------------------------
// Fragment
// ----------------------------------------------------------------------------

void main(void) {
  vec3 worldNormal = normalize(vWorldNormal);
  vec3 worldTangent = normalize(vWorldTangent);
  vec3 worldBitangent = normalize(vWorldBitangent);
  // Unity bitangent convention: cross(N,T)*tangentW * unity_WorldTransformParams.w.
  // Unity's unity_WorldTransformParams.w equals the sign of det(ObjectToWorld).
  // Babylon's mat3(world)*cross(N,T)*tangent.w produces det * (world*bitangentObj),
  // so multiply by vWorldHandedness (= sign(det)) to recover world*bitangentObj.
  // NOTE: a fixed Y-flip only works when the bitangent is parallel to the Y axis;
  // after arbitrary rotation the whole vector must be scaled by handedness.
  vec3 unityBitangent = worldBitangent * vWorldHandedness;
  vec3 viewDirWS = normalize(cameraPosition - vWorldPosition);

  // Stage 1  --  Main texture sample + HotStamping area reservation.
  vec2 mainUV = applyST(vUV, mainTexST);
  vec3 mainBase = srgbToLinear(sampleCardTex(mainUV, LAYER_MAIN).rgb);

  vec2 hotStampingMaskUV = applyST(vUV, hotStampingMaskTexST);
  // Unity _HotStampingMaskTex is sRGB; gammaSpace=false disables GPU auto-decode,
  // so manually decode here (matching CardBag: srgbToLinear on maskTex).
  float hotStampingMask = srgbToLinear(vec3(sampleCardTex(hotStampingMaskUV, LAYER_HOT_STAMPING_MASK).r)).r;
  // \`temp_output_374_0\` in Card.shader: subtract hot-stamping area when enabled.
  vec3 mainAfterHotStamp = mainBase * (1.0 - (hotStampingEnabled > 0.5 ? hotStampingMask : 0.0));

  // Stage 2  --  Laser-area main modulation. (\`lerpResult460\` in Card.shader.)
  // _LaserMainLerp 0 = no modulation, 1 = main color zeroed inside laser mask.
  vec2 laserMaskUV = applyST(vUV, laserMaskTexST);
  // Unity samples _LaserMaskTex as an sRGB texture in a Linear project, so
  // SAMPLE_TEXTURE2D returns a linear value before Card.shader uses .r.
  float laserMaskR = srgbToLinear(vec3(sampleCardTex(laserMaskUV, LAYER_LASER_MASK).r)).r;
  vec3 mainLaserModulated = mix(mainAfterHotStamp, mainAfterHotStamp * laserMaskR, laserMainLerp);

  // ----- Laser stack (Stages 3, 4, 6, 13-17) -----
  // Card.shader.md §4.2 walks through these stages line-by-line.

  // Stage 4  --  Laser surface normal in tangent space, then to world.
  // (\`unpack91\` and \`worldNormal606\` in Card.shader.)
  vec2 laserNormalUV = applyST(vUV, laserNormalMapST);
  vec3 laserNormalTS = unpackNormalScale(sampleCardTex(laserNormalUV, LAYER_LASER_NORMAL), laserNormalPower);
  vec3 laserWorldNormal = tangentToWorldNormal(laserNormalTS, worldTangent, unityBitangent, worldNormal);

  // Stage 3  --  Laser cubemap rotation matrix. \`_LaserCubeRotator\` is in
  // degrees. Card.shader builds a 3-row matrix where the Y row is fudged for
  // ortho cameras; under perspective Y stays as (0,1,0) which is what we
  // emit here.
  float laserAngleRad = radians(laserCubeRotator);
  float laserCosA = cos(laserAngleRad);
  float laserSinA = sin(laserAngleRad);
  // Rows of the rotation matrix used as (X, Y, Z) below.
  vec3 laserRotX = vec3(laserCosA, 0.0, -laserSinA);
  vec3 laserRotY = vec3(0.0, 1.0, 0.0);
  vec3 laserRotZ = vec3(laserSinA, 0.0, laserCosA);
  vec3 laserReflectVec = reflect(-viewDirWS, laserWorldNormal);
  vec3 laserCubeDir = vec3(
    dot(laserRotX, laserReflectVec),
    dot(laserRotY, laserReflectVec),
    dot(laserRotZ, laserReflectVec)
  );

  // ----- RefPattern + LightRamp + NormalMap + Fresnel (Stages 7-12) -----
  // These run before the laser cubemap sample so they can be fed into
  // Stage 13 (refPatternValue offsets the cube UV) and Stages 16/18/21/23.

  // Stage 7  --  RefPattern parallax foil (Card.shader.md §4.2 Stage 7).
  // Rodrigues rotation of a "point" in tangent space driven by view angle.
  // Two outputs: refPatternValue (laser cubemap UV offset) and
  // refPatternLightStackValue (additive light contribution in Stage 21).
  float refPatternValue = 0.0;
  float refPatternLightStackValue = 0.0;
  // Debug scratch values for RefPattern visualization.
  float dbgRefPatternMaskR = 0.0;
  float dbgSmoothstep545 = 0.0;
  float dbgDotResult541 = 0.0;
  vec3 dbgRefPatternWorldN = vec3(0.0);
  if (refPatternEnabled > 0.5) {
    vec2 refPatternNormalUV = applyST(vUV, refPatternNormalST);
    vec3 refPatternNormalTS = unpackNormalScale(
      texture2D(refPatternNormal, refPatternNormalUV), refPatternNormalPower);
    // Match Unity NormalMap/DXT5nm green-channel direction used by UnpackNormalScale.
    refPatternNormalTS.y = -refPatternNormalTS.y;
    dbgRefPatternWorldN = tangentToWorldNormal(
      refPatternNormalTS, worldTangent, unityBitangent, worldNormal);
    // 7b: view direction in tangent space for N·V parallax term.
    vec3 ase_tanToWorld0 = vec3(worldTangent.x, unityBitangent.x, worldNormal.x);
    vec3 ase_tanToWorld1 = vec3(worldTangent.y, unityBitangent.y, worldNormal.y);
    vec3 ase_tanToWorld2 = vec3(worldTangent.z, unityBitangent.z, worldNormal.z);
    vec3 ase_viewDirTS = normalize(vec3(
      dot(ase_tanToWorld0, viewDirWS),
      dot(ase_tanToWorld1, viewDirWS),
      dot(ase_tanToWorld2, viewDirWS)));
    // 7b-c: Unity Card.shader uses the geometric world normal (ase_worldNormal)
    // for the view-driven cycle term, NOT the refPatternNormalTS perturbation.
    float dotResult550 = dot(ase_viewDirTS, worldNormal);
    // 7c: rotation angle with view-driven cycle.
    // Unity: mul(UNITY_MATRIX_V, float4(worldNormal, 0)).xyz  --  view-space normal
    vec3 worldToViewDir551 = mat3(view) * worldNormal;
    float refPatternAngle = (refPatternRotator + refPatternCycle * (1.0 - dotResult550) * worldToViewDir551.x) * PI;
    // 7d: Rodrigues rotation.
    float cp = cos(refPatternAngle);
    float sp = sin(refPatternAngle);
    vec3 axis = normalize(refPatternRotationAxis);
    vec3 rotatedPoint = refPatternPoint * cp + cross(axis, refPatternPoint) * sp + axis * dot(axis, refPatternPoint) * (1.0 - cp);
    // 7e: circular mask via dot² + smoothstep.
    dbgDotResult541 = dot(dbgRefPatternWorldN, rotatedPoint);
    float d2 = dbgDotResult541 * dbgDotResult541;
    dbgSmoothstep545 = smoothstep(refPatternSmooth * 9.99, 10.0, d2);
    // Sample RefPattern mask texture.
    vec2 refPatternMaskUV = applyST(vUV, refPatternMaskTexST);
    dbgRefPatternMaskR = texture2D(refPatternMaskTex, refPatternMaskUV).r;
    // Laser-feed path (Unity line 704): fed into laser cubemap UV via Stage 12.
    refPatternValue = dbgSmoothstep545 * refPatternLaserPower * dbgRefPatternMaskR;
    // Light-stack path (Unity lines 755-757): additive light in Stage 21.
    refPatternLightStackValue = dbgSmoothstep545 * refPatternPower * dbgRefPatternMaskR;
  }

  // Stage 8  --  LightRamp triangle-wave UV.
  // Unity Card.shader exact code (lines 707 / 711):
  //   half3 objToWorldDir159 = mul(GetObjectToWorldMatrix(), float4(ase_viewDirWS,0)).xyz;
  //   half2 rotator160 = mul(objToWorldDir159.xy - _LightRampPivot,
  //                          float2x2(cos160,-sin160,sin160,cos160)) + _LightRampPivot;
  // The world columns are normalized so the ramp sweep rate depends only on the
  // view direction, not on the runtime import scale (0.01).
  //
  // Babylon's glTF __root__ node applies a Z=-1 scale, making worldCol2.z
  // negative.  When the model rotates, X/Y columns pick up a Z component via
  // the negative Z column, flipping the ramp sweep vs Unity.  Reflect Z back
  // to match Unity's GetObjectToWorldMatrix() when det<0.
  float lrZFix = (vWorldHandedness < 0.0) ? -1.0 : 1.0;
  vec3 lrCol0 = normalize(vec3(vWorldCol0.x, vWorldCol0.y, vWorldCol0.z * lrZFix));
  vec3 lrCol1 = normalize(vec3(vWorldCol1.x, vWorldCol1.y, vWorldCol1.z * lrZFix));
  float objToWorldDir159x = dot(viewDirWS, lrCol0);
  float objToWorldDir159y = dot(viewDirWS, lrCol1);
  float angleRad8 = radians(rampAngle);
  float cosR8 = cos(angleRad8);
  float sinR8 = sin(angleRad8);
  float rotatorX = (objToWorldDir159x - lightRampPivot.x) * cosR8
    + (objToWorldDir159y - lightRampPivot.y) * sinR8 + lightRampPivot.x;
  float triWave = abs(fract(rotatorX) * 2.0 - 1.0);
  // Unity temp_output_198_0 = clampResult195 * _LightRampScale.
  // This is the base for ALL ramp UVs  --  each effect adds its own distort + normal.
  float baseRampUV_x = clamp(triWave, 0.01, 0.99) * lightRampScale;

  // Stage 9  --  Main surface normal (_NormalMap x _NormalPower).
  vec2 normalMapUV = applyST(vUV, normalMapST);
  vec3 mainNormalTS = unpackNormalScale(sampleCardTex(normalMapUV, LAYER_NORMAL), normalPower);
  vec3 mainWorldNormal = tangentToWorldNormal(mainNormalTS, worldTangent, unityBitangent, worldNormal);

  // Face-forward correction (Unity ase_vface equivalent): ensure the perturbed
  // normal points into the same hemisphere as the geometric normal.  Without
  // this, a negative _NormalPower can flip the normal away from the camera,
  // inverting the Fresnel relationship (center becomes bright, edges dark).
  if (dot(mainWorldNormal, worldNormal) < 0.0) {
    mainWorldNormal = -mainWorldNormal;
  }

  // Stage 10  --  LightRamp sample with gloss oil distort + normal map offset.
  // Unity: tex2DNode178 = SAMPLE_TEXTURE2D(_LightRampTex, ..., (temp_output_198_0 + (tex2DNode201.r - 0.25) * _GlossOilDistortScale + tex2DNode293).xy)
  // temp_output_198_0 = baseRampUV_x (already scaled by lightRampScale)
  vec2 glossOilDistortUV = applyST(vUV, glossOilDistortTexST);
  // Unity _GlossOilDistortTex is sRGB; gammaSpace=false disables GPU auto-decode.
  float glossOilDistortR = srgbToLinear(vec3(texture2D(glossOilDistortTex, glossOilDistortUV).r)).r;
  vec2 lightRampUV = applyST(
    vec2(baseRampUV_x + (glossOilDistortR - 0.25) * glossOilDistortScale + mainNormalTS.x,
         mainNormalTS.y),
    lightRampTexST);
  // Unity _LightRampTex is sRGB; gammaSpace=false disables GPU auto-decode.
  vec3 lightRampRGB = srgbToLinear(texture2D(lightRampTex, lightRampUV).rgb);
  float lightRamp = lightRampRGB.r;

  // Stage 11  --  Dual Fresnel.
  // Unity uses the geometric world normal (ase_worldNormal, unperturbed by normal map)
  // for Fresnel, not the perturbed mainWorldNormal. This produces a smoother,
  // more stable edge glow that doesn't follow surface detail.
  float ndotv11 = max(dot(worldNormal, viewDirWS), 0.001);
  float fresnelDiff = (fresnelRange + fresnelPower * pow(max(1.0 - ndotv11, 0.0001), fresnelSoft))
    - (fresnelRangeSub + fresnelPower * pow(max(1.0 - ndotv11, 0.0001), fresnelSoftSub));
  float fresnelMask = (fresnelEnabled > 0.5) ? clamp(fresnelDiff, 0.0, 1.0) : 1.0;

  // Stage 12  --  RefPattern x LightRamp x Fresnel.
  float refPatternModulated = mix(refPatternValue, refPatternValue * lightRamp * fresnelMask, refPatternLightLerp);

  // Sample coatingMaskR early  --  needed by Stage 6 distortion logic.
  vec2 coatingMaskUV = applyST(vUV, coatingMaskTexST);
  // Unity _CoatingMaskTex is sRGB; gammaSpace=false disables GPU auto-decode.
  float coatingMaskR = srgbToLinear(vec3(sampleCardTex(coatingMaskUV, LAYER_COATING_MASK).r)).r;

  // Stage 6  --  Laser & Coating distortion.
  // Unity line 683-686: lerp(laserDistort.r, coatingDistort.r * coatingDistortScale, 0.5)
  // When _LaserDistortCoating=1: (blend * coatingMask.r - 0.25) * laserDistortScale
  // When _LaserDistortCoating=0: (laserDistort.r - 0.25) * laserDistortScale
  // Unity _LaserDistortTex / _CoatingDistortTex are sRGB; gammaSpace=false disables GPU auto-decode.
  vec2 laserDistortUV = applyST(vUV, laserDistortTexST);
  float laserDistortBase = srgbToLinear(vec3(texture2D(laserDistortTex, laserDistortUV).r)).r;
  vec2 coatingDistortUV = applyST(vUV, coatingDistortTexST);
  float coatingDistortBase = srgbToLinear(vec3(texture2D(coatingDistortTex, coatingDistortUV).r)).r;
  float laserDistortRaw = laserDistortCoating > 0.5
    ? mix(laserDistortBase, coatingDistortBase * coatingDistortScale, 0.5) * coatingMaskR
    : laserDistortBase;
  float laserDistortAmt = (laserDistortRaw - 0.25) * laserDistortScale;

  // Stage 13  --  Sample the primary laser cubemap.
  // The cross-layout PNG was generated from a Unity-convention equirect source.
  // Babylon's textureCube negates (x,z) internally for WebGL cubemap convention,
  // so negate (x,z) here to keep the sampled face aligned with Unity.
  vec3 rawLaserCubeDir = normalize(laserCubeDir + vec3(laserDistortAmt) + vec3(refPatternModulated));
  vec3 laserCubeSampleDir = vec3(-rawLaserCubeDir.x, rawLaserCubeDir.y, -rawLaserCubeDir.z);
  vec3 laserCubeColor = textureCube(laserTex, laserCubeSampleDir).rgb;

  // Stage 14  --  Laser saturation (Rec.709).
  vec3 rec709 = vec3(0.2126729, 0.7151522, 0.072175);
  float laserLum = dot(laserCubeColor, rec709);
  vec3 laserSaturated = mix(vec3(laserLum), laserCubeColor, laserSaturation);

  // Stage 15  --  Laser contrast against (1 - mask). \`_LaserMaskContrast\` is
  // re-using \`_LaserContrast\` here since 5_YueBo only has the primary
  // contrast knob exposed.
  float laserMaskContrast = pow(abs(1.0 - laserMaskR), laserContrast);

  // Stage 16  --  Laser Tex02 (2D ramp).
  // Unity Card.shader exact code (line 742):
  //   half2 rotator330 = mul(objToWorldDir159.xy - _LaserRampPivot,
  //                          float2x2(cos330,-sin330,sin330,cos330)) + _LaserRampPivot;
  float laserRotatorX = (objToWorldDir159x - laserRampPivot.x) * cosR8
    + (objToWorldDir159y - laserRampPivot.y) * sinR8 + laserRampPivot.x;
  float laserTriWave = abs(fract(laserRotatorX) * 2.0 - 1.0);
  float laserClampResult = clamp(laserTriWave, 0.01, 0.99);
  vec2 laserTex02UVRaw = vec2(
    laserNormalTS.x + laserDistortAmt + laserClampResult * laserRampScale + refPatternModulated + laserRampPivot.x,
    laserNormalTS.y + laserRampPivot.y
  );
  vec2 laserRampUV = applyST(laserTex02UVRaw, laserTex02RampST);
  vec3 laserRampColor = texture2D(laserTex02Ramp, laserRampUV).rgb;

  // Stage 17  --  Two-layer blend.
  // Unity line 746: both layers use _LaserColor (no separate _LaserColor02 in Card.shader).
  //   layer1 = saturate(saturated) * _LaserPower * laserMaskContrast * _LaserColor
  //   layer2 = _LaserColor * saturate(rampColor) * _LaserPower * laserMaskContrast
  //   final  = mix(layer1, layer2, _LaserTex02Lerp)
  vec3 laserLayer1 = clamp(laserSaturated, 0.0, 1.0)
    * laserPower
    * laserMaskContrast
    * laserColor;
  vec3 laserLayer2 = laserColor
    * clamp(laserRampColor, 0.0, 1.0)
    * laserPower
    * laserMaskContrast;
  vec3 laserContribution = mix(laserLayer1, laserLayer2, laserTex02Lerp);

  // Stage 18  --  Default light ramp with _DefaultDistortScaleGloss.
  // Unity: tex2DNode304 = SAMPLE(_LightRampTex, (temp_output_198_0 + tex2DNode293 + (tex2DNode201.r - 0.25) * _DefaultDistortScaleGloss).xy)
  vec2 defaultRampUV = applyST(
    vec2(baseRampUV_x + mainNormalTS.x + (glossOilDistortR - 0.25) * defaultDistortScaleGloss,
         mainNormalTS.y),
    lightRampTexST);
  vec3 defaultRampRGB = srgbToLinear(texture2D(lightRampTex, defaultRampUV).rgb);

  // Stage 19  --  Laser x Default ramp (Card.shader line 748).
  // _LaserLightLerp: 0 = pure laser, 1 = laser x defaultRamp x fresnel.
  vec3 laserModulated = mix(
    laserContribution,
    laserContribution * defaultRampRGB * fresnelMask,
    laserLightLerp);

  // Stage 20  --  Custom Multiply Blend (Card.shader lines 749-751, §4.2 Stage 20).
  // Unity clamps temp_output_374_0 (= mainAfterHotStamp, the RAW main before
  // Stage 2 laser modulation), not lerpResult460 (= mainLaserModulated).
  // CalculateContrast(0.5, half4(clamp(mainRaw, 0, 0.5), 0)).
  // Unity passes alpha=0, so the matrix offset term does not contribute:
  // result = 0.5 * clamp(mainRaw, 0, 0.5).
  // Then lerp(dest, src * dest, _LaserLerp). _LaserLerp=0.98 ≈ full multiply.
  vec3 mainClamped = clamp(mainAfterHotStamp, vec3(0.0), vec3(0.5));
  vec3 src20 = mainClamped * 0.5; // CalculateContrast(0.5, half4(..., 0))
  vec3 lerpBlendMode456 = mix(laserModulated, src20 * laserModulated, laserLerp);

  // laserComposed feeds into Stage 24's second term.
  vec3 laserComposed = lerpBlendMode456;

  // ----- Multi-effect light stack (Stages 18-21) and hot stamping cube
  // ----- reflection (Stages 22-23). All stages now use real LightRamp,
  // ----- Fresnel, and RefPattern from Stages 7-12, 18.

  // Sample the masks once so each effect can use them.
  // Unity marks all mask textures as sRGB; apply srgbToLinear to match GPU behavior.
  vec2 glossOilMaskUV = applyST(vUV, glossOilMaskTexST);
  float glossOilMaskR = srgbToLinear(vec3(sampleCardTex(glossOilMaskUV, LAYER_GLOSS_OIL_MASK).r)).r;
  // coatingMaskR was sampled before Stage 6  --  reuse it.
  // hotStampingMaskR was sampled in Stage 1 already  --  reuse it.

  // Stage 21  --  Multi-effect summation.
  //   Unity uses separate lightRamp samples for each effect with different distort offsets.
  //   A = GlossOil:  lightRamp(glossOilDistort)
  //   B = Coating:   lightRamp(coatingDistort)   ← separate sample!
  //   C = HotStamping: lightRamp(hotStampingDistort)
  //   D = Default:   defaultRamp(defaultDistort)
  // Sample coatingRamp with coating distort offset.
  // Unity: SAMPLE(_LightRampTex, (temp_output_198_0 + (tex2DNode215.r - 0.25) * _CoatingDistortScale + tex2DNode293).xy)
  // Unity _CoatingDistortTex is sRGB; gammaSpace=false disables GPU auto-decode.
  vec2 coatingDistortUV21 = applyST(vUV, coatingDistortTexST);
  float coatingDistortR21 = srgbToLinear(vec3(texture2D(coatingDistortTex, coatingDistortUV21).r)).r;
  vec2 coatingRampUV = applyST(
    vec2(baseRampUV_x + (coatingDistortR21 - 0.25) * coatingDistortScale + mainNormalTS.x,
         mainNormalTS.y),
    lightRampTexST);
  vec3 coatingRampRGB = srgbToLinear(texture2D(lightRampTex, coatingRampUV).rgb);
  //   A = _LightColor x ramp x glossOilMask x _GlossOilPower    (x fresnel)
  //   B = _LightColor x ramp(distort) x coatingMask x _CoatingPower (x fresnel)
  //   C = _LightColor x ramp(distort) x hotStampingMask x _HotStampingPower
  //         x _HotStampingColor (x fresnel)
  //   D = (1 - coatingMask - glossOilMask - hotStampingMask) x _LightColor
  //         x ramp x _DefaultLightPower x fresnel
  //   total = (A + B + C + D + RefPattern) x _AllLightPower
  //   lerpResult535 = mix(total, mainAfterHotStamp x total, _LightMainLerp)
  vec3 glossOilTerm = lightColor
    * lightRampRGB
    * (glossOilEnabled > 0.5 ? glossOilMaskR : 0.0)
    * glossOilPower
    * fresnelMask;

  vec3 coatingTerm = lightColor
    * coatingRampRGB
    * (coatingEnabled > 0.5 ? coatingMaskR : 0.0)
    * coatingPower
    * fresnelMask;

  // Sample hotStampingRamp with hot stamping distort offset.
  // Unity: SAMPLE(_LightRampTex, (temp_output_198_0 + temp_output_227_0 + tex2DNode293).xy)
  // Unity _HotStampingDistortTex is sRGB; gammaSpace=false disables GPU auto-decode.
  vec2 hotStampingDistortUV21 = applyST(vUV, hotStampingDistortTexST);
  float hotStampingDistortR21 = srgbToLinear(vec3(texture2D(hotStampingDistortTex, hotStampingDistortUV21).r)).r;
  vec2 hotStampingRampUV = applyST(
    vec2(baseRampUV_x + (hotStampingDistortR21 - 0.25) * hotStampingDistortScale + mainNormalTS.x,
         mainNormalTS.y),
    lightRampTexST);
  vec3 hotStampingRampRGB = srgbToLinear(texture2D(lightRampTex, hotStampingRampUV).rgb);

  vec3 hotStampingTerm = lightColor
    * hotStampingRampRGB
    * (hotStampingEnabled > 0.5 ? hotStampingMask : 0.0)
    * hotStampingPower
    * hotStampingColor
    * fresnelMask;

  // Default region  --  pixels that aren't claimed by any of the three masks.
  float defaultMask = clamp(
    1.0
      - (coatingEnabled > 0.5 ? coatingMaskR : 0.0)
      - (glossOilEnabled > 0.5 ? glossOilMaskR : 0.0)
      - (hotStampingEnabled > 0.5 ? hotStampingMask : 0.0),
    0.0,
    1.0
  );
  vec3 defaultTerm = defaultMask
    * lightColor
    * defaultRampRGB
    * defaultLightPower
    * fresnelMask;

  // RefPattern light-stack path (Unity lines 755-757).
  // lerpResult566 = lerp(0, refPatternLightStackValue, _RefPattern)  --  already gated by refPatternEnabled in Stage 7.
  // lerpResult577 = lerp(lerpResult566, lerpResult566 * lightRamp * fresnelMask, _RefPatternLightLerp).
  vec3 refPatternLightStackModulated = mix(
    vec3(refPatternLightStackValue),
    vec3(refPatternLightStackValue * lightRamp * fresnelMask),
    refPatternLightLerp);

  vec3 lightStackTotal = (glossOilTerm + coatingTerm + hotStampingTerm + defaultTerm + refPatternLightStackModulated) * allLightPower;

  // _LightMainLerp 0 = pure lighting, 1 = lighting modulated by main color.
  vec3 lightStackContribution = mix(lightStackTotal, mainAfterHotStamp * lightStackTotal, lightMainLerp);

  // Stage 22  --  HotStamping cubemap reflection.
  // Uses _NormalMap (main normal) with _HotStampingCubeNormalPower.
  vec3 hotStampingNormalTS = unpackNormalScale(
    sampleCardTex(normalMapUV, LAYER_NORMAL), hotStampingCubeNormalPower);
  vec3 hotStampingWorldNormal = tangentToWorldNormal(
    hotStampingNormalTS, worldTangent, unityBitangent, worldNormal);

  // HotStamping distortion offset. _HotStampingDistortTex is sRGB.
  vec2 hotStampingDistortUV = applyST(vUV, hotStampingDistortTexST);
  float hotStampingDistortR = srgbToLinear(vec3(texture2D(hotStampingDistortTex, hotStampingDistortUV).r)).r;
  float hotStampingDistortAmt = (hotStampingDistortR - 0.25) * hotStampingDistortScale;

  vec3 hotCubeReflect = reflect(-viewDirWS, hotStampingWorldNormal) + vec3(hotStampingDistortAmt);
  vec3 hotCubeColor = textureCube(hotStampingCubeMap, hotCubeReflect).rgb;

  // Stage 22 saturation/contrast + power + color.
  vec3 hotCubeSafe = abs(hotCubeColor);
  vec3 hotCubeContrastApplied = pow(hotCubeSafe, vec3(hotStampingCubeContrast));
  float hotCubeLum = dot(hotCubeContrastApplied, rec709);
  vec3 hotCubeSaturated = mix(vec3(hotCubeLum), hotCubeContrastApplied, hotStampingCubeSaturation);
  vec3 hotCubeReflection = clamp(hotCubeSaturated, 0.0, 1.0)
    * hotStampingCubePower
    * hotStampingCubeColor
    * (hotStampingEnabled > 0.5 ? hotStampingMask : 0.0);

  // Stage 23  --  HotStamping cube x default ramp x fresnel.
  vec3 hotCubeContribution = mix(
    hotCubeReflection,
    hotCubeReflection * defaultRampRGB * fresnelMask,
    hotStampingCubeLightLerp);

  // Stage 24  --  Final colour composition (Card.shader lines 774-802).
  //   Color = _Color * lerpResult460
  //         + lerpBlendMode456   <- Stage 20 multiply blend (laser)
  //         + lerpResult535      <- Stage 21 multi-effect total
  //         + lerpResult383;     <- Stage 23 hot-stamping cubemap
  //
  vec3 color = mainColor * mainLaserModulated
             + laserComposed
             + lightStackContribution
             + hotCubeContribution;

  // Linear or sRGB output.
  vec3 outputColor = (outputLinear > 0.5) ? color : linearToSrgb(color);

  // Debug visualization  --  output intermediate stage results directly.
  // Activated via URL parameter ?cardDebug=<mode> (see debug/options.ts).
  if (_debugMode > 0.5) {
    vec3 dbg = vec3(0.0);
    int mode = int(_debugMode + 0.5);
    if (mode == 1) dbg = mainAfterHotStamp;                           // Stage 1: main texture after hot-stamping reservation
    else if (mode == 2) dbg = vec3(laserMaskR);                      // Stage 2: laser mask
    else if (mode == 3) dbg = laserCubeColor;                          // Stage 13: cubemap sample
    else if (mode == 4) dbg = laserContribution;                     // Stage 17: laser dual-layer
    else if (mode == 5) dbg = vec3(fresnelMask);                     // Stage 11: Fresnel
    else if (mode == 6) dbg = lightRampRGB;                       // Stage 10: light ramp (RGB)
    else if (mode == 7) dbg = lightStackContribution;                // Stage 21: multi-effect
    else if (mode == 8) dbg = hotCubeContribution;                       // Stage 23: hot stamping contribution
    else if (mode == 9) dbg = vec3(mainNormalTS.xy * 0.5 + 0.5, 0); // Stage 9: normal map
    else if (mode == 10) dbg = vec3(laserNormalTS.xy * 0.5 + 0.5, 0); // Stage 4: laser normal
    else if (mode == 11) dbg = vec3(vUV, 0.0);                      // Mesh UV coordinates
    else if (mode == 12) dbg = vec3(vObjSpaceViewDir.xy * 0.5 + 0.5, 0); // Object-space view dir debug
    else if (mode == 13) { // Raw rotatorX before fract  --  shows value range across card
      float rX = clamp(rotatorX * 0.5 + 0.5, 0.0, 1.0); // remap [-1,1] to [0,1]
      dbg = vec3(rX, rX, rX);
    }
    else if (mode == 14) { // World matrix columns  --  R=col0.z, G=col1.z, B=col2.z (view direction components for head-on camera)
      dbg = vec3(
        clamp(-vWorldCol2.z * 0.1 + 0.5, 0.0, 1.0),
        clamp(-vWorldCol2.x * 0.1 + 0.5, 0.0, 1.0),
        clamp(objToWorldDir159y * 0.1 + 0.5, 0.0, 1.0)
      );
    }
    else if (mode == 34) { // cardWorldMatrix columns as RGB: R=col0.xyz remapped, G=col1, B=col2
      // Shows all 3 columns simultaneously using color channels
      // R channel = col0.x (red bright = positive X column)
      // G channel = col1.y (green bright = positive Y column)
      // B channel = col2.z (blue bright = positive Z column)
      dbg = vec3(
        clamp(cardWorldMatrix[0][0] * 10.0 + 0.5, 0.0, 1.0),
        clamp(cardWorldMatrix[1][1] * 10.0 + 0.5, 0.0, 1.0),
        clamp(cardWorldMatrix[2][2] * 10.0 + 0.5, 0.0, 1.0)
      );
    }
    else if (mode == 35) { // cardWorldMatrix off-diagonal: R=cw[0][1], G=cw[1][0], B=cw[2][0]
      dbg = vec3(
        clamp(cardWorldMatrix[0][1] * 10.0 + 0.5, 0.0, 1.0),
        clamp(cardWorldMatrix[1][0] * 10.0 + 0.5, 0.0, 1.0),
        clamp(cardWorldMatrix[2][0] * 10.0 + 0.5, 0.0, 1.0)
      );
    }
    else if (mode == 36) { // objToWorldDir159 XY: R=objToWorldDir159x, G=objToWorldDir159y, B=0
      dbg = vec3(objToWorldDir159x * 0.5 + 0.5, objToWorldDir159y * 0.5 + 0.5, 0.0);
    }
    else if (mode == 60) { // RefPattern: mask texture (R channel)
      dbg = vec3(dbgRefPatternMaskR);
    }
    else if (mode == 61) { // RefPattern: smoothstep mask value (0-1)
      dbg = vec3(dbgSmoothstep545);
    }
    else if (mode == 62) { // RefPattern: dot(N, rotatedPoint) remapped to [0,1]
      dbg = vec3(clamp(dbgDotResult541 * 0.5 + 0.5, 0.0, 1.0));
    }
    else if (mode == 63) { // RefPattern: world-space normal from refPatternNormal (RGB = XYZ)
      dbg = dbgRefPatternWorldN * 0.5 + 0.5;
    }
    else if (mode == 64) { // RefPattern: final contribution value (light stack path)
      dbg = vec3(clamp(refPatternLightStackValue * 5.0, 0.0, 1.0));
    }
    gl_FragColor = vec4(clamp(dbg, 0.0, 1.0), 1.0);
    return;
  }

  gl_FragColor = vec4(outputColor, 1.0);
}`;
}
