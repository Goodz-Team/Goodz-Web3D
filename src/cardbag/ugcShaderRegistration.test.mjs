import assert from "node:assert/strict";
import test from "node:test";
import { getUnityCardBagFrontFragmentShaderSource } from "./shaders.ts";

test("registered CardBag shader shares the base auxiliary texture without changing the front mask", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /uniform sampler2D baseAuxTex;/);
  assert.match(fragment, /texture2D\(baseAuxTex, vUV\)/);
  assert.match(fragment, /mix\(srgbToLinear\(baseAuxSample\.rgb\)\.r, 1\.0, mainAddTexMode\)/);
});

test("registered CardBag front shader applies both Unity Laser02 texture offsets", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /vUV \* laserDistortTexScale02 \+ laserDistortTexOffset02/);
  assert.match(fragment, /vUV \* laserNormalTexScale02 \+ laserNormalTexOffset02/);
});

test("CardBag decodes the Laser02 mask once for either texture format", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /#ifdef CARD_BAG_LASER_MASK_SRGB\s+float maskSample = maskTexel\.r;\s+#else\s+float maskSample = srgbToLinear\(maskTexel\)\.r;\s+#endif/);
  assert.match(fragment, /safePow\(1\.0 - maskSample, laserMaskContrast02\)/);
});

test("transparent MainAddTex pixels do not add color to the CardBag base", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /uniform sampler2D baseAuxTex;/);
  assert.match(fragment, /mix\(source, mainAdd\.rgb, mainAdd\.a \* mainAddTexMode\)/);
});

test("registered CardBag shader applies the Unity FakeLight before PBR lighting", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /uniform float fakeLightEnabled;/);
  assert.match(fragment, /smoothstep\(fakeLightSmooth \* 9\.99, 10\.0, fakeNoL \* fakeNoL\)/);
  assert.match(fragment, /mainBase \+= fakeLight;/);
});

test("CardBag shader stays within the 16 texture unit limit", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  const samplerCount = fragment.match(/uniform sampler(?:2D|Cube)\b/g)?.length ?? 0;
  assert.ok(samplerCount <= 16, `CardBag uses ${samplerCount} texture units`);
});

test("registered CardBag shader converts Unity directional light colors to linear", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /vec3 keyLightColor = srgbToLinear\(directionalKeyColor\);/);
  assert.match(fragment, /vec3 violetLightColor = srgbToLinear\(directionalVioletColor\);/);
  assert.match(fragment, /vec3 fillLightColor = srgbToLinear\(directionalFillColor\);/);
  assert.match(fragment, /keyLightColor \* directionalKeyIntensity/);
  assert.match(fragment, /violetLightColor \* directionalVioletIntensity/);
  assert.match(fragment, /fillLightColor \* directionalFillIntensity/);
});

test("CardBag Laser01 is not attenuated by the Laser02 main texture mask", () => {
  const fragment = getUnityCardBagFrontFragmentShaderSource();
  assert.match(fragment, /vec3 laser01Term = laser01 \* primaryLaserMask \* frontLaser01Scale;/);
  assert.doesNotMatch(fragment, /laser02MaskReplace/);
});
