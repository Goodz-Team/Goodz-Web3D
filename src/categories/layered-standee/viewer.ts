import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { getUnityRenderDevicePixelRatio } from "../../config/unityScene";
import { createTurntableGestureController } from "../../runtime/interaction/turntableGesture";
import type { ViewerRuntime } from "../../runtime/viewerTypes";
import type { CategoryViewerOptions } from "../types";
import { artworkError, orderedPlates, type LayeredStandeeItem } from "./catalog";
import { baseGeometry, plateGeometry } from "./geometry";
import { acrylicMaterial } from "./material";

function loadPrint(scene: Scene, url: string, index?: number) {
  return new Promise<Texture>((resolve, reject) => {
    const texture = new Texture(url, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE,
      () => resolve(texture), () => reject(artworkError(index)));
    texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  });
}

export async function createLayeredStandeeViewer(
  canvas: HTMLCanvasElement,
  item: LayeredStandeeItem,
  _sharedAssets: null,
  options: CategoryViewerOptions = {}
): Promise<ViewerRuntime> {
  const plates = orderedPlates(item.plates);
  const listeners = new AbortController();
  const { signal } = listeners;
  const preview = document.createElement("img");
  function fallback() {
    preview.src = item.thumbnailUrl;
    preview.alt = item.name;
    preview.style.cssText = "position:absolute;inset:0;margin:auto;width:min(82vw,78vh);pointer-events:none";
    canvas.after(preview);
    canvas.style.display = "none";
  }

  canvas.hidden = false;
  canvas.style.display = "block";
  let engine: Engine;
  try {
    engine = new Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true });
  } catch {
    fallback();
    return {
      resize() {}, setDisplayRegion() {}, setRotation() {}, getRotation: () => ({ yaw: 0, pitch: 0 }),
      dispose: () => preview.remove()
    };
  }
  const scene = new Scene(engine);
  const pitch = new TransformNode("pitch", scene);
  const root = new TransformNode("stand", scene);
  root.parent = pitch;
  root.position.y = -725;
  const turntable = createTurntableGestureController({
    canvas, objectRoot: root, pitchRoot: pitch, yawRoot: root,
    localEulerDegrees: Vector3.Zero(), initialYawDegrees: 0
  });
  function dispose() {
    listeners.abort();
    preview.remove();
    turntable.dispose();
    engine.dispose();
  }

  try {
    scene.clearColor = options.transparentBackground ? new Color4(0, 0, 0, 0) : new Color4(.905, .924, .955, 1);
    const camera = new FreeCamera("eye", new Vector3(0, 520, -8200), scene);
    camera.maxZ = 12000;
    camera.setTarget(Vector3.Zero());
    let region = options.displayRegion;
    function resize() {
      engine.setHardwareScalingLevel(1 / getUnityRenderDevicePixelRatio(options.renderDevicePixelRatio));
      engine.resize();
      const { clientWidth: w, clientHeight: h } = canvas;
      const units = region ? 1820 / region.width : Math.max(1560 / w, 1850 / h);
      camera.fov = 2 * Math.atan(.5 * h * units / camera.position.length());
      camera.unfreezeProjectionMatrix();
      if (region) {
        const projection = camera.getProjectionMatrix(true);
        projection.setRowFromFloats(2, 2 * region.center.x / w - 1, 1 - 2 * region.center.y / h, projection.m[10], 1);
        camera.freezeProjectionMatrix(projection);
      }
    }
    resize();
    window.addEventListener("resize", resize, { signal });
    canvas.addEventListener("webglcontextlost", fallback, { signal });
    canvas.addEventListener("webglcontextrestored", () => {
      preview.remove();
      canvas.style.display = "block";
      resize();
    }, { signal });

    const loading = Promise.all([
      ...plates.map((plate, i) => loadPrint(scene, plate.image, i)),
      loadPrint(scene, item.baseUrl)
    ]);
    const request = options.signal;
    const textures = request ? await Promise.race([
      loading,
      new Promise<never>((_, reject) => {
        request.throwIfAborted();
        request.addEventListener("abort", () => reject(request.reason), { once: true, signal });
      })
    ]) : await loading;
    const baseSize = new Vector2(item.base.width, item.base.depth);
    const layers = textures.map((_, i) => {
      const plate = plates[i];
      const mesh = new Mesh(plate?.id ?? "base", scene);
      mesh.parent = root;
      mesh.position.z = plate ? -plate.z : 0;
      const data = plate ? plateGeometry(plate, item.thickness) : baseGeometry(item);
      data.applyToMesh(mesh);
      const material = acrylicMaterial(scene, plates, textures, i);
      material.setVector3("eye", camera.position);
      material.setVector2("baseSize", baseSize);
      mesh.material = material;
      return { mesh, material };
    });

    const key = new Vector3(-.46, .85, -1).normalize();
    function draw() {
      turntable.applyRotation();
      const inverse = root.computeWorldMatrix(true).clone().invert();
      const light = Vector3.TransformNormal(key, inverse);
      const eye = Vector3.TransformCoordinates(camera.position, inverse);
      for (const [i, { material, mesh }] of layers.entries()) {
        mesh.alphaIndex = i === plates.length ? (eye.y < 0 ? 6 : 0) : (eye.z < 0 ? i + 1 : plates.length - i);
        material.setVector3("light", light);
      }
      scene.render();
    }
    await scene.whenReadyAsync();
    draw();
    engine.runRenderLoop(draw);
    return {
      dispose, resize,
      setRotation: turntable.setRotation,
      getRotation: turntable.getRotation,
      setDisplayRegion(value) { region = value; resize(); }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
