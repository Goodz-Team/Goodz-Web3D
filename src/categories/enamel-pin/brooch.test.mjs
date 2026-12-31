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
import {
  ENAMEL_CHARM_SAMPLERS,
  getEnamelCharmFragmentShaderSource,
  resolveEnamelCharmConfig
} from "./enamelCharmShaders.ts";
import {
  ENAMEL_PLIQUE_SAMPLERS,
  getPliqueAJourFragmentShaderSource,
  resolvePliqueAJourConfig
} from "./pliqueAJourShaders.ts";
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

test("Embed SDK maps plique-a-jour cardDetail fields and generic plique_config onto enamel_pin unified pipeline", () => {
  const customConfig = {
    unitsPerBlenderUnit: 140,
    uvSpan: [480, 480],
    halfThickness: 8,
    clutches: [{ x: 0, y: 0, radius: 38 }]
  };
  const item = buildItemFromCardDetail("enamel_pin", {
    card: {
      id: 312,
      type: "enamel_pin",
      name: "Plique-à-jour Badge",
      base_img_ui: "./plique-a-jour-thumb.png",
      main_texture: "./plique-a-jour-ink.webp",
      base_3d_web: "./plique-a-jour.bin",
      normal_map_texture: "./plique-a-jour-front.webp",
      normal_map_texture_back: "./plique-a-jour-back.webp",
      masking_ink_texture: "./plique-a-jour-data.webp",
      refraction_pattern: "./plique-a-jour-glass.webp",
      plique_config: customConfig,
      goodz_material: "plique-a-jour"
    },
    materials: null
  });
  assert.equal(item.broochMeshUrl, "./plique-a-jour.bin");
  assert.equal(item.pliqueInkTextureUrl, "./plique-a-jour-ink.webp");
  assert.equal(item.pliqueFrontTextureUrl, "./plique-a-jour-front.webp");
  assert.equal(item.pliqueBackTextureUrl, "./plique-a-jour-back.webp");
  assert.equal(item.pliqueDataTextureUrl, "./plique-a-jour-data.webp");
  assert.equal(item.pliqueGlassTextureUrl, "./plique-a-jour-glass.webp");
  assert.deepEqual(item.pliqueConfig, customConfig);
  assert.equal(item.shaderStyle, "plique-a-jour");

  const resolved = resolvePliqueAJourConfig(customConfig);
  assert.deepEqual(resolved.uvSpan, [480, 480]);
  assert.equal(resolved.clutches.length, 1);
  assert.equal(resolved.halfThickness, 8);
});

test("Plique-à-jour ENBP binary is a watertight manifold mesh with 5 raised 3D bosses and 2 rubber clutches", () => {
  const raw = readFileSync(resolve("public/assets/demo/enamel-pin/plique-a-jour.bin"));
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
    const totalTris = (mesh.getIndices()?.length ?? 0) / 3;
    assert.ok(totalTris >= 18000 && totalTris <= 26000, `Expected 18k-26k triangles, got ${totalTris}`);
    assertBabylonMeshWinding(mesh);

    // Watertight manifold edge verification across welded 3D positions
    const pos = mesh.getVerticesData("position");
    const nor = mesh.getVerticesData("normal");
    const uv2 = mesh.getVerticesData("uv2");
    const idx = mesh.getIndices();
    assert.ok(pos && nor && uv2 && idx, "Plique-à-jour mesh must have position, normal, uv2, and indices");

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
    assert.equal(openEdges, 0, `Expected watertight Plique-à-jour mesh, found ${openEdges} open edges`);
    assert.equal(inconsistentEdges, 0, `Found ${inconsistentEdges} flipped manifold seams`);

    const kinds = new Set();
    const clutchItems = new Set();
    let minFrontZ = Infinity;
    let maxBackZ = -Infinity;
    let bossVerts = 0;
    let rubberVerts = 0;

    for (let i = 0; i < uv2.length; i += 2) {
      const vi = i / 2;
      const kind = Math.round(uv2[i]);
      const item = Math.round(uv2[i + 1]);
      const z = pos[vi * 3 + 2];
      kinds.add(kind);
      if (kind === 4) {
        bossVerts += 1;
        if (z < minFrontZ) minFrontZ = z;
      }
      if (kind === 3) {
        rubberVerts += 1;
        clutchItems.add(item);
        if (z > maxBackZ) maxBackZ = z;
      }
    }

    for (const expectedKind of [0, 1, 2, 3, 4]) {
      assert.ok(kinds.has(expectedKind), `Expected material kind ${expectedKind} in Plique-à-jour mesh`);
    }
    assert.ok(bossVerts > 400, `Expected 5 raised 3D gold boss domes (>400 verts), got ${bossVerts}`);
    assert.ok(minFrontZ < -0.02, `Expected 3D bosses protruding toward -Z camera, minFrontZ=${minFrontZ}`);
    assert.ok(rubberVerts > 4000, `Expected 2 moulded rubber pin clutches, got ${rubberVerts} verts`);
    assert.ok(clutchItems.has(1) && clutchItems.has(2), "Expected both upper (#1) and lower (#2) rubber clutches");
    assert.ok(maxBackZ > 0.05, `Expected rubber clutches protruding toward +Z back, maxBackZ=${maxBackZ}`);

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("Plique-à-jour shader and catalog are fully parameterized with unified HDR probe, refraction, and POM", () => {
  assert.equal(ENAMEL_PLIQUE_SAMPLERS.length, 6);
  const src = getPliqueAJourFragmentShaderSource();

  assert.match(src, /uniform samplerCube reflectionTex;/);
  assert.match(src, /textureCubeLodEXT/);
  assert.match(src, /GL_OES_standard_derivatives/);
  assert.match(src, /uniform sampler2D inkTex;/);
  assert.match(src, /uniform sampler2D frontTex;/);
  assert.match(src, /uniform sampler2D backTex;/);
  assert.match(src, /uniform sampler2D dataTex;/);
  assert.match(src, /uniform sampler2D glassTex;/);
  assert.match(src, /uniform vec2 uvSpan;/);
  assert.match(src, /uniform vec4 bodyParams;/);
  assert.match(src, /uniform vec4 windowParams;/);
  assert.match(src, /uniform vec4 clutch0;/);
  assert.match(src, /uniform vec4 clutch3;/);
  assert.match(src, /windowNormal/);
  assert.match(src, /throughWindow/);
  assert.match(src, /traceFrontRelief/);
  assert.match(src, /traceBackRelief/);
  assert.match(src, /rubberLight/);
  assert.match(src, /uniform float backlightPower;/);
  assert.match(src, /uniform float lampPosition;/);
  assert.match(src, /mix\(srgbOut,\s*linearForResolve,\s*outputLinear\)/);
  // Ensure badge-specific coordinates and Gothic curve formulas are not hardcoded in the generic shader
  assert.doesNotMatch(src, /const float C1\s*=/);
  assert.doesNotMatch(src, /normalEdge/);
  assert.doesNotMatch(src, /smoothstep\(-235\.0/);

  const plique = ENAMEL_PIN_CATEGORY.items.find((it) => it.id === "demo-enamel-badge-plique-a-jour");
  assert.ok(plique, "ENAMEL_PIN_CATEGORY must include demo-enamel-badge-plique-a-jour");
  assert.equal(plique.shaderStyle, "plique-a-jour");
  assert.equal(plique.reflectionProbeUrl, undefined, "Plique-à-jour should reuse shared brooch studio probe");
  assert.ok(
    plique.pliqueConfig && plique.pliqueConfig.clutches?.length === 2,
    "Plique-à-jour demo item must declare its generic pliqueConfig and back clutches"
  );
  assert.ok(
    plique.pliqueInkTextureUrl &&
      plique.pliqueFrontTextureUrl &&
      plique.pliqueBackTextureUrl &&
      plique.pliqueDataTextureUrl &&
      plique.pliqueGlassTextureUrl,
    "Plique-à-jour item must register all 5 lossless WebP data textures"
  );
});

test("Embed SDK maps enamel-charm cardDetail fields and enamel_charm_config onto generic enamel_pin pipeline", () => {
  const customConfig = {
    unitsPerBlenderUnit: 270,
    modelCenter: [-91, 344, 0],
    metalColor: [0.99, 0.60, 0.19],
    backlightPower: 1.2,
    gleamStrength: 0.9,
    primaryEnamel: {
      uvSpan: [560, 560],
      mapRotationRad: -0.21823,
      restOrigin: [-52.5, 199.5],
      posedOrigin: [-91.0, 194.92]
    },
    beads: {
      items: [
        { center: [-91, 425.7, 0], radius: 49.2 },
        { center: [-91, 326.2, 0], radius: 49.2 }
      ]
    }
  };
  const item = buildItemFromCardDetail("enamel_pin", {
    card: {
      id: 415,
      type: "enamel_pin",
      name: "Ice Rabbit Keychain",
      base_img_ui: "./ice-rabbit-thumb.png",
      main_texture: "./ice-rabbit-thumb.png",
      base_3d_web: "./ice-rabbit.bin",
      refraction_pattern: "./ice-rabbit-optical.webp",
      normal_map_texture_back: "./ice-rabbit-wing.webp",
      enamel_charm_config: customConfig,
      goodz_material: "enamel-charm"
    },
    materials: null
  });
  assert.equal(item.broochMeshUrl, "./ice-rabbit.bin");
  assert.equal(item.charmOpticalTextureUrl, "./ice-rabbit-optical.webp");
  assert.equal(item.charmSecondaryOpticalTextureUrl, "./ice-rabbit-wing.webp");
  assert.deepEqual(item.charmConfig, customConfig);
  assert.equal(item.shaderStyle, "enamel-charm");

  const resolved = resolveEnamelCharmConfig(customConfig);
  assert.equal(resolved.unitsPerBlenderUnit, 270);
  assert.equal(resolved.backlightPower, 1.2);
  assert.equal(resolved.gleamStrength, 0.9);
  assert.ok(Math.abs(resolved.beads.axis[0]) < 1e-4 && Math.abs(resolved.beads.axis[1] - 1) < 1e-4);
});

test("Ice Rabbit ENBP binary preserves 5 material-family parts, vertical bead alignment, packed AO, outward winding, and watertight solid parts", () => {
  const raw = readFileSync(resolve("public/assets/demo/enamel-pin/ice-rabbit.bin"));
  const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const parsed = parseBroochMeshBinary(arrayBuffer);
  assert.equal(parsed.parts.length, 5);
  assert.equal(parsed.posScale, 12500);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const meshes = buildBroochMeshesFromBuffer(scene, arrayBuffer);
    assert.equal(meshes.length, 5);

    const kinds = new Set();
    let totalTris = 0;
    let maxAo = 0;
    let bead5SumX = 0;
    let bead5Count = 0;
    let bead6SumX = 0;
    let bead6Count = 0;
    const solidKinds = new Set([0, 2, 3, 5, 6, 7, 8, 10, 11, 12]);

    for (const mesh of meshes) {
      totalTris += (mesh.getIndices()?.length ?? 0) / 3;
      assertBabylonMeshWinding(mesh);

      const pos = mesh.getVerticesData("position");
      const uv2 = mesh.getVerticesData("uv2");
      const idx = mesh.getIndices();
      assert.ok(pos && uv2 && idx, `${mesh.name} must have position, uv2, and indices`);

      for (let i = 0; i < uv2.length; i += 2) {
        const kind = Math.round(uv2[i]);
        const ao = Math.round(uv2[i + 1]) & 0xff;
        kinds.add(kind);
        if (ao > maxAo) maxAo = ao;
        const vi = (i / 2) * 3;
        if (kind === 5) {
          bead5SumX += pos[vi];
          bead5Count += 1;
        } else if (kind === 6) {
          bead6SumX += pos[vi];
          bead6Count += 1;
        }
      }

      // Watertightness check across all closed solid material kinds in this part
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
      const edgeDirsByKind = new Map();
      for (let i = 0; i < idx.length; i += 3) {
        const kind = Math.round(uv2[idx[i] * 2]);
        if (!solidKinds.has(kind)) continue;
        const a = weld[idx[i]];
        const b = weld[idx[i + 1]];
        const c = weld[idx[i + 2]];
        if (a === b || b === c || c === a) continue;
        let edgeDirs = edgeDirsByKind.get(kind);
        if (!edgeDirs) {
          edgeDirs = new Map();
          edgeDirsByKind.set(kind, edgeDirs);
        }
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
      for (const [kind, edgeDirs] of edgeDirsByKind.entries()) {
        let openEdges = 0;
        let inconsistentEdges = 0;
        for (const dirs of edgeDirs.values()) {
          if (dirs.length === 1) openEdges += 1;
          else if (dirs.length === 2 && dirs[0] === dirs[1]) inconsistentEdges += 1;
        }
        assert.equal(openEdges, 0, `Expected watertight solid kind ${kind}, found ${openEdges} open edges`);
        assert.equal(inconsistentEdges, 0, `Found ${inconsistentEdges} flipped seams on kind ${kind}`);
      }
    }

    assert.ok(totalTris >= 90000 && totalTris <= 115000, `Expected ~102k triangles, got ${totalTris}`);
    for (let k = 0; k <= 12; k += 1) {
      assert.ok(kinds.has(k), `Expected material kind ${k} in Ice Rabbit ENBP mesh`);
    }
    assert.ok(maxAo >= 200, `Expected baked per-vertex AO in uv2.y low byte, maxAo=${maxAo}`);
    // Verify straightened vertical hanging beads centered directly on the Y-rotation axis (x = 0)
    assert.ok(bead5Count > 100 && bead6Count > 100);
    const bead5MeanX = bead5SumX / bead5Count;
    const bead6MeanX = bead6SumX / bead6Count;
    assert.ok(
      Math.abs(bead5MeanX - bead6MeanX) < 0.005,
      "Upper and lower beads must be vertically aligned"
    );
    assert.ok(
      Math.abs(bead5MeanX) < 0.005 && Math.abs(bead6MeanX) < 0.005,
      `Hanging spine must be centered on Y-rotation axis, got bead5X=${bead5MeanX}, bead6X=${bead6MeanX}`
    );

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("Generic enamel-charm split shaders use shared enamel-pin HDR ReflectionProbe and stay WebGL1/2 compliant", () => {
  assert.equal(ENAMEL_CHARM_SAMPLERS.length, 3);
  const src = getEnamelCharmFragmentShaderSource();
  const metalSrc = getEnamelCharmFragmentShaderSource("metal");
  const enamelSrc = getEnamelCharmFragmentShaderSource("enamel");
  const beadSrc = getEnamelCharmFragmentShaderSource("bead");
  const bellSrc = getEnamelCharmFragmentShaderSource("bell");
  const cordSrc = getEnamelCharmFragmentShaderSource("cord");

  assert.match(src, /GL_EXT_shader_texture_lod/);
  assert.match(src, /GL_OES_standard_derivatives/);
  assert.match(enamelSrc, /uniform sampler2D opticalTex;/);
  assert.match(enamelSrc, /uniform sampler2D secondaryOpticalTex;/);
  assert.match(metalSrc, /uniform samplerCube reflectionTex;/);
  assert.match(metalSrc, /uniform vec3 primaryDeepTint;/);
  assert.match(metalSrc, /uniform vec3 secondaryDeepTint;/);
  assert.match(enamelSrc, /uniform samplerCube reflectionTex;/);
  assert.match(enamelSrc, /uniform vec3 metalColor;/);
  assert.match(enamelSrc, /uniform vec3 primaryDeepFillTint;/);
  assert.match(enamelSrc, /uniform vec3 secondaryDeepFillTint;/);
  assert.match(beadSrc, /uniform samplerCube reflectionTex;/);
  assert.match(bellSrc, /uniform samplerCube reflectionTex;/);
  assert.match(cordSrc, /uniform samplerCube reflectionTex;/);
  assert.match(enamelSrc, /vec3 shadeEnamel\(/);
  assert.match(beadSrc, /vec3 shadeBead\(/);
  assert.match(bellSrc, /void reflectNeighborBead\(/);
  assert.match(src, /vec3 flecks\(/);
  assert.match(src, /mix\(srgbOut,\s*linearForResolve,\s*outputLinear\)/);
  // Ensure generic pipeline uses no per-item room texture, no hardcoded cord splines, no hardcoded
  // cyan/gold item tints, and stays GLSL ES 1.00 safe
  assert.doesNotMatch(src, /roomTex|wingTex|cordBend|cordArc|texelFetch|gl_VertexID|\btranspose\(/);
  assert.doesNotMatch(metalSrc, /vec3\(0\.60,\s*0\.83,\s*0\.92\)|vec3\(0\.125,\s*0\.042,\s*0\.003\)|vec3\(0\.14,\s*0\.090,\s*0\.028\)/);
  assert.doesNotMatch(enamelSrc, /vec3\(1\.78,\s*1\.09,\s*1\.01\)|vec3\(0\.20,\s*0\.91,\s*0\.99\)|vec3\(0\.179,\s*0\.132,\s*0\.069\)/);
  assert.doesNotMatch(beadSrc, /vec3\(0\.03,\s*0\.36,\s*0\.43\)|vec3\(1\.12,\s*1\.54,\s*1\.72\)/);
  assert.doesNotMatch(bellSrc, /for\s*\(\s*int\s+j\s*=\s*0\s*;\s*j\s*<\s*5/);

  // Verify non-cyan / non-gold palette auto-derives scatter/sheen tints with zero ice-blue leak
  const sakuraResolved = resolveEnamelCharmConfig({
    metalColor: [0.92, 0.94, 0.96],
    primaryEnamel: {
      lightTint: [1.0, 0.88, 0.92],
      deepTint: [0.95, 0.24, 0.44]
    },
    beads: {
      lightTint: [1.0, 0.82, 0.88],
      deepTint: [0.94, 0.22, 0.42]
    },
    cord: {
      primaryColor: [0.85, 0.22, 0.38],
      secondaryColor: [0.98, 0.52, 0.66]
    }
  });
  assert.ok(
    sakuraResolved.primaryEnamel.fillTint[0] > sakuraResolved.primaryEnamel.fillTint[2],
    "Custom ruby/sakura primaryEnamel must auto-derive warm fillTint without cyan leak"
  );
  assert.ok(
    sakuraResolved.primaryEnamel.deepFillTint[0] > sakuraResolved.primaryEnamel.deepFillTint[1] * 2,
    "Custom ruby/sakura primaryEnamel must auto-derive saturated deepFillTint"
  );
  assert.ok(
    sakuraResolved.beads.scatterTint[0] > sakuraResolved.beads.scatterTint[2],
    "Custom ruby/sakura beads must auto-derive scatterTint without cyan leak"
  );
  assert.ok(
    sakuraResolved.cord.sheenColor[0] > sakuraResolved.cord.sheenColor[2],
    "Custom crimson/sakura cord must auto-derive sheenColor without cyan leak"
  );

  const iceRabbit = ENAMEL_PIN_CATEGORY.items.find((it) => it.id === "demo-enamel-keychain-ice-rabbit");
  assert.ok(iceRabbit, "ENAMEL_PIN_CATEGORY must include demo-enamel-keychain-ice-rabbit");
  assert.equal(iceRabbit.shaderStyle, "enamel-charm");
  assert.ok(
    iceRabbit.charmOpticalTextureUrl && iceRabbit.charmSecondaryOpticalTextureUrl && iceRabbit.charmConfig,
    "Ice Rabbit item must register generic enamel-charm optical textures and config"
  );
  assert.match(
    iceRabbit.reflectionProbeUrl ?? "",
    /ReflectionProbe_FeatherWashiStudio\.exr$/,
    "Ice Rabbit item must reference the dedicated FeatherWashiStudio HDR reflection probe"
  );
});

test("FeatherWashiStudio EXR reflection probe decodes as a valid 6-face linear HDR cubemap atlas", async () => {
  const raw = readFileSync(
    resolve("public/assets/enamel-pin/shared/textures/ReflectionProbe_FeatherWashiStudio.exr")
  );
  const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const decoded = await ReadExrDataAsync(arrayBuffer);
  assert.equal(decoded.width, 1536);
  assert.equal(decoded.height, 256);
  assert.ok(decoded.data.length === 1536 * 256 * 4);
  let maxLum = 0;
  for (let i = 0; i < decoded.data.length; i += 4) {
    const lum = 0.2126 * decoded.data[i] + 0.7152 * decoded.data[i + 1] + 0.0722 * decoded.data[i + 2];
    if (lum > maxLum) maxLum = lum;
  }
  assert.ok(maxLum > 4.0 && maxLum < 12.0, `Expected linear HDR peak in (4, 12), got ${maxLum}`);
});
