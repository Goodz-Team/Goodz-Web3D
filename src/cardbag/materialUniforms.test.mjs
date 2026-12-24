import assert from "node:assert/strict";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import test from "node:test";
import {
  applyUnityCardBagCommonSurfaceUniforms,
  applyUnityCardBagDisabledMaskLayerUniforms,
  applyUnityCardBagHotStampingUniforms,
  applyUnityCardBagMaskLayerUniforms
} from "./materialUniforms.ts";

function createUniformRecorder() {
  const vectors = new Map();
  const floats = new Map();
  const colors = new Map();
  return {
    vectors,
    floats,
    colors,
    material: {
      setVector2(name, value) {
        vectors.set(name, value.clone());
      },
      setVector3(name, value) {
        vectors.set(name, value.clone());
      },
      setColor3(name, value) {
        colors.set(name, value.clone());
      },
      setFloat(name, value) {
        floats.set(name, value);
      },
      setTexture() {}
    }
  };
}

const laser02 = {
  maskContrast: 1,
  distortTexST: new Vector3(2, 3, 0),
  distortTexOffset: new Vector2(0.25, 0.5),
  distortTexContrast: 1,
  distortTexPower: 1,
  normalMapST: new Vector3(4, 5, 0),
  normalMapOffset: new Vector2(0.125, 0.75),
  normalPower: 1,
  contrast: 1,
  clamp: 0,
  saturation: 1,
  power: 1,
  color: Color3.White(),
  laserType: 0,
  lerp: 1,
  mainLerp: 1,
  specularMaskPower: 1,
  distortMask: 1,
  endSaturation: 1,
  flip: 0
};

test("CardBag binds Unity Laser02 texture offsets", () => {
  const recorder = createUniformRecorder();

  applyUnityCardBagMaskLayerUniforms(recorder.material, laser02, true);

  assert.deepEqual(recorder.vectors.get("laserDistortTexOffset02")?.asArray(), [0.25, 0.5]);
  assert.deepEqual(recorder.vectors.get("laserNormalTexOffset02")?.asArray(), [0.125, 0.75]);
});

test("disabled CardBag mask layers reset Laser02 texture offsets", () => {
  const recorder = createUniformRecorder();

  applyUnityCardBagDisabledMaskLayerUniforms(recorder.material);

  assert.deepEqual(recorder.vectors.get("laserDistortTexOffset02")?.asArray(), [0, 0]);
  assert.deepEqual(recorder.vectors.get("laserNormalTexOffset02")?.asArray(), [0, 0]);
});

test("CardBag selects the geometry normal only for opted-in hot stamping", () => {
  const recorder = createUniformRecorder();
  const config = { enabled: true };

  applyUnityCardBagHotStampingUniforms(recorder.material, config, {});
  assert.equal(recorder.floats.get("hotStampingUseGeometryNormal"), 0);

  applyUnityCardBagHotStampingUniforms(recorder.material, { ...config, useGeometryNormal: true }, {});
  assert.equal(recorder.floats.get("hotStampingUseGeometryNormal"), 1);
});

test("CardBag enables MainAddTex only for a back surface with a sticker", async () => {
  const uniforms = await import("./materialUniforms.ts");
  assert.equal(typeof uniforms.applyUnityCardBagMainAddUniforms, "function");
  const recorder = createUniformRecorder();

  uniforms.applyUnityCardBagMainAddUniforms(recorder.material, true);
  assert.equal(recorder.floats.get("mainAddTexMode"), 1);
  uniforms.applyUnityCardBagMainAddUniforms(recorder.material, false);
  assert.equal(recorder.floats.get("mainAddTexMode"), 0);
});

test("CardBag binds the Unity back FakeLight parameters", async () => {
  const uniforms = await import("./materialUniforms.ts");
  assert.equal(typeof uniforms.applyUnityCardBagFakeLightUniforms, "function");
  const recorder = createUniformRecorder();

  uniforms.applyUnityCardBagFakeLightUniforms(recorder.material, {
    color: new Color3(2.9960785, 2.9960785, 2.9960785),
    lerp: 1,
    rotationAxis: new Vector3(0, 1, 0),
    rotator: 0,
    cycle: 1,
    point: new Vector3(-1, -8, 1.1),
    smooth: 0
  });

  assert.equal(recorder.floats.get("fakeLightEnabled"), 1);
  assert.equal(recorder.floats.get("fakeLightLerp"), 1);
  assert.equal(recorder.floats.get("fakeLightRotator"), 0);
  assert.equal(recorder.floats.get("fakeLightCycle"), 1);
  assert.equal(recorder.floats.get("fakeLightSmooth"), 0);
  assert.deepEqual(recorder.vectors.get("fakeLightRotationAxis")?.asArray(), [0, 1, 0]);
  assert.deepEqual(recorder.vectors.get("fakeLightPoint")?.asArray(), [-1, -8, 1.1]);
  assert.deepEqual(recorder.colors.get("fakeLightColor")?.asArray(), [2.9960785, 2.9960785, 2.9960785]);
});

test("CardBag disables FakeLight when no back configuration is provided", async () => {
  const uniforms = await import("./materialUniforms.ts");
  assert.equal(typeof uniforms.applyUnityCardBagFakeLightUniforms, "function");
  const recorder = createUniformRecorder();

  uniforms.applyUnityCardBagFakeLightUniforms(recorder.material, undefined);

  assert.equal(recorder.floats.get("fakeLightEnabled"), 0);
});

test("CardBag honors Unity Off and Back cull modes with Back as the default", () => {
  const recorder = createUniformRecorder();
  const uniforms = {
    mainColor: Color3.White(),
    contrast: 1,
    saturation: 1,
    normalPower: 1,
    specularPower: 0,
    roughnessPower: 1,
    laser: { power: 0, saturation: 1, contrast: 1 },
    reflectionSpecularScale: 1
  };
  const postProcessing = { active: false, linearOutputActive: false, bloomActive: false };

  applyUnityCardBagCommonSurfaceUniforms(recorder.material, { ...uniforms, cullMode: 0 }, postProcessing);
  assert.equal(recorder.material.backFaceCulling, false);

  applyUnityCardBagCommonSurfaceUniforms(recorder.material, { ...uniforms, cullMode: 2 }, postProcessing);
  assert.equal(recorder.material.backFaceCulling, true);

  applyUnityCardBagCommonSurfaceUniforms(recorder.material, uniforms, postProcessing);
  assert.equal(recorder.material.backFaceCulling, true);
});
