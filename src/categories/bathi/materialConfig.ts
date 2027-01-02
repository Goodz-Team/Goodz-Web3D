export type BadgeMaterialCollection = {
  Front?: readonly string[] | null;
  Middle?: readonly string[] | null;
  Back?: readonly string[] | null;
};

export type BadgeFrontMaterialId =
  | "Mat_BadgeFront_Layered"
  | "Mat_BadgeFront"
  | "Mat_BadgeFront_001"
  | "Mat_BadgeFront_002"
  | "Mat_BadgeFront_BA_Shiroko";

export type BadgeReflectionProbeName =
  | "Pre_ReflectionProbe_001"
  | "Pre_ReflectionProbe_002";

/** Resolves the Unity front material selected by the server's Front slot. */
export function resolveBadgeFrontMaterialId(
  materialCollection?: BadgeMaterialCollection
): BadgeFrontMaterialId {
  if (materialCollection?.Front?.includes("Mat_BadgeFront_Layered")) {
    return "Mat_BadgeFront_Layered";
  }

  if (materialCollection?.Front?.includes("Mat_BadgeFront_BA_Shiroko")) {
    return "Mat_BadgeFront_BA_Shiroko";
  }

  if (materialCollection?.Front?.includes("Mat_BadgeFront_001")) {
    return "Mat_BadgeFront_001";
  }

  return materialCollection?.Front?.includes("Mat_BadgeFront_002")
    ? "Mat_BadgeFront_002"
    : "Mat_BadgeFront";
}

export type BadgeBackMaterialId = "Mat_BadgeBack" | "Mat_BadgeBack_001";
export type BadgePinMaterialId = "Mat_BadgePin" | "Mat_BadgePin_001" | "Mat_BadgePin_002";
export type BadgeSmoothMaterialId = "Mat_BadgeSmooth" | "Mat_BadgeSmooth_001";
export type BadgeModelVariant = "Mod_Badge_003" | "Mod_Badge_004";

export type BadgeMiddleMaterialIds = {
  pin: BadgePinMaterialId;
  secondaryPin: BadgePinMaterialId | null;
  smooth: BadgeSmoothMaterialId;
};

function isBadgePinMaterialId(value: string): value is BadgePinMaterialId {
  return value === "Mat_BadgePin" || value === "Mat_BadgePin_001" || value === "Mat_BadgePin_002";
}

function isBadgeSmoothMaterialId(value: string): value is BadgeSmoothMaterialId {
  return value === "Mat_BadgeSmooth" || value === "Mat_BadgeSmooth_001";
}

export function resolveBadgeBackMaterialId(
  materialCollection?: BadgeMaterialCollection
): BadgeBackMaterialId {
  if (!materialCollection?.Back?.length && resolveBadgeFrontMaterialId(materialCollection) === "Mat_BadgeFront_Layered") {
    return "Mat_BadgeBack_001";
  }
  return materialCollection?.Back?.includes("Mat_BadgeBack_001") ? "Mat_BadgeBack_001" : "Mat_BadgeBack";
}

export function resolveBadgeMiddleMaterialIds(
  materialCollection?: BadgeMaterialCollection
): BadgeMiddleMaterialIds {
  const middle = materialCollection?.Middle ?? [];
  if (!middle.length && resolveBadgeFrontMaterialId(materialCollection) === "Mat_BadgeFront_Layered") {
    return { pin: "Mat_BadgePin_001", secondaryPin: "Mat_BadgePin_002", smooth: "Mat_BadgeSmooth_001" };
  }
  const pins = middle.filter(isBadgePinMaterialId);
  const pin = pins[0] ?? "Mat_BadgePin";
  return {
    pin,
    secondaryPin: pins.find((candidate) => candidate !== pin) ?? null,
    smooth: middle.find(isBadgeSmoothMaterialId) ?? "Mat_BadgeSmooth"
  };
}

export function resolveBadgeModelVariant(
  materialCollection?: BadgeMaterialCollection
): BadgeModelVariant {
  if (resolveBadgeFrontMaterialId(materialCollection) === "Mat_BadgeFront_Layered") return "Mod_Badge_004";
  return resolveBadgeFrontMaterialId(materialCollection) === "Mat_BadgeFront_BA_Shiroko"
    ? "Mod_Badge_004"
    : "Mod_Badge_003";
}

/** 非默认吧唧材质使用 002 场景烘焙的反射探针。 */
export function resolveBadgeReflectionProbeName(
  materialCollection?: BadgeMaterialCollection
): BadgeReflectionProbeName {
  return resolveBadgeFrontMaterialId(materialCollection) !== "Mat_BadgeFront"
    ? "Pre_ReflectionProbe_002"
    : "Pre_ReflectionProbe_001";
}
