<div align="center">

# ✨ Goodz-Web3D

**Bring physical collectibles & trading cards to life in the browser — an open-source WebGL 3D rendering engine for digital goods and cards.**

**▶ [Try it in your browser: web3d.goodz.ai](https://web3d.goodz.ai)**

**English** | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

[![Website (Global)](https://img.shields.io/badge/Website_(Global)-goodz.ai-5B8CFF.svg)](https://goodz.ai/)
[![Website (CN)](https://img.shields.io/badge/Website_(CN)-goodz.work-FF6B81.svg)](https://goodz.work/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Babylon.js](https://img.shields.io/badge/Babylon.js-9.x-BB464B.svg)](https://www.babylonjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF.svg)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-339933.svg)](https://nodejs.org/)

🌐 **Official Websites**: Global [https://goodz.ai/](https://goodz.ai/) ｜ China [https://goodz.work/](https://goodz.work/)

</div>

---

## Live 3D Showcase

All previews below are captured directly from the built-in demos in this repository (rendered live in WebGL via Babylon.js + custom GLSL shaders):

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./docs/media/card.gif" alt="Multi-Craft Collectible Card 3D Demo" width="260" /><br />
      <strong>Collectible Card</strong><br />
      <sub>Multi-stage holo, gold foil, gloss &amp; refraction</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/media/ugc-card.gif" alt="UGC Card 3D Demo" width="260" /><br />
      <strong>UGC Card</strong><br />
      <sub>Custom artwork, Card_Lit lighting &amp; micro-prism refraction</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/media/instant-film.gif" alt="Instant Film Print 3D Demo" width="260" /><br />
      <strong>Instant Film</strong><br />
      <sub>Surface grain &amp; gold / silver hot-stamping foil</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="./docs/media/badge.gif" alt="Tin Badge 3D Demo" width="260" /><br />
      <strong>Tin Badge</strong><br />
      <sub>Laser sparkle, brushed metal &amp; real-time pin shadow</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/media/ugc-badge.gif" alt="UGC Badge 3D Demo" width="260" /><br />
      <strong>UGC Badge</strong><br />
      <sub>Custom user artwork + switchable laser film presets</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/media/foil-pack.gif" alt="Foil Blind Bag Pack 3D Demo" width="260" /><br />
      <strong>Foil Pack</strong><br />
      <sub>Metallic foil blind-bag pouch &amp; collector seal sticker</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="./docs/media/acrylic-charm.gif" alt="Acrylic Charm 3D Demo" width="260" /><br />
      <strong>Acrylic Charm</strong><br />
      <sub>Glass refraction, bevel rim &amp; metallic keyring</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/media/acrylic-standee.gif" alt="Acrylic Standee 3D Demo" width="260" /><br />
      <strong>Acrylic Standee</strong><br />
      <sub>Die-cut anime crystal panel, bevel rim &amp; oval base</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/media/acrylic-block.gif" alt="Acrylic Block 3D Demo" width="260" /><br />
      <strong>Acrylic Block</strong><br />
      <sub>Thick side-wall glass refraction &amp; double-sided print</sub>
    </td>
  </tr>
</table>

---

## Why Goodz-Web3D?

The magic of physical collectibles and trading cards is never just a flat image—it is **how light plays across the surface the moment you tilt and turn it in your hand**:

- **Trading / Collectible Cards** with multi-layer **holographic foil, selective gloss varnish, metallic hot-stamping, clear coating, micro-prism refraction patterns, and dual Fresnel highlights**;
- **Tin Badges** with angle-dependent **glitter sparkle, laser patterns, spot gold foil**, plus brushed-metal backs and real-time shadows cast by the safety pin;
- **Instant Film Prints** with subtle paper micro-normals and **gold / silver foil stamping**;
- **Thick Acrylic Charms, Standees & Blocks** with **transparent glass refraction, glowing edge bevels, and layered double-sided prints**.

**Goodz-Web3D** brings these tactile physical craft effects directly into desktop and mobile browsers—built with **Babylon.js + TypeScript + custom GLSL shaders** on a full **Linear Color Space** pipeline, with zero installation required for end users.

---

## Download & Quick Start

### Prerequisites

- **Node.js** `>= 22.12.0` (CI runs on Node.js 24)
- **npm** (bundled with Node.js)
- **Git** (optional if downloading the ZIP archive directly from GitHub)

### 1. Clone or Download

```bash
git clone https://github.com/Goodz-Team/Goodz-Web3D.git
cd Goodz-Web3D
```

> Or click **Code → Download ZIP** on [GitHub](https://github.com/Goodz-Team/Goodz-Web3D), extract the archive, and open a terminal inside the folder.

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Local Dev Server

```bash
npm run dev
```

Once Vite starts (default port `5173`), open in your browser:

- **Demo Showcase App (EN / 中文 toggleable)**: `http://localhost:5173/` (or `http://localhost:5173/?lang=en` / `http://localhost:5173/?lang=zh`)
- **Zero-Backend Embed SDK Playground**: `http://localhost:5173/embed-demo.html` — switch presets, edit `cardDetail` JSON live, control rotation, toggle transparent background, and export PNG screenshots or alpha maps.

To add a work to the showcase, place its artwork under `public/assets/demo/` and register an item with a unique ID in the [category](./src/categories/README.md)'s `catalog.ts`. The gallery lists the new item automatically. Open it in the shared 3D viewer at `#/<category-id>/<item-id>`. Gallery links omit the `demo-` prefix from item IDs when the shorter ID is available. Existing links still work. To try different images or materials, edit the preset in the playground.

### 4. Production Build, Preview & Verification

```bash
npm run build             # Build web app + ESM embed bundle (dist/embed/goodz-viewer.es.js)
npm run preview           # Preview the production build at http://localhost:4173/

npm run typecheck         # TypeScript check (tsc --noEmit)
npm run lint              # ESLint
npm run check             # typecheck + lint
npm test                  # Run unit tests under src/
npm run ci                # Full CI gate: check + test + build
npm run docs:debug:check  # Verify debug URL parameter documentation
```

Both servers listen on localhost by default. To test on a phone, use `npm run dev -- --host` or, after building, `npm run preview -- --host` and open the Network URL shown by Vite. Use `--host` only on a trusted network.

Deploy the generated `dist/` folder to any static host (Nginx, Cloudflare Pages, Vercel, GitHub Pages, or `npm run preview`).

---

## Supported Categories

Viewers load on demand via dynamic `import()`. The table shows **10 example categories**. See [Details](#details) for the full list.

| Category | ID | Craft & Visual Highlights | Shader Family |
| :--- | :--- | :--- | :--- |
| 🏅 **Tin Badges** | `batchi` | Metallic base, laser foil, spot hot-stamping, sparkle toggle, brushed back & real-time pin shadows | `CardBag` |
| 🎨 **UGC Badges** | `ugc-badge` | Dynamic user artwork + switchable laser film / coating presets | `CardBag` |
| 🎞️ **Instant Film** | `instant_film` | Film paper normal grain + gold / silver foil stamping | `CardBag` |
| 💎 **Acrylic Charms** | `acrylic` | Multi-pass glass refraction, glowing edge bevels, double-sided print + metallic keyring | `Glass` + `Sticker` + `CardBag` |
| 🧍 **Acrylic Standees** | `acrylic_stand` | Independent vertical stand & base plate, glass transparency & environment reflections | `Glass` + `Sticker` |
| 🧊 **Acrylic Blocks** | `acrylic_block` | Landscape / portrait thick acrylic blocks with side-wall refraction & edge highlights | `Glass` + `Sticker` |
| 🃏 **Collectible Cards** | `card` | 24-stage Unlit craft pipeline (dual laser, gloss varnish, coating, hot-stamping, refraction, dual Fresnel) | `Card` + `CardBag` |
| ✨ **UGC Cards** | `ugc-card` | Dynamic front/back artwork & craft masks with lit card shaders & presets | `CardBag` + `Card_Lit` |
| 🦋 **[Lenticular Cards (光栅)](./src/categories/lenticular-card/README.md)** | `lenticular_card` | Tilt to reveal 2–4 images on a 75 LPI portrait card or 2 images on a landscape card | `Lenticular` |
| 🛍️ **Foil Packs** | `physical` | Foil blind-bag pouch front/back shaders + replaceable collector seal sticker | `CardBag` |

> Local samples live under `public/assets/demo/`. Use these assets only to demonstrate this repository. See [License & Demo Assets Notice](#license--demo-assets-notice).

---

## Rendering & Engineering Highlights

### 1. End-to-End Linear Color Space Pipeline
- Texture decoding, HDR foil/specular energy accumulation, environment reflection, and tone mapping all run consistently in linear color space—eliminating washed-out greys and clipped highlights.
- Built-in **EXR reflection probe decoding** (with prefetch & progressive background HDR prefiltering), **real-time directional shadow maps**, and configurable **Bloom + Lift/Gamma/Gain** post-processing.

### 2. Custom GLSL Shader Families
- **`Lenticular`** uses refraction to determine how much of each image is visible. The print receives direct light. The curved lenses and textured coating reflect the lamps and the environment. At small sizes the shader averages the reflections across each lens.
- **`CardBag` (`src/cardbag/`)**: Lit metallic, laser cubemap reflection, glitter sparkle, hot-stamping, and hardware shaders shared by badges, instant film, foil packs, and keyrings.
- **`Card` (`src/card/`)**: Unlit multi-stage card craft shader reproducing layered foil, varnish, coating, hot-stamping, and refraction via cubemaps + ramps + dual Fresnel.
- **`Card_Lit` (`src/categories/ugc-card/cardLit/`)**: Packs 2D craft maps into a WebGL2 `sampler2DArray` to deliver rich lit card surfaces within WebGL2's 16-texture-unit limit.
- **`Glass & Sticker` (`src/categories/acrylic/`)**: Uses a dedicated `RenderTargetTexture` for behind-glass sticker layers to achieve low-overhead refraction alongside crisp beveled edge highlights.

### 3. Production & Mobile-Ready Embed SDK
Beyond the standalone demo app, Goodz-Web3D builds a drop-in **ESM & iframe SDK (`dist/embed/goodz-viewer.es.js`)**:
- **Zero-Backend Mode**: Pass `cardDetail` JSON + image URLs directly, or connect to `/api/card-detail` and `/api/ugc-detail`.
- **Seamless Carousel Switching**: Dual-canvas crossfade transitions and hidden-canvas background `preload()` eliminate black flashes and redundant loading spinners.
- **Programmatic Controls & Export**: `setRotation()` / `getRotation()`, `setDisplayRegion()`, transparent background mode, high-DPI **PNG screenshot** (`getDisplayRegionScreenshot`), and silhouette **Alpha Map** (`getDisplayRegionAlphaMap`).
- **Mobile & iOS Safari Hardening**: DPR clamping, responsive framing, WebGL context loss/recovery, and iOS WebKit buffer/texture guards.

---

## Embed SDK Quick Glance

Embed an interactive 3D collectible into any web page in just a few lines:

```html
<div id="viewer" style="width: 480px; height: 480px;"></div>
<script type="module">
  import { mountGoodzViewer } from "./embed/goodz-viewer.es.js";

  const viewer = await mountGoodzViewer({
    container: document.getElementById("viewer"),
    displayRegion: { width: 440, center: { x: 240, y: 240 } },
    cardDetail: {
      card: {
        id: 1,
        type: "ugc-badge",
        name: "My Custom Badge",
        // Demo art, for trying this repository only. Use your own images on your site.
        base_img_ui: "./assets/demo/badge/astrolabe-front.webp",
        main_texture: "./assets/demo/badge/astrolabe-front.webp",
        main_texture_back: null
      },
      materials: {
        id: "badge-001",
        Front: ["Mat_BadgeLaserFilm_001"],
        Middle: [],
        Back: [],
        Main: [],
        Front_DisplayCase: [],
        Middle_DisplayCase: [],
        Back_DisplayCase: []
      }
    },
    transparentBackground: true
  });

  // Smoothly animate orientation (degrees)
  viewer.setRotation(25, -10, { animate: true });

  // Export rendered PNG or transparent silhouette Alpha Map
  const screenshot = await viewer.getDisplayRegionScreenshot?.();
  const alphaMask = await viewer.getDisplayRegionAlphaMap?.();

  // Clean up on unmount
  // viewer.dispose();
</script>
```

For iframe embedding, deploy `dist/embed.html` and pass query parameters (`cardId` / `ugcId`, `apiBaseUrl`, `v` / `assetVersion`, `pixelRatio`, `preview=1`, `transparentBackground=true`, `showSparkleToggle=1`, `regionWidth`, `regionCenterX`, `regionCenterY`).

### Make a lenticular card 光栅

Choose **2, 3, or 4 images** for a 75 LPI portrait card. Set `lens_lpi` to the number `75`, use `main_texture` for the straight-on view A, and list the other image URLs in `frame_textures` in the order shown below. The renderer derives the image count from `1 + frame_textures.length` and builds one interlaced print for both sides.

| Playground example | `frame_textures` order | Drag right | Drag left | Drag farther either way |
| --- | --- | --- | --- | --- |
| [2 images](http://localhost:5173/embed-demo.html?preset=demo-apet-75-print) | `[B]` | B | B | — |
| [3 images](http://localhost:5173/embed-demo.html?preset=demo-cats-three) | `[B, C]` | B | C | — |
| [4 images](http://localhost:5173/embed-demo.html?preset=demo-cats-four) | `[B, C, D]` | B | C | D |

Use identical image dimensions, ideally **1270 × 1760 px**, with at most **2048 px** on the longer edge. Pass this two-image `cardDetail` to `mountGoodzViewer` or paste it into the playground and apply the JSON.

```json
{
  "card": {
    "id": "moonwing",
    "type": "lenticular_card",
    "name": "Moonlit Wings",
    "lens_lpi": 75,
    "base_img_ui": "./assets/demo/card/moonwing/flight.webp",
    "main_texture": "./assets/demo/card/moonwing/flight.webp",
    "frame_textures": ["./assets/demo/card/moonwing/rest.webp"]
  }
}
```

Omit `lens_lpi` for a landscape card, which uses only the first additional image. See the [lenticular card guide](./src/categories/lenticular-card/README.md) for artwork requirements and complete examples.

---

## Architecture Overview

```text
Goodz-Web3D/
├── docs/media/           # High-FPS README showcase GIFs
├── public/
│   ├── embed.html        # iframe embed entry
│   ├── embed-demo.html   # Zero-backend interactive Embed SDK Playground
│   └── assets/           # Shared base GLB models, effect textures, EXR probes & local demos
├── src/
│   ├── app/              # Standalone bilingual (EN / 中文) demo SPA shell & hash router
│   ├── cardbag/          # CardBag lit metallic / laser / glitter / hot-stamping shaders
│   ├── card/             # Card 24-stage Unlit collectible card shaders
│   ├── categories/       # catalogs, scene configs, presets & lazy-loaded viewers
│   ├── config/           # Runtime switches, platform policies & optional CDN origin map
│   ├── debug/            # Debug URL flags, ring-buffer logger & loading timeline
│   ├── embed/            # ESM embed SDK (mountGoodzViewer, preloading, dual-canvas swap)
│   ├── platform/         # WebGL / iOS Safari guards, CORS image loader & size limits
│   ├── rendering/        # EXR reflection probes, real-time shadows, post-processing & cubemaps
│   └── runtime/          # Shared viewer assembly, turntable gestures, framing & capture
├── scripts/              # Maintenance scripts (TS navigation, debug docs check)
└── .github/workflows/    # GitHub Actions CI
```

> **Tip for exploring the codebase**: Every core module directory contains its own documentation (`README.md`). Want to dive deep into the architecture, material parameters, or GLSL shaders? Just `git clone` the repository and let AI walk you through it 😉
>
> For runtime debug URL parameters (e.g. `?debug`, `?unityPostDebug=1`, `?cardDebug=3`), see [`src/debug/README.md`](./src/debug/README.md).

---

## License & Demo Assets Notice

- **Source Code**: All source code, shaders, scripts, and documentation in this repository are licensed under the [Apache License, Version 2.0](./LICENSE).
- **Demo Assets & Trademarks (Demonstration Only)**: Demonstration artwork, textures, sample 3D models under `public/assets/demo/`, showcase media under `docs/media/`, and Goodz brand names/trademarks are **All Rights Reserved** and are provided strictly for demonstrating this repository — they are **not** licensed under Apache-2.0 for commercial reuse or redistribution. Replace them with your own assets when deploying. See [`NOTICE`](./NOTICE) for full details.
- **Independent Project**: GoodZ Web3D is not affiliated with or endorsed by the Web3D Consortium.

---

## Details

See [Details](./docs/details.md) for every category and the badge film comparison.
