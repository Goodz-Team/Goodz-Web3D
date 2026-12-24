import assert from "node:assert/strict";
import test from "node:test";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { createMobileObjectFramingController } from "./mobileFraming.ts";

test("projection framing fits a display region without changing the Unity view rays", (context) => {
  const engine = new NullEngine({ renderWidth: 1000, renderHeight: 800, textureSize: 256 });
  globalThis.window = {};
  context.after(() => {
    delete globalThis.window;
    engine.dispose();
  });
  const scene = new Scene(engine);
  const camera = new FreeCamera("camera", new Vector3(0, 1, 0), scene);
  const stageRoot = new TransformNode("stage", scene);
  const objectRoot = new TransformNode("object", scene);
  objectRoot.parent = stageRoot;
  objectRoot.position.set(0, 2, 4);
  const mesh = MeshBuilder.CreatePlane("badge", { size: 2 }, scene);
  mesh.parent = objectRoot;
  const displayRegionRef = { current: { width: 400, center: { x: 600, y: 450 } } };
  const framing = createMobileObjectFramingController({
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800 }) },
    engine, scene, camera, stageRoot, objectRoot, displayRegionRef,
    stageRootBasePosition: Vector3.Zero(),
    stageRootBaseScaling: Vector3.One(),
    importScale: 1,
    displayRegionFitRatio: 0.72,
    frameWithProjection: true,
    writeDebugLog: () => {},
    debugEventName: "framing"
  });
  const viewport = camera.viewport.toGlobal(1000, 800);
  const project = (world) => Vector3.Project(world, Matrix.Identity(), scene.getTransformMatrix(), viewport);
  const center = () => project(objectRoot.position);
  scene.updateTransformMatrix(true);
  const original = center();

  framing.center([mesh]);
  assert.deepEqual(center().asArray().slice(0, 2).map(Math.round), [600, 450]);
  const edge = project(objectRoot.position.add(new Vector3(1, 0, 0)));
  assert.equal(Math.round((edge.x - center().x) * 2), 288);
  assert.deepEqual(stageRoot.position.asArray(), [0, 0, 0]);
  assert.deepEqual(objectRoot.scaling.asArray(), [1, 1, 1]);
  assert.deepEqual(camera.position.asArray(), [0, 1, 0]);

  framing.center([mesh]);
  assert.equal(Math.round((project(new Vector3(1, 2, 4)).x - center().x) * 2), 288);
  displayRegionRef.current = undefined;
  framing.center([mesh]);
  assert.ok(Vector3.Distance(center(), original) < 1e-4);
});

test("缩略图区域随画布短边缩放，显式区域优先，清除后恢复默认取景", (context) => {
  const engine = new NullEngine({ renderWidth: 1200, renderHeight: 800, textureSize: 256 });
  context.after(() => engine.dispose());
  const scene = new Scene(engine);
  const camera = new FreeCamera("camera", Vector3.Zero(), scene);
  const stageRoot = new TransformNode("stage", scene);
  const objectRoot = new TransformNode("object", scene);
  objectRoot.parent = stageRoot;
  objectRoot.position.z = 4;
  const mesh = MeshBuilder.CreatePlane("Pattern_Face", { size: 2 }, scene);
  mesh.parent = objectRoot;
  const displayRegionRef = { current: undefined };
  const canvasRect = { width: 1200, height: 800 };
  let bounds;
  const framing = createMobileObjectFramingController({
    canvas: { getBoundingClientRect: () => canvasRect },
    engine, scene, camera, stageRoot, objectRoot, displayRegionRef,
    stageRootBasePosition: Vector3.Zero(), stageRootBaseScaling: Vector3.One(), importScale: 1,
    thumbnailRegion: { width: 0.6, center: { x: 0.5, y: 0.7 } },
    displayRegionFitRatio: 0.75,
    writeDebugLog: (_, __, data) => { bounds = data.after; },
    debugEventName: "framing"
  });
  const measure = () => {
    framing.center([mesh]);
    return [bounds.centerX, bounds.centerY, bounds.maxX - bounds.minX].map(Math.round);
  };
  assert.deepEqual(measure(), [600, 560, 360]);
  displayRegionRef.current = { width: 400, center: { x: 360, y: 420 } };
  assert.deepEqual(measure(), [360, 420, 300]);
  displayRegionRef.current = undefined;
  assert.deepEqual(measure(), [600, 560, 360]);
  canvasRect.width = 600;
  canvasRect.height = 1200;
  engine.getRenderWidth = () => 600;
  engine.getRenderHeight = () => 1200;
  assert.deepEqual(measure(), [300, 720, 270]);
});
