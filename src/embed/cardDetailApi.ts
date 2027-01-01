/**
 * Item detail payload types and optional API fetch helpers for the embed SDK.
 *
 * Pass `cardDetail` directly to `mountGoodzViewer` for zero-backend usage,
 * or configure `/api/card-detail` and `/api/ugc-detail` endpoints returning
 * `{ data: { success: true, card, materials } }`.
 */

import type { ClearCardConfig } from "../categories/clear-card/types";
import type { EnamelCharmConfig, PliqueAJourConfig } from "../categories/enamel-pin/types";
import type { LENTICULAR_CONFIG } from "../categories/lenticular-card/config";
import type { ShikishiConfig } from "../categories/shikishi/types";
import type { ThumbnailRegion } from "../runtime/viewerTypes";

export type CardMaterialCollection = {
  id: string;
  Front: string[];
  Middle: string[];
  Back: string[];
  Main: string[];
  Front_DisplayCase: string[];
  Middle_DisplayCase: string[];
  Back_DisplayCase: string[];
};

export type CardDetailResponse = {
  data: {
    success: boolean;
    card: CardDetail;
    materials?: CardMaterialCollection | null;
  };
};

export type CardDetail = {
  id: number | string;
  name: string;
  type: string;
  base_img_ui: string;
  main_texture: string;
  /** 多层立牌从后到前的 2–4 张印图，main_texture 为底座。 */
  plate_textures?: string[] | null;
  /** 75 线光栅卡传 1 至 3 张同尺寸附加图（右侧、左侧、外侧），横版只取第一张。 */
  frame_textures?: string[] | null;
  /** 光栅卡填 75 启用竖版双变至四变印版，正视显示 main_texture。省略时使用横版。 */
  lens_lpi?: typeof LENTICULAR_CONFIG.lensLpi | null;
  description?: string;
  thumbnail_region?: ThumbnailRegion;
  goodz_material?: string;
  main_texture_sample?: string | null;
  masking_ink_texture?: string | null;
  gloss_varnish_texture?: string | null;
  normal_map_texture?: string | null;
  hot_stamping_texture?: string | null;
  coating_texture?: string | null;
  holographic_texture?: string | null;
  refraction_pattern?: string | null;
  refraction_pattern_mask?: string | null;
  back_texture?: string | null;
  base_img_ui_back?: string | null;
  main_texture_back?: string | null;
  packStickerImg?: string | null;
  masking_ink_texture_back?: string | null;
  gloss_varnish_texture_back?: string | null;
  normal_map_texture_back?: string | null;
  base_3d_web?: string | null;
  /** Optional packed ENBP static brooch mesh URL for stepped vitreous medallions with closed bar-pin clasps. */
  brooch_mesh_url?: string | null;
  /** Optional 3-channel front relief height map (R=lettering, G=gold rim, B=enamel inlay). */
  brooch_relief_texture?: string | null;
  /** Optional generic Plique-à-jour geometry/optical/clutch configuration for `goodz_material: "plique-a-jour"`. */
  plique_config?: PliqueAJourConfig | null;
  /** Optional generic multi-material enamel charm/keychain config for `goodz_material: "enamel-charm"`. */
  enamel_charm_config?: EnamelCharmConfig | null;
  /** Optional 3-channel clear-card relief/mould atlas URL (falls back to `masking_ink_texture`). */
  clear_card_mould_texture?: string | null;
  /** Optional explicit craft mask RGB URL (R=foil/wire, G=holo sparkle, B=frosted resin; falls back to `hot_stamping_texture`). */
  clear_card_effect_mask?: string | null;
  /** Optional multi-color stained-resin RGBA transmission map URL (falls back to `coating_texture`). */
  clear_card_tint_map?: string | null;
  /** Optional seamless caustic pool texture URL overriding the shared clear-card caustic texture. */
  clear_card_caustic_texture?: string | null;
  /** Optional generic clear-card geometry/alloy/craft/optics/backdrop configuration for `type: "clear_card"`. */
  clear_card_config?: ClearCardConfig | null;
  /** Optional dynamic calligraphy text (e.g. `"花咲\nひより"` or `"樱吹雪"`) rendered directly as metallic pen signature for `type: "shikishi"`. */
  shikishi_signature_text?: string | null;
  /** Optional metallic gold paint-pen signature mask URL for `type: "shikishi"` (falls back to `hot_stamping_texture`). */
  shikishi_signature_texture?: string | null;
  /** Optional back gold-leaf flakes mask URL overriding the shared shikishi flakes texture. */
  shikishi_flakes_texture?: string | null;
  /** Optional physical dimensions, ink mode, signature placement, and backdrop configuration for `type: "shikishi"`. */
  shikishi_config?: ShikishiConfig | null;
};

export type FetchCardDetailOptions = {
  cardId: number;
  apiEndpoint: string;
  signal?: AbortSignal;
};

export type FetchUgcDetailOptions = {
  ugcId: string | number;
  apiEndpoint: string;
  signal?: AbortSignal;
};

export type CardDetailResult = {
  card: CardDetail;
  materials?: CardMaterialCollection | null;
};

export async function fetchCardDetail(options: FetchCardDetailOptions): Promise<CardDetailResult> {
  options.signal?.throwIfAborted();
  const response = await fetch(options.apiEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ card_id: options.cardId }),
    signal: options.signal
  });
  if (!response.ok) {
    throw new Error(`Card detail API request failed: ${response.status} ${response.statusText}`);
  }

  const json: CardDetailResponse = await response.json();

  if (!json.data?.success) {
    throw new Error(`Card detail API returned success=false for card_id=${options.cardId}`);
  }

  if (!json.data.card) {
    throw new Error(`Card detail API returned no card data for card_id=${options.cardId}`);
  }

  return {
    card: json.data.card,
    materials: json.data.materials
  };
}

export async function fetchUgcDetail(options: FetchUgcDetailOptions): Promise<CardDetailResult> {
  options.signal?.throwIfAborted();
  const response = await fetch(options.apiEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ugc_id: options.ugcId }),
    signal: options.signal
  });
  if (!response.ok) {
    throw new Error(`UGC detail API request failed: ${response.status} ${response.statusText}`);
  }

  const json: CardDetailResponse = await response.json();

  if (!json.data?.success) {
    throw new Error(`UGC detail API returned success=false for ugc_id=${options.ugcId}`);
  }

  if (!json.data.card) {
    throw new Error(`UGC detail API returned no card data for ugc_id=${options.ugcId}`);
  }

  return {
    card: json.data.card,
    materials: json.data.materials
  };
}
