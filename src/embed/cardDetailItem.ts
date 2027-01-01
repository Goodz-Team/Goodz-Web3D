import { BLOCK_CATEGORY } from "../categories/acrylic-block/catalog";
import type { ClearCardMetalPreset } from "../categories/clear-card/types";
import type { GoodzItem } from "../categories/catalog";
import { UNITY_FILM_FACE_003 } from "../categories/film/materials";
import { layeredArtwork } from "../categories/layered-standee/catalog";
import { LENTICULAR_CONFIG, normalizePrintFrameUrls } from "../categories/lenticular-card/config";
import {
  UGC_CARD_FRONT_CARD_LIT_MATERIALS,
  UGC_CARD_FRONT_MATERIALS
} from "../categories/ugc-card/materials";
import type { CardDetail, CardDetailResult, CardMaterialCollection } from "./cardDetailApi";

/** 谷子类型直接使用服务器返回的 type 字段（小写），不再做内部映射。 */
export type GoodzCategoryId =
  | "batchi"
  | "enamel_pin"
  | "clear_card"
  | "shikishi"
  | "instant_film"
  | "acrylic"
  | "acrylic_stand"
  | "layered_standee"
  | "acrylic_block"
  | "card"
  | "lenticular_card"
  | "physical"
  | "ugc-badge"
  | "ugc-card";

const UGC_CARD_FRONT_MATERIAL_NAMES = new Set([
  ...UGC_CARD_FRONT_MATERIALS.map((material) => material.unityMaterialName),
  ...UGC_CARD_FRONT_CARD_LIT_MATERIALS.map((material) => material.unityMaterialName)
]);

// 预览由挂载入口决定，避免与外部 JSON 中的同名字段冲突。
const samplePreview = Symbol("samplePreview");
type DisplayDetail = CardDetailResult & { [samplePreview]?: true };

export function selectFrontTexture(detail: CardDetailResult, preview: boolean): DisplayDetail {
  if (!preview) return detail;

  const sample = detail.card.main_texture_sample;
  if (typeof sample !== "string" || !sample.trim()) {
    throw new Error("Goodz preview detail has no SAMPLE front texture");
  }
  const card = { ...detail.card, main_texture: sample, base_img_ui: sample };
  // 只有第一帧有水印预览图。不要让原始附加帧进入预览缓存或纹理加载流程。
  if (card.type.toLowerCase() === "lenticular_card") delete card.frame_textures;
  if (card.type.toLowerCase() === "layered_standee" && Array.isArray(card.plate_textures)) {
    card.plate_textures = card.plate_textures.map(() => sample);
  }
  return { ...detail, card, [samplePreview]: true };
}

export function mapCardTypeToCategoryId(
  card: CardDetail,
  materialCollection?: CardMaterialCollection | null
): GoodzCategoryId {
  const categoryId = card.type.toLowerCase() as GoodzCategoryId;
  // 服务端 type=card 但正面材质是 UGC 卡牌材质(Card_Lit / UGC 家族)时按 ugc-card 渲染。
  if (categoryId === "card") {
    const frontMaterial = materialCollection?.Front?.[0];
    if (frontMaterial && UGC_CARD_FRONT_MATERIAL_NAMES.has(frontMaterial)) {
      return "ugc-card";
    }
  }
  return categoryId;
}

const CLEAR_CARD_METAL_PRESET_NAMES = new Set<ClearCardMetalPreset>([
  "gold",
  "silver",
  "rose-gold",
  "champagne",
  "gunmetal",
  "holo-silver"
]);

function resolveClearCardMetalPresetHint(value?: string): ClearCardMetalPreset | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase() as ClearCardMetalPreset;
  return CLEAR_CARD_METAL_PRESET_NAMES.has(normalized) ? normalized : undefined;
}

export function buildItemFromCardDetail(
  categoryId: GoodzCategoryId,
  result: DisplayDetail
): GoodzItem {
  const { card, materials } = result;
  const base = {
    id: String(card.id),
    name: card.name,
    code: card.name,
    thumbnailUrl: card.base_img_ui
  };

  switch (categoryId) {
    case "acrylic":
      return {
        ...base,
        ...(card.thumbnail_region && { thumbnailRegion: card.thumbnail_region }),
        modelUrl: card.base_3d_web,
        frontTextureUrl: card.main_texture,
        backTextureUrl: card.main_texture_back ?? card.main_texture
      } as GoodzItem;

    case "batchi":
      return {
        ...base,
        frontTextureUrl: card.main_texture,
        laserMaskTextureUrl: card.masking_ink_texture || undefined,
        hotStampingMaskTextureUrl: card.hot_stamping_texture || undefined,
        backAddTextureUrl: card.back_texture || undefined,
        materialCollection: materials ?? undefined
      } as GoodzItem;

    case "enamel_pin": {
      if (card.goodz_material === "plique-a-jour") {
        return {
          ...base,
          broochMeshUrl: card.brooch_mesh_url ?? card.base_3d_web ?? "",
          ...(card.main_texture ? { pliqueInkTextureUrl: card.main_texture } : {}),
          ...(card.normal_map_texture ? { pliqueFrontTextureUrl: card.normal_map_texture } : {}),
          ...(card.normal_map_texture_back ? { pliqueBackTextureUrl: card.normal_map_texture_back } : {}),
          ...(card.masking_ink_texture ? { pliqueDataTextureUrl: card.masking_ink_texture } : {}),
          ...(card.refraction_pattern ? { pliqueGlassTextureUrl: card.refraction_pattern } : {}),
          ...(card.plique_config ? { pliqueConfig: card.plique_config } : {}),
          shaderStyle: "plique-a-jour"
        } as GoodzItem;
      }
      if (card.goodz_material === "enamel-charm" || card.goodz_material === "ice-rabbit-enamel") {
        const opticalUrl = card.refraction_pattern ?? card.normal_map_texture ?? undefined;
        const secondaryOpticalUrl = card.normal_map_texture_back ?? card.masking_ink_texture ?? undefined;
        return {
          ...base,
          broochMeshUrl: card.brooch_mesh_url ?? card.base_3d_web ?? "",
          ...(opticalUrl ? { charmOpticalTextureUrl: opticalUrl } : {}),
          ...(secondaryOpticalUrl ? { charmSecondaryOpticalTextureUrl: secondaryOpticalUrl } : {}),
          ...(card.enamel_charm_config ? { charmConfig: card.enamel_charm_config } : {}),
          shaderStyle: "enamel-charm"
        } as GoodzItem;
      }
      const reliefUrl = card.brooch_relief_texture ?? card.masking_ink_texture ?? undefined;
      return {
        ...base,
        broochMeshUrl: card.brooch_mesh_url ?? card.base_3d_web ?? "",
        ...(reliefUrl ? { broochReliefTextureUrl: reliefUrl } : {}),
        ...(card.normal_map_texture ? { enamelNormalTextureUrl: card.normal_map_texture } : {}),
        ...(card.normal_map_texture_back ? { stampNormalTextureUrl: card.normal_map_texture_back } : {}),
        ...(card.goodz_material === "baked-enamel-edge" ? { shaderStyle: "baked-enamel-edge" } : {})
      } as GoodzItem;
    }

    case "clear_card": {
      const mouldUrl = card.clear_card_mould_texture ?? card.masking_ink_texture ?? undefined;
      const effectMaskUrl = card.clear_card_effect_mask ?? card.hot_stamping_texture ?? undefined;
      const tintMapUrl = card.clear_card_tint_map ?? card.coating_texture ?? undefined;
      const presetHint = resolveClearCardMetalPresetHint(card.goodz_material);
      const mergedConfig =
        card.clear_card_config || presetHint
          ? {
              ...(presetHint ? { metalPreset: presetHint } : {}),
              ...(card.clear_card_config ?? {})
            }
          : undefined;
      return {
        ...base,
        ...(card.base_3d_web ? { modelUrl: card.base_3d_web } : {}),
        figureTextureUrl: card.main_texture,
        ...(card.main_texture_back ? { backFigureTextureUrl: card.main_texture_back } : {}),
        ...(mouldUrl ? { mouldTextureUrl: mouldUrl } : {}),
        ...(effectMaskUrl ? { effectMaskTextureUrl: effectMaskUrl } : {}),
        ...(tintMapUrl ? { tintMapTextureUrl: tintMapUrl } : {}),
        ...(card.clear_card_caustic_texture ? { causticPoolUrl: card.clear_card_caustic_texture } : {}),
        ...(mergedConfig ? { clearCardConfig: mergedConfig } : {})
      } as GoodzItem;
    }

    case "shikishi": {
      const signatureText =
        card.shikishi_signature_text?.trim() || card.shikishi_config?.signatureText?.trim() || undefined;
      const signatureUrl =
        !signatureText
          ? (card.shikishi_signature_texture ?? card.hot_stamping_texture ?? undefined)
          : undefined;
      const flakesUrl = card.shikishi_flakes_texture ?? card.back_texture ?? undefined;
      const materialHint = card.goodz_material?.trim().toLowerCase();
      const artModeHint =
        materialHint === "color"
          ? ("color" as const)
          : materialHint === "lineart"
            ? ("lineart" as const)
            : materialHint === "auto"
              ? ("auto" as const)
              : undefined;
      const mergedConfig =
        card.shikishi_config || artModeHint
          ? {
              ...(artModeHint ? { artMode: artModeHint } : {}),
              ...(card.shikishi_config ?? {})
            }
          : undefined;
      return {
        ...base,
        ...(card.base_3d_web ? { modelUrl: card.base_3d_web } : {}),
        frontTextureUrl: card.main_texture,
        ...(signatureText ? { signatureText } : {}),
        ...(signatureUrl ? { signatureTextureUrl: signatureUrl } : {}),
        ...(flakesUrl ? { goldFlakesTextureUrl: flakesUrl } : {}),
        ...(mergedConfig ? { shikishiConfig: mergedConfig } : {})
      } as GoodzItem;
    }

    case "card":
      return {
        ...base,
        frontTextureUrl: card.main_texture,
        backTextureUrl: card.main_texture_back ?? "",
        materialCollection: materials ?? undefined,
        goodzMaterial: card.goodz_material || undefined,
        normalTextureUrl: card.normal_map_texture ?? "",
        laserMaskTextureUrl: card.masking_ink_texture ?? "",
        laserNormalTextureUrl: card.holographic_texture ?? "",
        glossOilMaskTextureUrl: card.gloss_varnish_texture ?? "",
        coatingMaskTextureUrl: card.coating_texture ?? "",
        refPatternNormalTextureUrl: card.refraction_pattern ?? "",
        refPatternMaskTextureUrl: card.refraction_pattern_mask ?? "",
        hotStampingMaskTextureUrl: card.hot_stamping_texture ?? "",
        backLaserMaskTextureUrl: card.masking_ink_texture_back ?? undefined,
        backGlossOilMaskTextureUrl: card.gloss_varnish_texture_back ?? undefined,
        backNormalTextureUrl: card.normal_map_texture_back ?? undefined
      } as GoodzItem;

    case "lenticular_card": {
      const extra = Array.isArray(card.frame_textures) ? card.frame_textures : [];
      if (card.lens_lpi === LENTICULAR_CONFIG.lensLpi) {
        // 预览沿用竖版构图和默认卡背，水印单图不参与制版。
        if (result[samplePreview]) return { ...base, portrait: true, frontTextureUrl: card.main_texture.trim() };
        return {
          ...base,
          kind: "print",
          lensLpi: card.lens_lpi,
          frameTextureUrls: normalizePrintFrameUrls([card.main_texture, ...extra])
        };
      }
      const secondTextureUrl = typeof extra[0] === "string" ? extra[0].trim() : "";
      return {
        ...base,
        frontTextureUrl: card.main_texture,
        ...(secondTextureUrl ? { secondTextureUrl } : {}),
        ...(card.main_texture_back ? { backTextureUrl: card.main_texture_back } : {})
      };
    }

    case "instant_film":
      return {
        ...base,
        frontConfig: materials?.Front?.[0] === "Mat_PolaroidFilmFace_003" ? UNITY_FILM_FACE_003 : undefined,
        frontTextureUrl: card.main_texture,
        hotStampingMaskTextureUrl: card.hot_stamping_texture || undefined,
        hotStampingNormalTextureUrl: card.normal_map_texture || undefined
      } as GoodzItem;

    case "acrylic_block": {
      // 方砖查看器按模型 ID 选择横竖相机，卡片 ID 可能是业务编号。
      const modelName = card.base_3d_web?.split(/[?#]/, 1)[0].split("/").pop();
      const block = BLOCK_CATEGORY.items.find((item) => modelName === `${item.id}.glb`)
        ?? BLOCK_CATEGORY.items.find((item) => item.id === base.id)
        ?? BLOCK_CATEGORY.items[0];
      return {
        ...base,
        id: block.id,
        ...(card.thumbnail_region && { thumbnailRegion: card.thumbnail_region }),
        modelUrl: card.base_3d_web || block.modelUrl,
        frontTextureUrl: card.main_texture,
        backTextureUrl: card.main_texture_back?.trim() || card.main_texture
      };
    }

    case "layered_standee":
      return { ...base, ...layeredArtwork(card.main_texture, card.plate_textures) };

    case "acrylic_stand":
      return {
        ...base,
        ...(card.thumbnail_region && { thumbnailRegion: card.thumbnail_region }),
        modelUrl: card.base_3d_web,
        frontTextureUrl: card.main_texture
      } as GoodzItem;

    case "physical":
      return {
        ...base,
        displayType: "pack",
        frontTextureUrl: card.main_texture,
        backTextureUrl: card.main_texture_back ?? undefined,
        stickerTextureUrl: card.packStickerImg ?? card.main_texture_back ?? card.main_texture
      } as GoodzItem;

    case "ugc-badge":
      return {
        ...base,
        frontTextureUrl: card.main_texture,
        ...(card.main_texture_back ? { backTextureUrl: card.main_texture_back } : {}),
        ...(materials
          ? { materialCollection: materials }
          : {})
      } as GoodzItem;

    case "ugc-card":
      return {
        ...base,
        frontTextureUrl: card.main_texture,
        ...(card.normal_map_texture ? { normalTextureUrl: card.normal_map_texture } : {}),
        ...(card.masking_ink_texture ? { laserMaskTextureUrl: card.masking_ink_texture } : {}),
        ...(card.holographic_texture ? { laserNormalTextureUrl: card.holographic_texture } : {}),
        ...(card.gloss_varnish_texture ? { glossOilMaskTextureUrl: card.gloss_varnish_texture } : {}),
        ...(card.hot_stamping_texture ? { hotStampingMaskTextureUrl: card.hot_stamping_texture } : {}),
        ...(card.refraction_pattern ? { refPatternNormalTextureUrl: card.refraction_pattern } : {}),
        ...(card.refraction_pattern_mask ? { refPatternMaskTextureUrl: card.refraction_pattern_mask } : {}),
        ...(card.main_texture_back ? { backTextureUrl: card.main_texture_back } : {}),
        ...(card.masking_ink_texture_back ? { backLaserMaskTextureUrl: card.masking_ink_texture_back } : {}),
        ...(card.gloss_varnish_texture_back ? { backGlossOilMaskTextureUrl: card.gloss_varnish_texture_back } : {}),
        ...(card.normal_map_texture_back ? { backNormalTextureUrl: card.normal_map_texture_back } : {}),
        ...(materials
          ? { materialCollection: materials }
          : {})
      } as GoodzItem;

    default:
      throw new Error(`Unsupported category: ${categoryId satisfies never}`);
  }
}
