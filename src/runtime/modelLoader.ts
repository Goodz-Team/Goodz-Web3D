import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { Scene } from "@babylonjs/core/scene";

export async function importModelWithOptionalObjLoader(
  modelUrl: string,
  scene: Scene,
  pluginExtension: string,
  importMesh: typeof ImportMeshAsync = ImportMeshAsync,
  loadObj: () => Promise<unknown> = () => import("@babylonjs/loaders/OBJ")
): ReturnType<typeof ImportMeshAsync> {
  if (pluginExtension === ".obj") {
    await loadObj();
  }
  return importMesh(modelUrl, scene, { pluginExtension });
}
