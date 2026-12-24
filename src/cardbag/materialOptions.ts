export type CardBagBackSurfaceMode = "cardBag" | "external";
export type CardBagFrontSurfaceMode = "cardBag" | "external";

export function resolveCardBagBackSurfaceMode(
  mode: CardBagBackSurfaceMode | undefined
): CardBagBackSurfaceMode {
  return mode ?? "cardBag";
}

export function shouldCreateCardBagBackSurface(mode: CardBagBackSurfaceMode | undefined) {
  return resolveCardBagBackSurfaceMode(mode) === "cardBag";
}

export function resolveCardBagFrontSurfaceMode(
  mode: CardBagFrontSurfaceMode | undefined
): CardBagFrontSurfaceMode {
  return mode ?? "cardBag";
}

export function shouldCreateCardBagFrontSurface(mode: CardBagFrontSurfaceMode | undefined) {
  return resolveCardBagFrontSurfaceMode(mode) === "cardBag";
}
