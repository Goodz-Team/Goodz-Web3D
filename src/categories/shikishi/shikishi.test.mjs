import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/loaders/glTF/2.0";
import { SHIKISHI_CATEGORY } from "./catalog.ts";
import {
  createShikishiMesh,
  resolveShikishiDimensions,
  SHIKISHI_MESH_NAME,
  SHIKISHI_NORMALIZED_HEIGHT,
  SHIKISHI_UNIT_SCALE
} from "./shikishiGeometry.ts";
import {
  computeShikishiArtRect,
  encodeShikishiFoilFinish,
  encodeShikishiSignatureFinish,
  getShikishiBackdropFragmentShaderSource,
  getShikishiFragmentShaderSource,
  resolveShikishiConfig,
  SHIKISHI_BACKDROP_SAMPLERS,
  SHIKISHI_SAMPLERS
} from "./shikishiShaders.ts";
import {
  createShikishiGrainTexture,
  createShikishiSignatureTextTexture,
  splitShikishiSignatureLines
} from "./shikishiTextures.ts";
import { buildItemFromCardDetail, mapCardTypeToCategoryId } from "../../embed/cardDetailItem.ts";

function assertBabylonMeshWinding(mesh, minTriangles = 10000) {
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
    if (area2 < 1e-12) continue;

    const nx = nor[ia] + nor[ib] + nor[ic];
    const ny = nor[ia + 1] + nor[ib + 1] + nor[ic + 1];
    const nz = nor[ia + 2] + nor[ib + 2] + nor[ic + 2];
    checked += 1;
    // Babylon left-handed front-facing triangles satisfy dot(crossRH(B-A, C-A), outwardNormal) < 0
    if (cx * nx + cy * ny + cz * nz >= 0) {
      inverted += 1;
    }
  }
  assert.ok(
    checked >= minTriangles,
    `${mesh.name} should have at least ${minTriangles} non-degenerate triangles, got ${checked}`
  );
  assert.equal(inverted, 0, `${mesh.name} has ${inverted}/${checked} inverted triangles`);
}

test("procedural Copic Shikishi mesh preserves 182x212x2 mm proportions, all 8 material kinds, and outward Babylon winding", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const mesh = createShikishiMesh(scene);
    assert.equal(mesh.name, SHIKISHI_MESH_NAME);
    assertBabylonMeshWinding(mesh, 3000);

    const dims = resolveShikishiDimensions();
    const bounds = mesh.getBoundingInfo().boundingBox;
    const width = bounds.maximum.x - bounds.minimum.x;
    const height = bounds.maximum.y - bounds.minimum.y;
    const thickness = bounds.maximum.z - bounds.minimum.z;

    const expectedWidth = 2 * dims.hx * SHIKISHI_UNIT_SCALE;
    const expectedHeight = SHIKISHI_NORMALIZED_HEIGHT * SHIKISHI_UNIT_SCALE;
    const expectedThickness = 2 * dims.hz * SHIKISHI_UNIT_SCALE;

    assert.ok(Math.abs(width - expectedWidth) < 0.002, `Unexpected width ${width} vs ${expectedWidth}`);
    assert.ok(Math.abs(height - expectedHeight) < 0.002, `Unexpected height ${height} vs ${expectedHeight}`);
    assert.ok(
      Math.abs(thickness - expectedThickness) < 0.001,
      `Unexpected thickness ${thickness} vs ${expectedThickness}`
    );

    const uv2 = mesh.getVerticesData("uv2");
    assert.ok(uv2 && uv2.length > 0, "uv2 must carry Shikishi material kind IDs");
    const kinds = new Set();
    for (let i = 0; i < uv2.length; i += 2) {
      kinds.add(Math.round(uv2[i]));
    }
    for (const expectedKind of [-1, 0, 1, 2, 3, 4, 5, 6]) {
      assert.ok(kinds.has(expectedKind), `Missing material kind ${expectedKind} in Shikishi mesh`);
    }

    const customMesh = createShikishiMesh(scene, {
      widthMm: 242,
      heightMm: 272,
      depthMm: 2.4,
      foilMm: 2.5
    });
    assertBabylonMeshWinding(customMesh, 3000);

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("ready-made Shikishi GLB imports cleanly via Babylon glTF 2.0 loader with exact dimensions and all 8 uv2 material kinds", async () => {
  const glbPath = resolve("public/assets/shikishi/shared/models/shikishi-182x212.glb");
  assert.ok(existsSync(glbPath), `Missing exported Shikishi GLB: ${glbPath}`);

  const glbBytes = readFileSync(glbPath);
  assert.ok(glbBytes.length < 200 * 1024, `Expected compact Shikishi GLB (<200 KB), got ${glbBytes.length} bytes`);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const result = await ImportMeshAsync(new Uint8Array(glbBytes), scene, {
      pluginExtension: ".glb"
    });
    const board = result.meshes.find((m) => m.getTotalVertices() > 0);
    assert.ok(board, "Imported Shikishi GLB must contain a geometry mesh");
    assert.equal(board.name, SHIKISHI_MESH_NAME);
    assert.ok(board.getTotalVertices() >= 1500 && board.getTotalVertices() <= 6000);
    assert.ok(board.getTotalIndices() >= 9000);
    assert.ok(board.computeWorldMatrix(true).determinant() < 0, "glTF __root__ applies RH->LH Z-flip");

    const dims = resolveShikishiDimensions();
    const bb = board.getBoundingInfo().boundingBox;
    const size = bb.maximum.subtract(bb.minimum);
    assert.ok(Math.abs(size.x - 2 * dims.hx * SHIKISHI_UNIT_SCALE) < 0.002);
    assert.ok(Math.abs(size.y - SHIKISHI_NORMALIZED_HEIGHT * SHIKISHI_UNIT_SCALE) < 0.002);
    assert.ok(Math.abs(size.z - 2 * dims.hz * SHIKISHI_UNIT_SCALE) < 0.001);

    const uv2 = board.getVerticesData("uv2");
    assert.ok(uv2 && uv2.length > 0, "Imported Shikishi GLB must preserve TEXCOORD_1 as uv2");
    const kinds = new Set();
    for (let i = 0; i < uv2.length; i += 2) {
      kinds.add(Math.round(uv2[i]));
    }
    for (const expectedKind of [-1, 0, 1, 2, 3, 4, 5, 6]) {
      assert.ok(kinds.has(expectedKind), `Imported Shikishi GLB missing material kind ${expectedKind}`);
    }

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("Shikishi shaders, dynamic text signature generator, and procedural grain texture support batch customization", () => {
  assert.equal(SHIKISHI_SAMPLERS.length, 4);
  assert.equal(SHIKISHI_BACKDROP_SAMPLERS.length, 0);

  const boardSrc = getShikishiFragmentShaderSource();
  assert.match(boardSrc, /GL_OES_standard_derivatives/);
  for (const sampler of SHIKISHI_SAMPLERS) {
    assert.match(boardSrc, new RegExp(`uniform sampler2D ${sampler};`), `Missing sampler ${sampler}`);
  }
  assert.match(boardSrc, /handSign/);
  assert.match(boardSrc, /envGold\(/);
  assert.match(boardSrc, /toSilverTone\(/);
  assert.match(boardSrc, /uniform vec4 finishParams;/);
  assert.doesNotMatch(boardSrc, /uniform\s+[^;\n]+;[^\n]*;/, "Avoid semicolons inside GLSL uniform trailing comments (Babylon preprocessor splits on ';')");
  assert.match(boardSrc, /mix\(vec3\(1\.0\),\s*rawArt\.rgb,\s*rawArt\.a\)/);
  assert.match(boardSrc, /mix\(clampedSrgb,\s*lin,\s*outputLinear\)/);

  const backdropSrc = getShikishiBackdropFragmentShaderSource();
  assert.match(backdropSrc, /uniform vec3 backdropColor;/);
  assert.match(backdropSrc, /halfPlane\(/);
  assert.match(backdropSrc, /mix\(srgb,\s*lin,\s*outputLinear\)/);

  const sceneSource = readFileSync(resolve("src/categories/shikishi/scene.ts"), "utf8");
  assert.match(sceneSource, /msaaSamples:\s*4/);
  assert.match(sceneSource, /fxaaEnabled:\s*false/);
  assert.match(sceneSource, /gamma:\s*0/);

  assert.deepEqual(splitShikishiSignatureLines("花咲\nひより"), ["花咲", "ひより"]);
  assert.deepEqual(splitShikishiSignatureLines("花咲 ひより"), ["花咲", "ひより"]);
  assert.deepEqual(splitShikishiSignatureLines("樱吹雪"), ["樱吹雪"]);
  assert.deepEqual(splitShikishiSignatureLines("   "), []);

  assert.equal(encodeShikishiSignatureFinish("gold"), 0);
  assert.equal(encodeShikishiSignatureFinish("silver"), 1);
  assert.equal(encodeShikishiSignatureFinish("vermilion"), 2);
  assert.equal(encodeShikishiFoilFinish("gold"), 0);
  assert.equal(encodeShikishiFoilFinish("silver"), 1);

  const dims = resolveShikishiDimensions();
  const [cLeft, cTop, cSpanX, cSpanY] = computeShikishiArtRect(dims, 1162, 1354, "cover", 0);
  assert.ok(cLeft < 0 && cTop > 0 && cSpanX > 0 && cSpanY < 0);
  assert.ok(cSpanX >= 2 * (dims.hx - dims.rim) - 1e-4);
  assert.ok(-cSpanY >= 2 * (dims.hy - dims.rim) - 1e-4);

  const [, , fitSpanX, fitSpanY] = computeShikishiArtRect(dims, 500, 1000, "contain", 4);
  assert.ok(fitSpanX <= 2 * (dims.hx - dims.rim - 4 * dims.mm) + 1e-4);
  assert.ok(-fitSpanY <= 2 * (dims.hy - dims.rim - 4 * dims.mm) + 1e-4);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const grainTex = createShikishiGrainTexture(scene);
    assert.equal(grainTex.getSize().width, 1024);
    assert.equal(grainTex.getSize().height, 1024);
    grainTex.dispose();

    const sigTex = createShikishiSignatureTextTexture(scene, "绯雪\nひゆ", {
      angleDeg: -10,
      scale: 1.05
    });
    assert.equal(sigTex.getSize().width, 1024);
    assert.equal(sigTex.getSize().height, 854);
    sigTex.dispose();

    scene.dispose();
  } finally {
    engine.dispose();
  }
});

test("Shikishi category is registered in catalog with ready-made GLB and valid Sakura Blizzard assets", () => {
  const catalogSource = readFileSync(resolve("src/categories/catalog.ts"), "utf8");
  assert.match(catalogSource, /SHIKISHI_CATEGORY/);
  assert.equal(SHIKISHI_CATEGORY.id, "shikishi");
  assert.equal(SHIKISHI_CATEGORY.name, "色纸");
  assert.match(SHIKISHI_CATEGORY.sharedAssets.models.boardModelUrl, /shikishi-182x212\.glb$/);

  const sakuraLong = SHIKISHI_CATEGORY.items.find((it) => it.id === "demo-shikishi-sakura-long");
  assert.ok(sakuraLong, "SHIKISHI_CATEGORY must include demo-shikishi-sakura-long");

  const cfg = resolveShikishiConfig(sakuraLong.shikishiConfig);
  assert.equal(cfg.artMode, "lineart");
  assert.equal(cfg.dimensions.widthMm, 182);
  assert.equal(cfg.dimensions.heightMm, 212);

  for (const relPath of [
    "public/assets/shikishi/shared/models/shikishi-182x212.glb",
    "public/assets/demo/shikishi/sakura-long-front.webp",
    "public/assets/demo/shikishi/sakura-autograph.webp",
    "public/assets/demo/shikishi/sakura-long-thumb.webp",
    "public/assets/shikishi/shared/textures/gold-flakes.webp"
  ]) {
    assert.ok(existsSync(resolve(relPath)), `Missing expected shikishi asset: ${relPath}`);
  }
});

test("Embed SDK maps batch shikishi cardDetail fields (character image + desired signature text + custom GLB)", () => {
  // Minimal 2-field batch creation: character image + desired text
  const batchCard = {
    id: 600,
    type: "shikishi",
    name: "Batch Character Shikishi",
    base_img_ui: "./char.webp",
    main_texture: "./char.webp",
    shikishi_signature_text: "星野\n爱",
    shikishi_signature_texture: "./unused-fallback.webp"
  };
  const batchItem = buildItemFromCardDetail(mapCardTypeToCategoryId(batchCard, null), {
    card: batchCard,
    materials: null
  });
  assert.equal(batchItem.frontTextureUrl, "./char.webp");
  assert.equal(batchItem.signatureText, "星野\n爱");
  assert.equal(batchItem.signatureTextureUrl, undefined);

  // Full explicit override payload including custom GLB & styling
  const card = {
    id: 601,
    type: "shikishi",
    name: "Sakura Blizzard Shikishi",
    base_img_ui: "./thumb.webp",
    base_3d_web: "./custom-board.glb",
    main_texture: "./front.webp",
    goodz_material: "color",
    shikishi_signature_texture: "./signature.webp",
    shikishi_flakes_texture: "./flakes.webp",
    shikishi_config: {
      widthMm: 242,
      heightMm: 272,
      foilMm: 2.5,
      artFit: "contain",
      signatureFinish: "vermilion",
      foilFinish: "silver",
      shadowStrength: 0.8
    }
  };
  const item = buildItemFromCardDetail(mapCardTypeToCategoryId(card, null), {
    card,
    materials: null
  });
  assert.equal(item.modelUrl, "./custom-board.glb");
  assert.equal(item.frontTextureUrl, "./front.webp");
  assert.equal(item.signatureTextureUrl, "./signature.webp");
  assert.equal(item.goldFlakesTextureUrl, "./flakes.webp");
  assert.equal(item.shikishiConfig?.artMode, "color");
  assert.equal(item.shikishiConfig?.artFit, "contain");
  assert.equal(item.shikishiConfig?.signatureFinish, "vermilion");
  assert.equal(item.shikishiConfig?.foilFinish, "silver");

  // Fallback mapping: hot_stamping_texture -> signatureTextureUrl when shikishi_signature_text/texture omitted
  const fallback = buildItemFromCardDetail("shikishi", {
    card: {
      id: 602,
      type: "shikishi",
      name: "Signed Shikishi",
      base_img_ui: "./front.webp",
      main_texture: "./front.webp",
      hot_stamping_texture: "./sig-fallback.webp"
    },
    materials: null
  });
  assert.equal(fallback.signatureTextureUrl, "./sig-fallback.webp");
});
