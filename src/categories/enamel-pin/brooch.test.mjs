import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { ReadExrDataAsync } from "@babylonjs/core/Materials/Textures/Loaders/exrTextureLoader";
import { Scene } from "@babylonjs/core/scene";
import {
  BROOCH_MESH_NAME,
  buildBroochMeshesFromBuffer,
  parseBroochMeshBinary
} from "./broochGeometry.ts";
import {
  ENAMEL_BROOCH_SAMPLERS,
  getEnamelBroochFragmentShaderSource
} from "./broochShaders.ts";
import {
  ENAMEL_BAKED_EDGE_SAMPLERS,
  getBakedEnamelEdgeFragmentShaderSource
} from "./bakedEnamelShaders.ts";
import { ENAMEL_PIN_CATEGORY } from "./catalog.ts";
import { buildItemFromCardDetail } from "../../embed/cardDetailItem.ts";

function assertBabylonMeshWinding(mesh) {
  const pos = mesh.getVerticesData("position");
  const nor = mesh.getVerticesData("normal");
  const idx = mesh.getIndices();
  assert.ok(pos && nor && idx && idx.length >= 3, `${mesh.name} must have geometry buffers`);

  let checked = 0;
  let inverted = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const ia = idx[i] * 3;
    const ib = idx[i + 1] * 3;
    const ic = idx[i + 2] * 3;
    const abx = pos[ib] - pos[ia];
    const aby = pos[ib + 1] - pos[ia + 1];
    const abz = pos[ib + 2] - pos[ia + 2];
    const acx = pos[ic] - pos[ia];
    const acy = pos[ic + 1] - pos[ia + 1];
    const acz = pos[ic + 2] - pos[ia + 2];
    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;
    const area2 = Math.hypot(cx, cy, cz);
    if (area2 < 1e-11) continue;

    const nx = nor[ia] + nor[ib] + nor[ic];
    const ny = nor[ia + 1] + nor[ib + 1] + nor[ic + 1];
    const nz = nor[ia + 2] + nor[ib + 2] + nor[ic + 2];
    checked += 1;
    // Babylon left-handed front-facing triangles satisfy dot(crossRH(B-A, C-A), outwardNormal) < 0
    if (cx * nx + cy * ny + cz * nz >= 0) {
      inverted += 1;
    }
  }
  assert.ok(checked > 1000, `${mesh.name} should have non-degenerate triangles`);
  assert.equal(inverted, 0, `${mesh.name} has ${inverted}/${checked} inverted triangles`);
}

test("lite ENBP brooch binary builds a single <20k-tri front-facing mesh with closed bar-pin clasp", () => {
  const raw = readFileSync(resolve("public/assets/demo/enamel-pin/moon-tides.bin"));
  const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const parsed = parseBroochMeshBinary(arrayBuffer);
  assert.equal(parsed.parts.length, 1);
  assert.equal(parsed.posScale, 12500);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const meshes = buildBroochMeshesFromBuffer(scene, arrayBuffer);
    assert.equal(meshes.length, 1);
    const [body] = meshes;
    assert.equal(body.name, BROOCH_MESH_NAME);

    const triCount = (body.getIndices()?.length ?? 0) / 3;
    assert.ok(triCount >= 10000 && triCount <= 20000, `Expected 10k-20k triangles, got ${triCount}`);
    assertBabylonMeshWinding(body);

    // Verify 100% watertight consistent manifold winding across welded 3D positions
    // (catches any inside-out faces even if vertex normals were computed from flipped faces).
    {
      const pos = body.getVerticesData("position");
      const idx = body.getIndices();
      const vMap = new Map();
      const weld = new Int32Array(pos.length / 3);
      for (let i = 0; i < weld.length; i += 1) {
        const k = `${Math.round(pos[i * 3] * 1e4)},${Math.round(pos[i * 3 + 1] * 1e4)},${Math.round(pos[i * 3 + 2] * 1e4)}`;
        let id = vMap.get(k);
        if (id === undefined) {
          id = vMap.size;
          vMap.set(k, id);
        }
        weld[i] = id;
      }
      const edgeDirs = new Map();
      for (let i = 0; i < idx.length; i += 3) {
        const a = weld[idx[i]];
        const b = weld[idx[i + 1]];
        const c = weld[idx[i + 2]];
        if (a === b || b === c || c === a) continue;
        for (const [u, w] of [[a, b], [b, c], [c, a]]) {
          const lo = u < w ? u : w;
          const hi = u < w ? w : u;
          const ek = lo * 131072 + hi;
          let list = edgeDirs.get(ek);
          if (!list) {
            list = [];
            edgeDirs.set(ek, list);
          }
          list.push(u < w);
        }
      }
      let openEdges = 0;
      let inconsistentEdges = 0;
      for (const dirs of edgeDirs.values()) {
        if (dirs.length === 1) openEdges += 1;
        else if (dirs.length === 2 && dirs[0] === dirs[1]) inconsistentEdges += 1;
      }
      assert.equal(openEdges, 0, `Expected watertight manifold mesh, found ${openEdges} open edges`);
      assert.equal(inconsistentEdges, 0, `Found ${inconsistentEdges} consistently-flipped manifold seams`);
    }

    // Static hull & closed bar-pin clasp encode materials 0,1,2,3,6,7,8 (4 & 5 come from reliefTex)
    const matIds = new Set();
    const uv2 = body.getVerticesData("uv2");
    const nor = body.getVerticesData("normal");
    assert.ok(uv2 && nor, "brooch mesh must store material IDs in uv2 and normals");
    let backplatePosZ = 0;
    let goldFieldNegZ = 0;
    let blueEnamelNegZ = 0;
    for (let i = 0; i < uv2.length; i += 2) {
      const mid = Math.round(uv2[i]);
      const nz = nor[(i / 2) * 3 + 2];
      matIds.add(mid);
      if (mid === 1 && nz > 0.9) backplatePosZ += 1;
      if (mid === 3 && nz < -0.9) goldFieldNegZ += 1;
      if (mid === 2 && nz < -0.9) blueEnamelNegZ += 1;
    }
    for (const expectedMat of [0, 1, 2, 3, 6, 7, 8]) {
      assert.ok(matIds.has(expectedMat), `Expected material kind ${expectedMat} in lite brooch mesh`);
    }
    assert.ok(backplatePosZ > 50, "granulated backplate (mat 1) must face +Z (back)");
    assert.ok(goldFieldNegZ > 50, "central satin gold field (mat 3) must face -Z (front)");
    assert.ok(blueEnamelNegZ > 100, "blue vitreous enamel (mat 2) must face -Z (front)");

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("brooch studio EXR reflection probe decodes as a valid 6-face linear HDR cubemap atlas", async () => {
  const raw = readFileSync(resolve("public/assets/enamel-pin/shared/textures/ReflectionProbe_BroochStudio.exr"));
  const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const exr = await ReadExrDataAsync(arrayBuffer);

  assert.equal(exr.height, 256);
  assert.equal(exr.width, 256 * 6);
  assert.ok(exr.data && exr.data.length === exr.width * exr.height * 4);

  let maxRgb = 0;
  let minRgb = Infinity;
  for (let i = 0; i < exr.data.length; i += 4) {
    for (let c = 0; c < 3; c += 1) {
      const v = exr.data[i + c];
      assert.ok(Number.isFinite(v) && v >= 0, `EXR pixel ${i + c} must be finite non-negative`);
      if (v > maxRgb) maxRgb = v;
      if (v < minRgb) minRgb = v;
    }
  }
  assert.ok(maxRgb > 4.0, `Expected HDR studio softbox peaks > 4.0, got ${maxRgb}`);
  assert.ok(minRgb < 0.3, `Expected dark negative-fill studio wall < 0.3, got ${minRgb}`);
});

test("brooch studio shader uses standard HDR samplerCube reflection probe with relief POM, granulation, and linear output", () => {
  assert.equal(ENAMEL_BROOCH_SAMPLERS.length, 4);
  const src = getEnamelBroochFragmentShaderSource();

  assert.match(src, /uniform samplerCube reflectionTex;/);
  assert.match(src, /sampleReflectionProbe/);
  assert.match(src, /textureCubeLodEXT/);
  assert.doesNotMatch(src, /studioFrontTex|studioBackTex|backFactor/);
  assert.match(src, /sandNormalTex/);
  assert.match(src, /sandSparkleTex/);
  assert.match(src, /reliefTex/);
  assert.match(src, /traceFrontReliefParallax/);
  assert.match(src, /sampleReliefGradient/);
  assert.match(src, /tonemapPbrNeutral/);
  assert.match(src, /mix\(linearToSrgb\(mapped\),\s*mapped,\s*outputLinear\)/);
});

test("Embed SDK maps brooch_mesh_url and brooch_relief_texture on enamel_pin cardDetail", () => {
  const item = buildItemFromCardDetail("enamel_pin", {
    card: {
      id: 108,
      type: "enamel_pin",
      name: "Moon Tides Brooch",
      base_img_ui: "./moon-tides-thumb.png",
      main_texture: "./moon-tides-thumb.png",
      brooch_mesh_url: "./moon-tides.bin",
      brooch_relief_texture: "./moon-tides-relief.png"
    },
    materials: null
  });
  assert.equal(item.broochMeshUrl, "./moon-tides.bin");
  assert.equal(item.broochReliefTextureUrl, "./moon-tides-relief.png");
});

test("Embed SDK maps baked-enamel-edge cardDetail fields onto enamel_pin unified pipeline", () => {
  const item = buildItemFromCardDetail("enamel_pin", {
    card: {
      id: 209,
      type: "enamel_pin",
      name: "Yuzu Tanuki",
      base_img_ui: "./yuzu-tanuki-thumb.png",
      main_texture: "./yuzu-tanuki-thumb.png",
      base_3d_web: "./yuzu-tanuki.bin",
      masking_ink_texture: "./yuzu-tanuki-shade.png",
      normal_map_texture: "./yuzu-tanuki-normal.png",
      normal_map_texture_back: "./yuzu-tanuki-stamp.png",
      goodz_material: "baked-enamel-edge"
    },
    materials: null
  });
  assert.equal(item.broochMeshUrl, "./yuzu-tanuki.bin");
  assert.equal(item.broochReliefTextureUrl, "./yuzu-tanuki-shade.png");
  assert.equal(item.enamelNormalTextureUrl, "./yuzu-tanuki-normal.png");
  assert.equal(item.stampNormalTextureUrl, "./yuzu-tanuki-stamp.png");
  assert.equal(item.shaderStyle, "baked-enamel-edge");
});

test("Yuzu Tanuki ENBP preserves RGB555 enamel colors, copper, clasp parts and outward winding", () => {
  const raw = readFileSync(resolve("public/assets/demo/enamel-pin/yuzu-tanuki.bin"));
  const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const parsed = parseBroochMeshBinary(arrayBuffer);
  assert.equal(parsed.parts.length, 1);
  assert.equal(parsed.posScale, 12500);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const meshes = buildBroochMeshesFromBuffer(scene, arrayBuffer);
    assert.equal(meshes.length, 1);

    const [mesh] = meshes;
    const indices = mesh.getIndices();
    const totalTris = indices.length / 3;
    assertBabylonMeshWinding(mesh);

    const matIds = new Set();
    const colors = new Set();
    const itemIds = new Set();
    let reverseSatinPosZ = 0;
    let copperNegZ = 0;
    let enamelNegZ = 0;
    let baseZ = -Infinity;
    let deepestPaintZ = -Infinity;

    const pos = mesh.getVerticesData("position");
    const uv2 = mesh.getVerticesData("uv2");
    const nor = mesh.getVerticesData("normal");
    assert.ok(uv2 && nor, "Yuzu Tanuki mesh must store material kind in uv2.x and item id in uv2.y");

    for (let i = 0; i < uv2.length; i += 2) {
      const vi = i / 2;
      const kind = uv2[i];
      const item = uv2[i + 1];
      const nz = nor[vi * 3 + 2];
      itemIds.add(item);
      if (kind >= 0x8000) {
        assert.equal(item, 0, "Colored enamel belongs to the badge body");
        deepestPaintZ = Math.max(deepestPaintZ, pos[vi * 3 + 2]);
        colors.add(kind & 0x7fff);
        if (nz < -0.5) enamelNegZ += 1;
        continue;
      }
      matIds.add(kind);
      if (kind === 1 && nz > 0.9) reverseSatinPosZ += 1;
      if (kind === 6 && nz < -0.5) copperNegZ += 1;
      // The front faces -Z, so the rearmost flat copper surface is the base beneath the lacquer pools.
      if (kind === 6 && nz === -1) baseZ = Math.max(baseZ, pos[vi * 3 + 2]);
    }

    assert.ok(totalTris >= 50000 && totalTris <= 100000, `Expected 50k-100k triangles, got ${totalTris}`);
    assert.deepEqual(matIds, new Set([0, 1, 5, 6]));
    assert.deepEqual(itemIds, new Set([0, 1, 2, 3]));
    assert.equal(colors.size, 14, "Expected all 14 Yuzu Tanuki lacquer colors");
    assert.ok(deepestPaintZ < baseZ, "The metal substrate must not cover any lacquer pool");
    for (let i = 0; i < indices.length; i += 3) {
      const kind = uv2[indices[i] * 2];
      assert.equal(uv2[indices[i + 1] * 2], kind, `Mixed materials in triangle ${i / 3}`);
      assert.equal(uv2[indices[i + 2] * 2], kind, `Mixed materials in triangle ${i / 3}`);
    }
    assert.ok(reverseSatinPosZ > 200, `frosted satin backplate (kind 1) must face +Z, got ${reverseSatinPosZ}`);
    assert.ok(copperNegZ > 1000, `copper rims (kind 6) must face -Z, got ${copperNegZ}`);
    assert.ok(enamelNegZ > 1500, `colored enamel must face -Z, got ${enamelNegZ}`);

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("baked enamel supports the shared HDR probe, meniscus normals, legacy enamel and RGB555 inlays", () => {
  assert.equal(ENAMEL_BAKED_EDGE_SAMPLERS.length, 4);
  const src = getBakedEnamelEdgeFragmentShaderSource();

  assert.match(src, /uniform samplerCube reflectionTex;/);
  assert.match(src, /textureCubeLodEXT/);
  assert.match(src, /GL_OES_standard_derivatives/);
  assert.match(src, /specAaRoughness/);
  assert.match(src, /sampleReflectionProbe/);
  assert.match(src, /uniform sampler2D shadeTex;/);
  assert.match(src, /uniform sampler2D enamelNormalTex;/);
  assert.match(src, /uniform sampler2D stampTex;/);
  assert.match(src, /bool colored = vKind >= 32767\.5/);
  assert.match(src, /int kind = colored \? 2 : int\(floor\(vKind \+ 0\.5\)\)/);
  assert.match(src, /kind == 2 \|\| kind == 3/);
  assert.match(src, /if \(kind == 6\)\s*\{\s*gold = vec3\([^)]+\);\s*\}/);
  assert.match(src, /srgbToLinear\(rgb \/ 31\.0\)/);
  assert.match(src, /c = \(lacquer \+ vec3\(0\.865, 0\.93, 1\.02\) \* a \* mix\(spec, 0\.64, f\)\)/);
  assert.doesNotMatch(src, /\bglint\b/);
  assert.doesNotMatch(src, /studioTex/);
  assert.match(src, /smoothstep\(2\.0,\s*9\.0,\s*d\)/);
  assert.match(src, /pow\(max\(c,\s*vec3\(0\.0\)\),\s*vec3\(1\.315\)\)/);
  assert.match(src, /mix\(srgbOut,\s*linearForResolve,\s*outputLinear\)/);

  const sceneSource = readFileSync(resolve("src/categories/enamel-pin/scene.ts"), "utf8");
  assert.match(sceneSource, /msaaSamples:\s*4/);
  assert.match(sceneSource, /fxaaEnabled:\s*true/);

  assert.ok(
    ENAMEL_PIN_CATEGORY.sharedAssets.textures.reflectionProbeUrl.includes("ReflectionProbe_BroochStudio.exr"),
    "ENAMEL_PIN_CATEGORY must share ReflectionProbe_BroochStudio.exr across all enamel pin items"
  );
});

test("Moon Tides and Yuzu Tanuki use the correct shader and local assets", () => {
  const moon = ENAMEL_PIN_CATEGORY.items.find((it) => it.id === "demo-enamel-brooch-moon-tides");
  const tanuki = ENAMEL_PIN_CATEGORY.items.find((it) => it.id === "demo-enamel-badge-yuzu-tanuki");
  assert.ok(moon && tanuki);
  assert.equal(moon.shaderStyle ?? "brooch-vitreous", "brooch-vitreous");
  assert.equal(tanuki.shaderStyle, "baked-enamel-edge");
  const urls = Object.values(ENAMEL_PIN_CATEGORY.sharedAssets.textures);
  for (const item of [moon, tanuki]) {
    assert.equal(item.reflectionProbeUrl, undefined);
    urls.push(item.thumbnailUrl, item.broochMeshUrl, item.broochReliefTextureUrl);
  }
  urls.push(tanuki.enamelNormalTextureUrl, tanuki.stampNormalTextureUrl);
  for (const url of urls) {
    assert.ok(url, "Missing enamel pin asset URL");
    const { pathname } = new URL(url, "https://localhost");
    const file = statSync(resolve("public", `.${pathname}`));
    assert.ok(file.isFile() && file.size > 0, `Expected a non-empty asset at ${pathname}`);
  }
});
