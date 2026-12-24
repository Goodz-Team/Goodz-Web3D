import assert from "node:assert/strict";
import test from "node:test";
import { getUnityCardLitFragmentShaderSource, getUnityCardLitFaceFragmentShaderSource } from "./shaders.ts";

test("CardLit back shader keeps Unity gloss-oil and reflection paths", () => {
  const shader = getUnityCardLitFragmentShaderSource();

  assert.match(shader, /glossOilMaskTex/);
  assert.match(shader, /sampleUnityReflectionProbe/);
});

test("CardLit back shader follows the viewer output state", () => {
  const shader = getUnityCardLitFragmentShaderSource();

  assert.match(shader, /bloomAlphaMask/);
  assert.match(shader, /outputLinear/);
});

test("CardLit decodes sRGB main normals before both surface and hot-stamping unpack", () => {
  for (const shader of [getUnityCardLitFragmentShaderSource(), getUnityCardLitFaceFragmentShaderSource()]) {
    assert.match(shader, /mainNormalSample\.rgb = mix\(mainNormalSample\.rgb, srgbToLinear\(mainNormalSample\.rgb\), normalMapSrgb\)/);
    assert.match(shader, /unpackUnityNormal\(mainNormalSample, normalPower\)/);
    assert.match(shader, /unpackUnityNormal\(mainNormalSample, hotStampingCubeNormalPower\)/);
  }
});

test("CardLit back statically disables ref pattern while hot stamping stays as runtime uniform", async () => {
  const { getUnityCardLitFaceFragmentShaderSource } = await import("./shaders.ts");
  const back = getUnityCardLitFragmentShaderSource();
  const face = getUnityCardLitFaceFragmentShaderSource();
  // RefPattern 在背面始终关闭，编译期静态替换为 0.0
  assert.ok(back.includes("#define refPatternEnabled 0.0"));
  assert.ok(face.includes("uniform float refPatternEnabled;"));
  // HotStamping 在背面按材质启用(TikTok)，保留为运行时 uniform
  assert.ok(back.includes("uniform float hotStampingEnabled;"));
  assert.ok(face.includes("uniform float hotStampingEnabled;"));
  const samplerCount = (back.match(/uniform\s+(?:highp\s+)?sampler\w+/g) || []).length;
  assert.ok(samplerCount <= 16, `back shader uses ${samplerCount} samplers, exceeds WebGL2 minimum of 16`);
});

test("CardLit laser multiply excludes the contrast offset because Unity passes zero alpha", () => {
  for (const shader of [getUnityCardLitFragmentShaderSource(), getUnityCardLitFaceFragmentShaderSource()]) {
    assert.match(shader, /vec3 contrastGate = clamp\(baseAfterHotStamping, vec3\(0\.0\), vec3\(0\.5\)\) \* 0\.5/);
    assert.doesNotMatch(shader, /calculateContrast\(0\.5, clamp\(baseAfterHotStamping/);
  }
});

test("CardLit shader rotates cube direction with Unity row-major matrix sign", () => {
  const shader = getUnityCardLitFragmentShaderSource();

  // x' = c*x - s*z; z' = s*x + c*z(GLSL 列主序 mat2(c, s, -s, c))
  assert.match(shader, /mat2\(c, s, -s, c\) \* result\.xz/);
});

test("CardLit face shader implements HotStamping cubemap and light-ramp terms", () => {
  const shader = getUnityCardLitFaceFragmentShaderSource();

  assert.match(shader, /float hotStampingMask/);
  assert.match(shader, /hotStampingCubeMap/);
  assert.match(shader, /hotStampingCubeRotator/);
  assert.match(shader, /hotStampingCubeLit/);
  assert.match(shader, /hotStampingLight/);
  // 烫金区从主图扣除
  assert.match(shader, /baseColor \* \(1\.0 - hotStampingMask\)/);
});

test("CardLit face shader implements RefPattern with Unity TBN quirks", () => {
  const shader = getUnityCardLitFaceFragmentShaderSource();

  assert.match(shader, /vec3 refPatternNormalTS/);
  assert.match(shader, /float refPatternMask/);
  // unpack 后再 remap *2-1
  assert.match(shader, /refPatternNormalTS \* 2\.0 - 1\.0/);
  // 第二遍 TBN 不归一化
  assert.match(shader, /mat3\(frameT, frameB, frameN\) \* refPatternWorldOnce/);
  // dot(viewDirTS, worldNormal) 跨空间点乘
  assert.match(shader, /dot\(normalize\(viewVectorTS\), frameN\)/);
  // smoothstep 边界:smooth*9.99 ~ 10
  assert.match(shader, /smoothstep\(refPatternSmooth \* 9\.99, 10\.0/);
});

test("CardLit shader samples laser distort texture", () => {
  const shader = getUnityCardLitFragmentShaderSource();

  assert.match(shader, /texture2D\(laserDistortTex, vUV \* laserDistortTexScale \+ laserDistortTexOffset\)/);
});

test("CardLit face shader packs 2D textures into a sampler2DArray within 16 units", async () => {
  const { getUnityCardLitFaceFragmentShaderSource } = await import("./shaders.ts");
  const shader = getUnityCardLitFaceFragmentShaderSource();

  assert.match(shader, /uniform highp sampler2DArray cardLitTexArray;/);
  assert.match(shader, /texture\(cardLitTexArray, vec3\(vUV, 0\.0\)\)/);
  const samplerCount = (shader.match(/uniform\s+(?:highp\s+)?sampler\w+/g) || []).length;
  assert.ok(samplerCount <= 16, `face shader uses ${samplerCount} samplers, exceeds WebGL2 minimum of 16`);
});
