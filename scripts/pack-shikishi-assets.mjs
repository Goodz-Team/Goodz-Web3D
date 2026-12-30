#!/usr/bin/env node
/**
 * Packs the Shikishi (色纸) category shared & demo assets into
 * public/assets/shikishi/shared/textures/ and public/assets/demo/shikishi/:
 *
 *  1. sakura-long-front.webp (1162×1354 lossless WebP)
 *     Long-haired Copic monochrome lineart portrait for the front Copic board.
 *
 *  2. sakura-autograph.webp  (1536×1280 lossless WebP)
 *     Exact pressure-curve metallic gold pen signature ("花咲 ひより") mask.
 *
 *  3. gold-flakes.webp       (1808×2048 lossless WebP, <= 2048 max edge)
 *     Exact seeded polygonal gold-leaf speckle mask for the traditional golden washi back.
 *
 *  4. sakura-long-thumb.webp (512×512 transparent cutout catalog thumbnail)
 *     Cleanly cropped gold-bordered Shikishi board thumbnail from the reference render.
 *
 * Usage:
 *   node scripts/pack-shikishi-assets.mjs [--src-dir <shikishi-dir>]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createCanvas } = require("canvas");

const DEFAULT_SRC_DIR =
  "D:/workspace/codex/p/2026-12-30/https-copic-jp-product-shikishi-https";
const srcArgIndex = process.argv.indexOf("--src-dir");
const srcDir =
  srcArgIndex >= 0 && process.argv[srcArgIndex + 1]
    ? resolve(process.argv[srcArgIndex + 1])
    : resolve(DEFAULT_SRC_DIR);

const SHARED_OUT_DIR = resolve("public/assets/shikishi/shared/textures");
const DEMO_OUT_DIR = resolve("public/assets/demo/shikishi");
mkdirSync(SHARED_OUT_DIR, { recursive: true });
mkdirSync(DEMO_OUT_DIR, { recursive: true });

function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Generates the exact pressure-curve signature ("花咲 ひより") mask from the reference paper.js.
 */
function buildAutographCanvas() {
  const w = 1536;
  const h = 1280;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(6, -1.2, -0.38, 5.76, 90, 272);
  const rand = randomGenerator(204);
  const lines = [
    // 花
    [[0, 27, 3.5], [5, 26.5, 5.6], [28, 22, 5.1], [61, 18, 4.4], [91, 16, 5.2], [99, 16.5, 2.6]],
    [[24, 5, 4.6], [25, 12, 5.7], [29, 35.5, 4.7]],
    [[76, 0, 4.4], [74, 8, 6.1], [66, 23, 5.3], [56.5, 35.5, 2.8]],
    [[39, 37, 4.2], [35, 45, 5.6], [19, 62, 4.7], [1, 76, 2.5]],
    [[23, 59, 3.9], [24.4, 67, 5.7], [22, 92, 5.2], [21.5, 105, 3.8]],
    [[90, 43, 3.2], [84, 50, 6.4], [66, 62, 4.9], [48, 70, 2.1]],
    [
      [56, 39, 3.7], [56, 45, 6.2], [51, 73, 5.2], [51, 89, 5.4],
      [58, 94.5, 5.8], [79, 94, 5.4], [96, 90, 6.7], [96.5, 86, 5.5], [94.5, 75, 2.5]
    ],
    // 咲
    [[109, 39, 4.2], [111, 47, 5.6], [113, 65, 5.1], [115.5, 81, 3.8]],
    [[111, 43, 3.3], [126, 37, 5.1], [139, 35, 5.6], [140, 39, 5.5], [135, 59, 4.4], [131, 74, 5.1]],
    [[115, 76, 4.9], [124, 73, 5.5], [137, 70, 4.2]],
    [[151, 10, 3.9], [154, 18, 5.6], [163, 30, 5.2]],
    [[199, 2, 3.8], [193, 11, 6.1], [180, 26, 4.9], [174, 32, 2.5]],
    [[147, 43, 3.4], [153, 41, 5.2], [178, 37.5, 4.9], [201, 36, 4.1]],
    [[141, 66, 3.7], [149, 64, 5.6], [180, 59, 5.4], [208, 57.5, 4.6], [214, 58, 2.5]],
    [[175, 40, 4.8], [174, 49, 5.5], [168, 67, 5.9], [157, 85, 5.3], [141, 99, 4.4], [120, 109, 1.8]],
    [[171, 66, 3.3], [184, 78, 5.3], [203, 93, 6.3], [219, 100, 4.6], [225, 101, 1.8]],
    // ひ
    [
      [42, 136, 4.8], [49, 135, 6], [62, 128, 5.8], [66, 126, 4.1],
      [58, 138, 4.2], [49, 159, 5.9], [50, 172, 5.6], [60, 177, 6.4],
      [73, 174, 5.5], [84, 163, 4.6], [90, 143, 4.4], [89, 126, 5.3],
      [90, 121, 3.9], [96, 136, 5.6], [107, 148, 5.4], [113, 151, 2.4]
    ],
    // よ
    [[146, 136, 4.7], [153, 134, 5.9], [169, 130, 5.3], [174, 130.5, 3.3]],
    [
      [142, 116, 4.1], [144, 120, 6.1], [146, 140, 5.6], [151, 162, 5.5],
      [150, 172, 5.1], [140, 178, 5.5], [127, 177, 6.2], [122, 171, 5.7],
      [126, 165, 4.5], [138, 161, 4.3], [157, 163, 4.5], [174, 171, 6], [179, 175, 3.3]
    ],
    // り
    [[199, 125, 3.4], [196, 134, 5.9], [195, 149, 5.2], [197, 155, 5.5], [202, 147, 2.6]],
    [[231, 117, 4.6], [233, 125, 6.5], [233, 145, 6], [227, 164, 5.5], [213, 181, 4.9], [196, 190, 3.2], [185, 193, 1.8]]
  ];

  ctx.fillStyle = "white";
  for (const points of lines) {
    let step = rand() * 18;
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[Math.max(0, i - 1)];
      const b = points[i];
      const c = points[i + 1];
      const d = points[Math.min(points.length - 1, i + 2)];
      const count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 4);
      for (let j = 0; j <= count; j += 1) {
        const t = j / count;
        const t2 = t * t;
        const t3 = t2 * t;
        const p = b.map(
          (v, k) =>
            v +
            0.5 *
              ((c[k] - a[k]) * t +
                (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t2 +
                (3 * (v - c[k]) + d[k] - a[k]) * t3)
        );
        const r = p[2] * (0.5 + 0.012 * Math.sin(step * 1.4) + 0.045 * rand());
        ctx.beginPath();
        ctx.ellipse(
          p[0] + 0.115 * Math.cos(step),
          p[1] + 0.09 * Math.sin(step * 0.77),
          r * 0.92,
          r * 1.05,
          0.59,
          0,
          2 * Math.PI
        );
        ctx.fill();
        step += 0.24;
      }
    }
  }
  return canvas;
}

/**
 * Generates the exact traditional gold-leaf flakes mask (seed 8602) sized to 1808×2048
 * (preserving the exact 2048:2320 ratio while respecting ITEM_MAIN_IMAGE_MAX_EDGE = 2048).
 */
function buildGoldFlakesCanvas() {
  const w = 1808;
  const h = 2048;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rand = randomGenerator(8602);
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, w, h);
  ctx.scale(w / 120, h / 136);

  for (let i = 0; i < 1980; i += 1) {
    const radius = 0.036 + Math.pow(rand(), 4) * 0.437;
    const cx = rand() * 120;
    const cy = rand() * 136;
    for (let n = 0; n < (i % 7 === 0 ? 4 : 1); n += 1) {
      ctx.save();
      ctx.translate(cx + (n ? rand() * 2 - 0.7 : 0), cy + (n ? rand() * 2 - 0.7 : 0));
      ctx.rotate(rand() * Math.PI);
      ctx.scale(
        radius * (n === 0 ? 1 : 0.48),
        radius * (0.27 + rand() * 0.72) * (n === 0 ? 1 : 0.5)
      );
      ctx.fillStyle = `rgb(${Math.floor(115 + 140 * rand())},0,0)`;
      ctx.beginPath();
      const count = 4 + Math.floor(rand() * 5);
      for (let j = 0; j < count; j += 1) {
        const a = (j * Math.PI * 2) / count;
        const l = 0.68 + rand() * 0.64;
        if (j === 0) ctx.moveTo(Math.cos(a) * l, Math.sin(a) * l);
        else ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  return canvas;
}

const frontSrc = resolve(srcDir, "work/portrait-full-long.png");
const previewSrc = resolve(srcDir, "outputs/06-LongHair.jpg");

for (const file of [frontSrc, previewSrc]) {
  if (!existsSync(file)) {
    throw new Error(`Missing source file: ${file}`);
  }
}

const tmpAutographPng = resolve(DEMO_OUT_DIR, "_tmp_autograph.png");
const tmpFlakesPng = resolve(SHARED_OUT_DIR, "_tmp_flakes.png");

writeFileSync(tmpAutographPng, buildAutographCanvas().toBuffer("image/png"));
writeFileSync(tmpFlakesPng, buildGoldFlakesCanvas().toBuffer("image/png"));

const pyScript = `
import os, sys
from PIL import Image

tmp_auto, tmp_flakes, front_src, preview_src, demo_dir, shared_dir = sys.argv[1:7]

# 1. Front long-hair monochrome lineart (lossless WebP preserves razor-sharp black ink lines)
front = Image.open(front_src).convert("RGB")
front_out = os.path.join(demo_dir, "sakura-long-front.webp")
front.save(front_out, "WEBP", lossless=True, method=6)
print(f"wrote {front_out}: {front.size} ({os.path.getsize(front_out)} bytes)")

# 2. Autograph mask (lossless WebP)
auto = Image.open(tmp_auto).convert("RGB")
auto_out = os.path.join(demo_dir, "sakura-autograph.webp")
auto.save(auto_out, "WEBP", lossless=True, method=6)
print(f"wrote {auto_out}: {auto.size} ({os.path.getsize(auto_out)} bytes)")

# 3. Back gold-leaf flakes mask (lossless WebP)
flakes = Image.open(tmp_flakes).convert("RGB")
flakes_out = os.path.join(shared_dir, "gold-flakes.webp")
flakes.save(flakes_out, "WEBP", lossless=True, method=6)
print(f"wrote {flakes_out}: {flakes.size} ({os.path.getsize(flakes_out)} bytes)")

# 4. Catalog 512x512 transparent cutout thumbnail from 06-LongHair.jpg
prev = Image.open(preview_src).convert("RGB")
pw, ph = prev.size
px = prev.load()
# Detect the crisp gold-foil frame bounding box: gold has strong yellow-green over blue (g - b > 45)
# whereas pink sakura petals have g ~= b.
min_x, min_y, max_x, max_y = pw, ph, 0, 0
for y in range(0, ph):
    for x in range(0, pw):
        r, g, b = px[x, y]
        if r > 150 and g > 110 and (g - b) > 45 and (r - b) > 70:
            if x < min_x: min_x = x
            if x > max_x: max_x = x
            if y < min_y: min_y = y
            if y > max_y: max_y = y

card_w = max_x - min_x + 1
card_h = max_y - min_y + 1
cropped = prev.crop((min_x, min_y, max_x + 1, max_y + 1)).convert("RGBA")

thumb = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
target_h = 468
target_w = round(target_h * (card_w / card_h))
card_scaled = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)
thumb.paste(card_scaled, ((512 - target_w) // 2, (512 - target_h) // 2), card_scaled)
thumb_out = os.path.join(demo_dir, "sakura-long-thumb.webp")
thumb.save(thumb_out, "WEBP", quality=92, method=6)
print(f"wrote {thumb_out}: {thumb.size} cardBox=({min_x},{min_y},{max_x},{max_y}) aspect={card_w/card_h:.4f} ({os.path.getsize(thumb_out)} bytes)")
`;

try {
  execFileSync(
    "python",
    [
      "-c",
      pyScript,
      tmpAutographPng,
      tmpFlakesPng,
      frontSrc,
      previewSrc,
      DEMO_OUT_DIR,
      SHARED_OUT_DIR
    ],
    { stdio: "inherit" }
  );
} finally {
  if (existsSync(tmpAutographPng)) unlinkSync(tmpAutographPng);
  if (existsSync(tmpFlakesPng)) unlinkSync(tmpFlakesPng);
}
