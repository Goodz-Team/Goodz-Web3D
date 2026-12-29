#!/usr/bin/env node
/**
 * Packs the Moontide (汐 · Moontide) clear-card (透卡) demo assets into
 * public/assets/clear-card/shared/ and public/assets/demo/clear-card/:
 *
 *  1. moontide-mould.webp  (1024×2048 lossless WebP)
 *     Exact RGB data atlas from the reference relief layout:
 *       R = cast-gold bezel / sun / stars / cord / crescent / banner mask
 *       G = gold flake roughness (where R > 0) OR stained-lavender resin panel (where R == 0)
 *       B = relief height (where R > 0) OR incised dark-navy lettering mask (where B > R)
 *
 *  2. moontide-figure.webp (683×2048 lossless WebP, <= 2048 max edge)
 *     Lanczos-resized mermaid illustration with unpremultiplied straight RGBA.
 *
 *  3. caustic-pool.webp    (1024×1024 shared seamless caustic texture)
 *
 *  4. moontide-thumb.webp  (512×512 transparent cutout catalog thumbnail)
 *
 * Usage:
 *   node scripts/pack-clear-card-assets.mjs [--src-dir <360-5-dir>]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createCanvas, registerFont } = require("canvas");

const DEFAULT_SRC_DIR = "D:/workspace/codex/p/2026-12-29/360-5";
const srcArgIndex = process.argv.indexOf("--src-dir");
const srcDir = srcArgIndex >= 0 && process.argv[srcArgIndex + 1]
  ? resolve(process.argv[srcArgIndex + 1])
  : resolve(DEFAULT_SRC_DIR);

const SHARED_OUT_DIR = resolve("public/assets/clear-card/shared/textures");
const DEMO_OUT_DIR = resolve("public/assets/demo/clear-card");
mkdirSync(SHARED_OUT_DIR, { recursive: true });
mkdirSync(DEMO_OUT_DIR, { recursive: true });

// Register authentic Windows system fonts so KaiTi (汐) and Georgia Bold (MOONTIDE)
// match the reference mould layout identically on every build.
const WINDOWS_FONTS = [
  { path: "C:/Windows/Fonts/simkai.ttf", family: "KaiTi", weight: "bold" },
  { path: "C:/Windows/Fonts/simkai.ttf", family: "KaiTi", weight: "normal" },
  { path: "C:/Windows/Fonts/georgiab.ttf", family: "Georgia", weight: "bold" },
  { path: "C:/Windows/Fonts/georgia.ttf", family: "Georgia", weight: "normal" }
];
for (const font of WINDOWS_FONTS) {
  if (existsSync(font.path)) {
    registerFont(font.path, { family: font.family, weight: font.weight });
  }
}

/**
 * Traces an SVG path string (supports absolute M, L, Q, C, A, Z commands) onto a
 * CanvasRenderingContext2D using exact W3C SVG F.6.5 endpoint-to-center arc math.
 */
function traceSvgPath(ctx, d) {
  const tokens = d.match(/[MLQCAZ]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  let i = 0;
  let cmd = "";
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const num = () => Number.parseFloat(tokens[i++]);

  ctx.beginPath();
  while (i < tokens.length) {
    if (/^[MLQCAZ]$/i.test(tokens[i])) {
      cmd = tokens[i++];
    }
    switch (cmd) {
      case "M": {
        cx = num();
        cy = num();
        sx = cx;
        sy = cy;
        ctx.moveTo(cx, cy);
        cmd = "L";
        break;
      }
      case "L": {
        cx = num();
        cy = num();
        ctx.lineTo(cx, cy);
        break;
      }
      case "Q": {
        const qx = num();
        const qy = num();
        cx = num();
        cy = num();
        ctx.quadraticCurveTo(qx, qy, cx, cy);
        break;
      }
      case "C": {
        const x1 = num();
        const y1 = num();
        const x2 = num();
        const y2 = num();
        cx = num();
        cy = num();
        ctx.bezierCurveTo(x1, y1, x2, y2, cx, cy);
        break;
      }
      case "A": {
        let rx = Math.abs(num());
        let ry = Math.abs(num());
        const phi = (num() * Math.PI) / 180;
        const largeArc = num() !== 0;
        const sweep = num() !== 0;
        const x2 = num();
        const y2 = num();

        if (rx === 0 || ry === 0 || (cx === x2 && cy === y2)) {
          cx = x2;
          cy = y2;
          ctx.lineTo(cx, cy);
          break;
        }

        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);
        const dx2 = (cx - x2) * 0.5;
        const dy2 = (cy - y2) * 0.5;
        const x1p = cosP * dx2 + sinP * dy2;
        const y1p = -sinP * dx2 + cosP * dy2;

        const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
        if (lambda > 1) {
          const s = Math.sqrt(lambda);
          rx *= s;
          ry *= s;
        }

        const rx2 = rx * rx;
        const ry2 = ry * ry;
        const x1p2 = x1p * x1p;
        const y1p2 = y1p * y1p;
        const numRad = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
        const denRad = Math.max(1e-12, rx2 * y1p2 + ry2 * x1p2);
        const factor = (largeArc === sweep ? -1 : 1) * Math.sqrt(numRad / denRad);
        const cxp = (factor * rx * y1p) / ry;
        const cyp = (-factor * ry * x1p) / rx;

        const centerX = cosP * cxp - sinP * cyp + (cx + x2) * 0.5;
        const centerY = sinP * cxp + cosP * cyp + (cy + y2) * 0.5;

        const startAngle = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
        const endAngle = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx);

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(phi);
        ctx.scale(rx, ry);
        ctx.arc(0, 0, 1, startAngle, endAngle, !sweep);
        ctx.restore();

        cx = x2;
        cy = y2;
        break;
      }
      case "Z":
      case "z": {
        ctx.closePath();
        cx = sx;
        cy = sy;
        cmd = "";
        break;
      }
      default:
        throw new Error(`Unsupported SVG path command: ${cmd}`);
    }
  }
}

function buildMoontideMouldPng(width = 1024, height = 2048) {
  const canvas = createCanvas(width, height);
  const c = canvas.getContext("2d", { alpha: false });
  c.scale(width / 1000, height / 2400);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.fillStyle = "#000000";
  c.fillRect(0, 0, 1000, 2400);

  const ink = (h = 135, d = 0) => `rgb(255,${Math.round(d)},${Math.round(h)})`;

  function applyPath(p) {
    if (typeof p === "string") {
      traceSvgPath(c, p);
    } else if (typeof p === "function") {
      c.beginPath();
      p(c);
    }
  }

  function shape(p, col) {
    applyPath(p);
    c.fillStyle = col;
    c.fill();
    return p;
  }

  function line(p, w, h, d) {
    applyPath(p);
    c.strokeStyle = ink(h, d);
    c.lineWidth = w;
    c.stroke();
    return p;
  }

  function roundRectSpec(x, y, w, h, r) {
    return (ctx) => ctx.roundRect(x, y, w, h, r);
  }

  function diskSpec(x, y, r) {
    return (ctx) => ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function raised(p, b = 9, h = 135, flakes = 230) {
    shape(p, ink(h, flakes));
    line(p, b + 3, h - 40, 75);
    line(p, b, h + 22, 55);
    line(p, b * 0.52, Math.min(255, h + 50), 6);
  }

  function cord(p, w = 24) {
    line(p, w, 64, 45);
    line(p, w * 0.88, 116, 120);
    line(p, w * 0.66, 155, 228);
    line(p, w * 0.36, 174, 242);
    return p;
  }

  // Cast outer bezel with a fine double lip.
  const frame = roundRectSpec(0, 0, 1000, 2400, 74);
  shape(frame, ink(128, 255));
  const windowP = roundRectSpec(94, 32, 812, 2336, 48);
  shape(windowP, "#000000");
  const rim = roundRectSpec(6, 6, 988, 2388, 68);
  line(rim, 13, 95, 40);
  line(rim, 8, 165, 48);
  line(rim, 4, 199, 22);
  line(windowP, 14, 105, 76);
  line(windowP, 9, 154, 80);
  line(windowP, 4, 182, 20);

  const panePath =
    "M500 197 Q382 198 316 145 Q270 161 222 112 C187 80 132 91 164 134 Q212 193 192 232 Q144 225 176 280 Q195 310 195 358 L195 1036 C195 1076 209 1085 228 1108 C257 1146 257 1211 228 1251 C209 1275 195 1282 195 1327 L195 1976 Q195 2017 243 2017 Q285 2016 323 2039 Q290 2063 333 2063 L667 2063 Q710 2063 677 2039 Q715 2016 757 2017 Q805 2017 805 1976 L805 1327 C805 1282 791 1275 772 1251 C743 1211 743 1146 772 1108 C791 1085 805 1076 805 1036 L805 358 Q805 310 824 280 Q856 225 808 232 Q788 193 836 134 C868 91 813 80 778 112 Q730 161 684 145 Q618 198 500 197 Z";
  shape(panePath, "#00ff00");
  cord(panePath, 23);
  line(panePath, 3, 181, 120);

  function pair(fn) {
    for (const flip of [1, -1]) {
      c.save();
      if (flip === -1) {
        c.translate(1000, 0);
        c.scale(-1, 1);
      }
      fn();
      c.restore();
    }
  }

  // Two cut six-point stars set into the side recesses.
  pair(() => {
    const x = 163;
    const y = 1179;
    const starSpec = (ctx) => {
      for (let j = 0; j < 12; j += 1) {
        const a = (j * Math.PI) / 6 + Math.PI / 2;
        const r = j % 2 ? 39 : 58;
        const X = x + Math.cos(a) * r;
        const Y = y + Math.sin(a) * r;
        if (j === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.closePath();
    };
    raised(starSpec, 6);
    for (let k = 0; k < 6; k += 1) {
      const a = (k * Math.PI) / 3 + Math.PI / 2;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      shape("M0 0L49 0L31 18Z", ink(176, 207));
      line("M0 0L50 0", 3, 218, 35);
      c.restore();
    }
    shape(diskSpec(x, y, 6), ink(224, 24));
  });

  // Radiant half sun. Alternate tapered rays and flowing flames.
  pair(() => {
    raised("M477 30 L410 34 Q357 60 308 49 Q278 42 233 55 Q312 71 354 73 L470 73Z", 5, 118);
    raised(
      "M450 87 C393 54 376 74 360 99 Q347 120 308 118 Q322 136 348 133 C382 131 385 94 413 122 L447 126Z",
      6,
      156
    );
    raised("M430 80L218 97L407 105Z", 4, 139);
    raised("M442 94 L342 232 L477 118Z", 5, 143);
    line("M456 102L353 219", 4, 192, 35);
  });
  raised(
    "M478 111 C440 162 527 169 486 230 Q466 261 504 311 Q495 271 520 241 C566 191 480 182 527 111Z",
    6,
    137
  );
  line("M497 138C476 169 543 178 500 246 Q490 266 502 296", 4, 171, 170);
  raised("M371 27 L629 27 C624 100 568 151 500 151 C432 151 376 100 371 27Z", 10, 165);
  line("M385 32 C390 93 440 140 500 140 C560 140 610 93 615 32", 3.5, 213, 20);

  c.save();
  c.translate(500, 81);
  c.scale(1.16, 0.88);
  c.fillStyle = "#000091";
  c.strokeStyle = c.fillStyle;
  c.lineWidth = 3.4;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = 'bold 114px "KaiTi", serif';
  c.strokeText("汐", 0, 1);
  c.fillText("汐", 0, 1);
  c.restore();

  // Rolled banner is shaped in layers to show the reverse folds.
  pair(() => {
    raised(
      "M257 2099 C257 2077 266 2062 236 2059 Q193 2053 161 2030 L161 2163 Q184 2184 263 2196 L300 2145Z",
      8,
      102
    );
    raised(
      "M160 2031C173 2015 228 2022 241 2044C249 2054 240 2079 219 2070Q175 2061 160 2031Z",
      5,
      141,
      163
    );
    raised(
      "M211 2069Q282 2070 250 2093 Q192 2106 214 2154 L284 2179 L297 2107Z",
      6,
      125,
      170
    );
    raised("M204 2220Q197 2182 284 2182L308 2115L211 2114Z", 6, 94, 200);
  });
  raised(
    "M204 2115 Q209 2087 260 2108 Q500 2182 740 2108 Q791 2087 796 2115 L796 2225 Q787 2247 756 2258 Q500 2344 244 2258 Q212 2246 204 2225 Z",
    9,
    158
  );
  line("M222 2226 Q500 2345 778 2226", 3.3, 198, 90);

  // Crescent and pierced cusp detail at the foot of the stained panel.
  raised("M425 1985 A99 99 0 1 1 425 2111 A75 75 0 1 0 425 1985 Z", 8, 169);
  line("M431 1980 A89 89 0 0 1 558 2100", 3, 210, 40);

  c.save();
  c.font = 'bold 84px "Georgia", serif';
  const letters = Array.from("MOONTIDE");
  const widths = letters.map((s) => c.measureText(s).width + 7.6);
  const total = widths.reduce((a, b) => a + b, 0);
  let pos = -total / 2;
  c.fillStyle = "#00008c";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let i = 0; i < letters.length; i += 1) {
    const x = ((pos + widths[i] / 2) * 531) / total;
    c.save();
    c.translate(500 + x, 2226 - 0.00062 * x * x);
    c.rotate(Math.atan(-0.00124 * x));
    c.scale(531 / total, 1.128);
    c.fillText(letters[i], 0, 2);
    c.restore();
    pos += widths[i];
  }
  c.restore();

  return canvas.toBuffer("image/png");
}

const tmpMouldPng = resolve(DEMO_OUT_DIR, ".tmp-moontide-mould.png");
writeFileSync(tmpMouldPng, buildMoontideMouldPng(1024, 2048));

const figureSrc = resolve(srcDir, "outputs/美人鱼.png");
const flowSrc = resolve(srcDir, "work/flow.png");
const previewSrc = resolve(srcDir, "outputs/水牌预览.jpg");

const pyScript = `
import os, sys, math
from PIL import Image, ImageDraw

mould_png, figure_src, flow_src, preview_src, demo_dir, shared_dir = sys.argv[1:7]

# 1. Mould data atlas -> 1024x2048 lossless WebP (exact RGB channels preserved)
mould = Image.open(mould_png).convert("RGB")
mould_out = os.path.join(demo_dir, "moontide-mould.webp")
mould.save(mould_out, "WEBP", lossless=True, quality=100, method=6)
print(f"wrote {mould_out}: {mould.size} ({os.path.getsize(mould_out)} bytes)")

# 2. Mermaid illustration -> 683x2048 lossless WebP (maxEdge <= 2048, straight RGBA)
fig = Image.open(figure_src).convert("RGBA")
w, h = fig.size
max_edge = 2048
if max(w, h) > max_edge:
    scale = max_edge / max(w, h)
    nw = max(1, round(w * scale))
    nh = max(1, round(h * scale))
    fig = fig.resize((nw, nh), Image.Resampling.LANCZOS)
fig_out = os.path.join(demo_dir, "moontide-figure.webp")
fig.save(fig_out, "WEBP", lossless=True, quality=100, method=6)
print(f"wrote {fig_out}: {fig.size} ({os.path.getsize(fig_out)} bytes)")

# 3. Seamless caustic pool -> 1024x1024 shared WebP
pool = Image.open(flow_src).convert("RGB")
pool_out = os.path.join(shared_dir, "caustic-pool.webp")
pool.save(pool_out, "WEBP", quality=92, method=6)
print(f"wrote {pool_out}: {pool.size} ({os.path.getsize(pool_out)} bytes)")

# 4. Transparent-background 512x512 catalog thumbnail cropped cleanly around the card silhouette
prev = Image.open(preview_src).convert("RGB")
pw, ph = prev.size
# Detect outer gold bezel bounding box from saturation/warmth (r - b > 30)
px = prev.load()
min_x, min_y, max_x, max_y = pw, ph, 0, 0
for y in range(0, ph, 2):
    for x in range(0, pw, 2):
        r, g, b = px[x, y]
        if (r - b) > 35:
            if x < min_x: min_x = x
            if x > max_x: max_x = x
            if y < min_y: min_y = y
            if y > max_y: max_y = y
# Refine box by 1px scan around detected bounds
for y in range(max(0, min_y - 4), min(ph, max_y + 5)):
    for x in range(max(0, min_x - 4), min(pw, max_x + 5)):
        r, g, b = px[x, y]
        if (r - b) > 28:
            if x < min_x: min_x = x
            if x > max_x: max_x = x
            if y < min_y: min_y = y
            if y > max_y: max_y = y

card_w = max_x - min_x + 1
card_h = max_y - min_y + 1
cropped = prev.crop((min_x, min_y, max_x + 1, max_y + 1)).convert("RGBA")

# Supersampled rounded-rectangle alpha mask (corner radius 74/1000 of width)
ss = 4
mask_hi = Image.new("L", (card_w * ss, card_h * ss), 0)
draw = ImageDraw.Draw(mask_hi)
rad = round(card_w * 0.074 * ss)
draw.rounded_rectangle([0, 0, card_w * ss - 1, card_h * ss - 1], radius=rad, fill=255)
mask = mask_hi.resize((card_w, card_h), Image.Resampling.LANCZOS)

# Softly lower alpha in the crystal-clear outer window (mould R==0 & G==0 & B==0)
# so the catalog thumbnail reads unmistakably as a clear card even on the dark tile!
mould_resized = mould.resize((card_w, card_h), Image.Resampling.BILINEAR)
mp = mould_resized.load()
mask_p = mask.load()
cp = cropped.load()
for y in range(card_h):
    for x in range(card_w):
        outer_a = mask_p[x, y]
        if outer_a == 0:
            cp[x, y] = (0, 0, 0, 0)
            continue
        mr, mg, mb = mp[x, y]
        solid = max(mr, mg, mb) / 255.0
        # Crystal-clear window gets gentle translucent frosty glass alpha (0.28),
        # while gold bezel, lavender panel, and mermaid stay crisp & opaque.
        glass_a = 0.28 + 0.72 * min(1.0, solid * 1.4)
        r, g, b, _ = cp[x, y]
        a = round(outer_a * glass_a)
        cp[x, y] = (r, g, b, a)

# Fit neatly inside a 512x512 transparent square with generous margin
thumb = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
target_h = 468
target_w = round(target_h * (card_w / card_h))
card_scaled = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)
thumb.paste(card_scaled, ((512 - target_w) // 2, (512 - target_h) // 2), card_scaled)
thumb_out = os.path.join(demo_dir, "moontide-thumb.webp")
thumb.save(thumb_out, "WEBP", quality=92, method=6)
print(f"wrote {thumb_out}: {thumb.size} cardBox=({min_x},{min_y},{max_x},{max_y}) ({os.path.getsize(thumb_out)} bytes)")
`;

try {
  execFileSync(
    "python",
    ["-c", pyScript, tmpMouldPng, figureSrc, flowSrc, previewSrc, DEMO_OUT_DIR, SHARED_OUT_DIR],
    { stdio: "inherit" }
  );
} finally {
  if (existsSync(tmpMouldPng)) {
    unlinkSync(tmpMouldPng);
  }
}
