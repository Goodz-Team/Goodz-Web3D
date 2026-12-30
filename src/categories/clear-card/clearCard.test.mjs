import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0";
import { CLEAR_CARD_CATEGORY } from "./catalog.ts";
import {
  CLEAR_CARD_MESH_NAME,
  CLEAR_CARD_UNIT_SCALE,
  createClearCardMesh,
  resolveClearCardGeometry,
  triangulatePolygon2D
} from "./clearCardGeometry.ts";
import {
  CLEAR_CARD_METAL_PRESETS,
  CLEAR_CARD_SAMPLERS,
  encodeBackdropPreset,
  encodeEdgeMetalMode,
  getClearCardBackdropFragmentShaderSource,
  getClearCardFragmentShaderSource,
  resolveClearCardConfig,
  resolveClearCardMetalPalette
} from "./clearCardShaders.ts";
import { buildItemFromCardDetail, mapCardTypeToCategoryId } from "../../embed/cardDetailItem.ts";

function assertBabylonMeshWinding(mesh, minTriangles = 200) {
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
  assert.ok(checked >= minTriangles, `${mesh.name} should have at least ${minTriangles} non-degenerate triangles, got ${checked}`);
  assert.equal(inverted, 0, `${mesh.name} has ${inverted}/${checked} inverted triangles`);
}

function assertWatertightManifold(mesh) {
  const pos = mesh.getVerticesData("position");
  const idx = mesh.getIndices();
  assert.ok(pos && idx, `${mesh.name} must have positions and indices`);

  const vMap = new Map();
  const weld = new Int32Array(pos.length / 3);
  for (let i = 0; i < weld.length; i += 1) {
    const k = `${Math.round(pos[i * 3] * 1e5)},${Math.round(pos[i * 3 + 1] * 1e5)},${Math.round(pos[i * 3 + 2] * 1e5)}`;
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
    for (const [u, w] of [
      [a, b],
      [b, c],
      [c, a]
    ]) {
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
  assert.equal(openEdges, 0, `Expected watertight slab mesh, found ${openEdges} open edges`);
  assert.equal(inconsistentEdges, 0, `Found ${inconsistentEdges} flipped manifold seams`);
}

test("procedural clear-card slab mesh is a watertight 1:2.4 rounded-rect manifold with outward Babylon winding", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const mesh = createClearCardMesh(scene);
    assert.equal(mesh.name, CLEAR_CARD_MESH_NAME);
    assertBabylonMeshWinding(mesh);
    assertWatertightManifold(mesh);

    const bounds = mesh.getBoundingInfo().boundingBox;
    const width = bounds.maximum.x - bounds.minimum.x;
    const height = bounds.maximum.y - bounds.minimum.y;
    const thickness = bounds.maximum.z - bounds.minimum.z;
    assert.ok(Math.abs(width - 1.0 * CLEAR_CARD_UNIT_SCALE) < 1e-4, `Unexpected width ${width}`);
    assert.ok(Math.abs(height - 2.4 * CLEAR_CARD_UNIT_SCALE) < 1e-4, `Unexpected height ${height}`);
    assert.ok(Math.abs(thickness - 0.03 * CLEAR_CARD_UNIT_SCALE) < 1e-4, `Unexpected thickness ${thickness}`);

    const geom = resolveClearCardGeometry({ halfWidth: 0.6, halfHeight: 0.9, cornerRadius: 0.9 });
    assert.ok(geom.cornerRadius < geom.halfWidth, "cornerRadius must clamp safely below halfWidth");

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("arbitrary concave die-cut silhouette polygon builds a watertight 3D beveled manifold mesh regardless of input winding", () => {
  // Concave ticket-notched arch silhouette (given deliberately in CW order to verify auto-CCW normalization)
  const concaveTicketCW = [
    [0, 1.05],
    [0.45, 0.92],
    [0.52, 0.55],
    [0.52, 0.12],
    [0.40, 0.0], // concave right ticket notch
    [0.52, -0.12],
    [0.52, -0.98],
    [-0.52, -0.98],
    [-0.52, -0.12],
    [-0.40, 0.0], // concave left ticket notch
    [-0.52, 0.12],
    [-0.52, 0.55],
    [-0.45, 0.92]
  ];

  // Verify ear-clipping triangle count = N - 2
  const ccwPts = [...concaveTicketCW].reverse().map(([x, y]) => ({ x, y }));
  const tris = triangulatePolygon2D(ccwPts);
  assert.equal(tris.length, (concaveTicketCW.length - 2) * 3);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const mesh = createClearCardMesh(scene, {
      silhouettePoints: concaveTicketCW,
      halfThickness: 0.018,
      bevelWidth: 0.005
    });
    assert.equal(mesh.metadata?.clearCardCustomSilhouette, true);
    assertBabylonMeshWinding(mesh, 80);
    assertWatertightManifold(mesh);

    const bounds = mesh.getBoundingInfo().boundingBox;
    assert.ok(Math.abs(bounds.maximum.x - 0.52 * CLEAR_CARD_UNIT_SCALE) < 1e-4);
    assert.ok(Math.abs(bounds.maximum.y - 1.05 * CLEAR_CARD_UNIT_SCALE) < 1e-4);
    assert.ok(Math.abs(bounds.maximum.z - 0.018 * CLEAR_CARD_UNIT_SCALE) < 1e-4);

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("generic clear-card resin shader supports all 6 samplers, alloys, craft masks, double-sided print, and backdrops", () => {
  assert.equal(CLEAR_CARD_SAMPLERS.length, 6);
  const src = getClearCardFragmentShaderSource();

  assert.match(src, /GL_EXT_shader_texture_lod/);
  assert.match(src, /GL_OES_standard_derivatives/);
  for (const sampler of CLEAR_CARD_SAMPLERS) {
    assert.match(src, new RegExp(`uniform sampler2D ${sampler};`), `Missing sampler ${sampler}`);
  }
  assert.match(src, /uniform vec4 featureFlags;/);
  assert.match(src, /uniform vec4 printParams;/);
  assert.match(src, /uniform vec4 backdropParams;/);
  assert.match(src, /uniform vec3 alloyStop0;/);
  assert.match(src, /uniform vec3 alloyStop3;/);
  assert.match(src, /uniform vec4 holoParams;/);
  assert.match(src, /sdRoundedCard/);
  assert.match(src, /refract\(-eye/);
  assert.match(src, /sampleFrontArt/);
  assert.match(src, /sampleBackArt/);
  assert.match(src, /sampleEffectMask/);
  assert.match(src, /shadeMetal/);
  assert.match(src, /evalGoldFlakeSample/);
  assert.match(src, /flakes\(/);
  assert.match(src, /wiresAt\(/);
  assert.match(src, /evalGlint\(/);
  assert.match(src, /clearSide/);
  assert.match(src, /studioBackdrop\(/);
  assert.match(src, /uniform float useBackdrop;/);
  assert.match(src, /mix\(linearToSrgb\(finalLin\),\s*finalLin,\s*outputLinear\)/);

  const backdropSrc = getClearCardBackdropFragmentShaderSource();
  assert.match(backdropSrc, /studioBackdrop\(/);
  assert.match(backdropSrc, /screenGround\(/);
  assert.match(backdropSrc, /uniform vec4 backdropParams;/);
  assert.match(backdropSrc, /mix\(srgb,\s*lin,\s*outputLinear\)/);

  const sceneSource = readFileSync(resolve("src/categories/clear-card/scene.ts"), "utf8");
  assert.match(sceneSource, /msaaSamples:\s*4/);
  assert.match(sceneSource, /fxaaEnabled:\s*false/);
});

test("metallic alloy presets, backdrop/edge encoders, and frameless/double-sided config resolution work generically", () => {
  for (const preset of ["gold", "silver", "rose-gold", "champagne", "gunmetal", "holo-silver"]) {
    const pal = resolveClearCardMetalPalette(preset);
    assert.equal(pal.stops.length, 4);
    assert.equal(pal.flakeTint.length, 3);
    assert.equal(pal.glintColor.length, 3);
  }
  assert.ok(CLEAR_CARD_METAL_PRESETS["holo-silver"].holoStrength > 0.5);
  assert.equal(CLEAR_CARD_METAL_PRESETS.gold.holoStrength, 0);

  const customPalette = resolveClearCardMetalPalette("gold", {
    stops: [
      [0.1, 0.2, 0.3],
      [0.4, 0.5, 0.6],
      [0.7, 0.8, 0.9],
      [1.1, 1.2, 1.3]
    ],
    holoStrength: 0.45
  });
  assert.deepEqual(customPalette.stops[1], [0.4, 0.5, 0.6]);
  assert.equal(customPalette.holoStrength, 0.45);
  assert.deepEqual(customPalette.glintColor, [0.7, 0.8, 0.9]);

  // Frameless clear card defaults artRect to full slab bounds; double-sided auto-activates when back art exists.
  const framelessDouble = resolveClearCardConfig(
    { halfWidth: 0.6, halfHeight: 0.85, metalPreset: "silver", edgeMetalMode: "clear" },
    { hasMould: false, hasBackFigure: true }
  );
  assert.deepEqual(framelessDouble.artRect, [0, 0, 1.2, 1.7]);
  assert.deepEqual(framelessDouble.backArtRect, [0, 0, 1.2, 1.7]);
  assert.equal(framelessDouble.printMode, "double-sided");
  assert.equal(framelessDouble.metalPreset, "silver");
  assert.equal(encodeEdgeMetalMode(framelessDouble.edgeMetalMode), 2);

  assert.equal(encodeBackdropPreset("patterned-studio"), 0);
  assert.equal(encodeBackdropPreset("matte-studio"), 1);
  assert.equal(encodeBackdropPreset("dark-studio"), 2);
  assert.equal(encodeBackdropPreset("transparent"), 3);
});

test("clear-card category is registered in catalog with valid Moontide demo assets", () => {
  const catalogSource = readFileSync(resolve("src/categories/catalog.ts"), "utf8");
  assert.match(catalogSource, /CLEAR_CARD_CATEGORY/);
  assert.equal(CLEAR_CARD_CATEGORY.id, "clear_card");
  assert.equal(CLEAR_CARD_CATEGORY.name, "透卡");

  const moontide = CLEAR_CARD_CATEGORY.items.find((it) => it.id === "demo-clear-card-moontide");
  assert.ok(moontide, "CLEAR_CARD_CATEGORY must include demo-clear-card-moontide");

  for (const relPath of [
    "public/assets/clear-card/shared/models/clear-card-slab.glb",
    "public/assets/demo/clear-card/moontide-mould.webp",
    "public/assets/demo/clear-card/moontide-figure.webp",
    "public/assets/demo/clear-card/moontide-thumb.webp",
    "public/assets/clear-card/shared/textures/caustic-pool.webp"
  ]) {
    assert.ok(existsSync(resolve(relPath)), `Missing expected clear-card asset: ${relPath}`);
  }
});

test("ready-made clear-card slab GLB imports cleanly via Babylon glTF 2.0 loader with exact 1:2.4 dimensions", async () => {
  const glbPath = resolve("public/assets/clear-card/shared/models/clear-card-slab.glb");
  assert.ok(existsSync(glbPath), `Missing exported clear-card GLB: ${glbPath}`);
  assert.match(CLEAR_CARD_CATEGORY.sharedAssets.models.slabModelUrl, /clear-card-slab\.glb$/);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const result = await ImportMeshAsync(new Uint8Array(readFileSync(glbPath)), scene, {
      pluginExtension: ".glb"
    });
    const slab = result.meshes.find((m) => m.getTotalVertices() > 0);
    assert.ok(slab, "Imported clear-card GLB must contain a slab mesh");
    assert.equal(slab.name, CLEAR_CARD_MESH_NAME);
    assert.ok(slab.computeWorldMatrix(true).determinant() < 0, "glTF __root__ applies RH->LH Z-flip");

    const size = slab.getBoundingInfo().boundingBox.maximum.subtract(
      slab.getBoundingInfo().boundingBox.minimum
    );
    assert.ok(Math.abs(size.x - 1.0 * CLEAR_CARD_UNIT_SCALE) < 1e-4);
    assert.ok(Math.abs(size.y - 2.4 * CLEAR_CARD_UNIT_SCALE) < 1e-4);
    assert.ok(Math.abs(size.z - 0.03 * CLEAR_CARD_UNIT_SCALE) < 1e-4);

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("Embed SDK maps full generic clear_card fields (double-sided, craft masks, tint map, custom GLB, alloy hint)", () => {
  const customConfig = {
    halfWidth: 0.55,
    halfHeight: 1.1,
    panelOpacity: 0.75,
    wireGoldEnabled: true,
    backdropPreset: "matte-studio"
  };
  const card = {
    id: 501,
    type: "clear_card",
    name: "Sakura Silver Clear Card",
    base_img_ui: "./thumb.webp",
    base_3d_web: "./custom-arch.glb",
    goodz_material: "holo-silver",
    main_texture: "./front.webp",
    main_texture_back: "./back.webp",
    clear_card_mould_texture: "./mould.webp",
    hot_stamping_texture: "./craft-mask.webp",
    coating_texture: "./rainbow-tint.webp",
    clear_card_caustic_texture: "./caustic.webp",
    clear_card_config: customConfig
  };
  const categoryId = mapCardTypeToCategoryId(card, null);
  assert.equal(categoryId, "clear_card");

  const item = buildItemFromCardDetail(categoryId, { card, materials: null });
  assert.equal(item.modelUrl, "./custom-arch.glb");
  assert.equal(item.figureTextureUrl, "./front.webp");
  assert.equal(item.backFigureTextureUrl, "./back.webp");
  assert.equal(item.mouldTextureUrl, "./mould.webp");
  assert.equal(item.effectMaskTextureUrl, "./craft-mask.webp");
  assert.equal(item.tintMapTextureUrl, "./rainbow-tint.webp");
  assert.equal(item.causticPoolUrl, "./caustic.webp");
  assert.equal(item.clearCardConfig?.metalPreset, "holo-silver");
  assert.equal(item.clearCardConfig?.backdropPreset, "matte-studio");

  // Frameless card (no mould) without clear_card_config works cleanly
  const frameless = buildItemFromCardDetail("clear_card", {
    card: {
      id: 502,
      type: "clear_card",
      name: "Frameless Acrylic Card",
      base_img_ui: "./front.webp",
      main_texture: "./front.webp"
    },
    materials: null
  });
  assert.equal(frameless.figureTextureUrl, "./front.webp");
  assert.equal(frameless.mouldTextureUrl, undefined);
});
