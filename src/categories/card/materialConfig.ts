import { assetUrl, type AssetUrlResolver } from "../assetUrl";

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

export type CardMaterialPresetEntry = {
  id: string;
  /** viewer 中 CARD_FACE_PRESET_ASSETS 的键名 */
  front: string;
  middle: string;
  /** viewer 中 CARD_BACK_PRESET_ASSETS 的键名 */
  back: string;
};

export type CardMaterialPresetIds = {
  frontPresetId: string;
  backPresetId: string;
};

const configPromises = new Map<string, Promise<CardMaterialPresetEntry[]>>();

function waitForConfigPromise<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) {
    return promise;
  }
  signal.throwIfAborted();
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

/**
 * 加载卡牌材质配置表。
 *
 * 配置表把服务器下发的 `goodz_material` 直接映射到 front / back 的 presetId，
 * 与 CARD_FACE_PRESET_ASSETS / CARD_BACK_PRESET_ASSETS 的键名一一对应。
 */
export function loadCardMaterialConfig(resolve: AssetUrlResolver = assetUrl, signal?: AbortSignal): Promise<CardMaterialPresetEntry[]> {
  const url = resolve("assets/shared/textures/bases/materialPresets.json");
  let promise = configPromises.get(url);
  if (!promise) {
    promise = fetch(url)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load card material presets: ${response.status}`);
        }
        return (await response.json()) as CardMaterialPresetEntry[];
      })
      .catch((error: unknown) => {
        configPromises.delete(url);
        throw error;
      });
    configPromises.set(url, promise);
  }
  return waitForConfigPromise(promise, signal);
}


/**
 * 把 Unity 材质球名转成 viewer 的 presetId。
 *
 * 规则与 extract-card-material-presets.cjs / extract-card-preset-assets.cjs
 * 中的 `toPresetId` 保持一致：
 *   Mat_CardFace_5_YueBo -> face_5_yue_bo
 *   Mat_CardBack_002     -> back_002
 *   Mat_CardFace_THBH_31 -> face_thbh_31
 */
export function materialNameToPresetId(materialName: string): string {
  const match = materialName.match(/Mat_Card(Face|Back)_(.+)/);
  if (!match) {
    return materialName.toLowerCase();
  }
  const side = match[1].toLowerCase();
  const suffix = match[2]
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/-/g, "_")
    .toLowerCase();
  return `${side}_${suffix}`;
}

/**
 * 根据 `goodz_material` 从本地配置表中解析出 front / back 的 presetId。
 * Middle 目前固定使用 Mat_CardMid_002，无需额外映射。
 */
export function resolvePresetIdsFromGoodzMaterial(
  config: CardMaterialPresetEntry[],
  goodzMaterial: string
): CardMaterialPresetIds | null {
  const entry = config.find((item) => item.id === goodzMaterial);
  if (!entry) {
    return null;
  }
  return {
    frontPresetId: entry.front,
    backPresetId: entry.back
  };
}

/**
 * 从服务器返回的材质集合对象中解析 front / back 的 presetId。
 * 只取 Front / Back 数组的第一个材质球名进行映射；Middle 固定走默认。
 */
export function resolvePresetIdsFromMaterialCollection(
  collection: CardMaterialCollection
): CardMaterialPresetIds | null {
  const frontMaterial = collection.Front[0];
  const backMaterial = collection.Back[0];
  if (!frontMaterial || !backMaterial) {
    return null;
  }
  return {
    frontPresetId: materialNameToPresetId(frontMaterial),
    backPresetId: materialNameToPresetId(backMaterial)
  };
}
