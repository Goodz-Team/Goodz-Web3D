import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { CLEAR_CARD_CATEGORY } from "./catalog.ts";
import {
  CLEAR_CARD_MESH_NAME,
  CLEAR_CARD_UNIT_SCALE,
  createClearCardMesh,
  resolveClearCardGeometry
} from "./clearCardGeometry.ts";
import {
  CLEAR_CARD_SAMPLERS,
  getClearCardBackdropFragmentShaderSource,
  getClearCardFragmentShaderSource,
  resolveClearCardConfig
} from "./clearCardShaders.ts";
import { buildItemFromCardDetail, mapCardTypeToCategoryId } from "../../embed/cardDetailItem.ts";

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
  assert.ok(checked > 200, `${mesh.name} should have non-degenerate triangles`);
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

test("clear-card resin shader preserves refraction, cast-gold flakes, wire gilding, holo sparkles, caustics, and linear output", () => {
  assert.equal(CLEAR_CARD_SAMPLERS.length, 3);
  const src = getClearCardFragmentShaderSource();

  assert.match(src, /GL_EXT_shader_texture_lod/);
  assert.match(src, /GL_OES_standard_derivatives/);
  assert.match(src, /uniform sampler2D mouldTex;/);
  assert.match(src, /uniform sampler2D figureTex;/);
  assert.match(src, /uniform sampler2D poolTex;/);
  assert.match(src, /sdRoundedCard/);
  assert.match(src, /refract\(-eye/);
  assert.match(src, /shadeGold/);
  assert.match(src, /flakes\(/);
  assert.match(src, /wiresAt\(/);
  assert.match(src, /evalGlint\(/);
  assert.match(src, /studioBackdrop\(/);
  assert.match(src, /uniform float useBackdrop;/);
  assert.match(src, /mix\(linearToSrgb\(finalLin\),\s*finalLin,\s*outputLinear\)/);

  const backdropSrc = getClearCardBackdropFragmentShaderSource();
  assert.match(backdropSrc, /studioBackdrop\(/);
  assert.match(backdropSrc, /screenGround\(/);
  assert.match(backdropSrc, /mix\(srgb,\s*lin,\s*outputLinear\)/);

  const sceneSource = readFileSync(resolve("src/categories/clear-card/scene.ts"), "utf8");
  assert.match(sceneSource, /msaaSamples:\s*4/);
  assert.match(sceneSource, /fxaaEnabled:\s*false/);
});

test("clear-card category is registered in catalog with valid Moontide demo assets", () => {
  const catalogSource = readFileSync(resolve("src/categories/catalog.ts"), "utf8");
  assert.match(catalogSource, /CLEAR_CARD_CATEGORY/);
  assert.equal(CLEAR_CARD_CATEGORY.id, "clear_card");
  assert.equal(CLEAR_CARD_CATEGORY.name, "透卡");

  const moontide = CLEAR_CARD_CATEGORY.items.find((it) => it.id === "demo-clear-card-moontide");
  assert.ok(moontide, "CLEAR_CARD_CATEGORY must include demo-clear-card-moontide");

  for (const relPath of [
    "public/assets/demo/clear-card/moontide-mould.webp",
    "public/assets/demo/clear-card/moontide-figure.webp",
    "public/assets/demo/clear-card/moontide-thumb.webp",
    "public/assets/clear-card/shared/textures/caustic-pool.webp"
  ]) {
    assert.ok(existsSync(resolve(relPath)), `Missing expected clear-card asset: ${relPath}`);
  }
});

test("Embed SDK maps clear_card cardDetail fields and custom clear_card_config cleanly", () => {
  const customConfig = {
    halfWidth: 0.55,
    halfHeight: 1.1,
    panelOpacity: 0.75,
    wireGoldEnabled: false
  };
  const card = {
    id: 501,
    type: "clear_card",
    name: "汐 · Moontide",
    base_img_ui: "./moontide-thumb.webp",
    main_texture: "./moontide-figure.webp",
    clear_card_mould_texture: "./moontide-mould.webp",
    clear_card_caustic_texture: "./caustic-pool.webp",
    clear_card_config: customConfig
  };
  const categoryId = mapCardTypeToCategoryId(card, null);
  assert.equal(categoryId, "clear_card");

  const item = buildItemFromCardDetail(categoryId, { card, materials: null });
  assert.equal(item.figureTextureUrl, "./moontide-figure.webp");
  assert.equal(item.mouldTextureUrl, "./moontide-mould.webp");
  assert.equal(item.causticPoolUrl, "./caustic-pool.webp");
  assert.deepEqual(item.clearCardConfig, customConfig);

  const resolved = resolveClearCardConfig(customConfig);
  assert.equal(resolved.halfWidth, 0.55);
  assert.equal(resolved.halfHeight, 1.1);
  assert.equal(resolved.panelOpacity, 0.75);
  assert.equal(resolved.wireGoldEnabled, false);
});
