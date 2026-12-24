import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveCardBagBackSurfaceMode,
  shouldCreateCardBagBackSurface
} from "./materialOptions.ts";

test("CardBag keeps its back surface by default", () => {
  assert.equal(resolveCardBagBackSurfaceMode(undefined), "cardBag");
  assert.equal(shouldCreateCardBagBackSurface(undefined), true);
});

test("external back mode hands the back surface to the category extension", () => {
  assert.equal(resolveCardBagBackSurfaceMode("external"), "external");
  assert.equal(shouldCreateCardBagBackSurface("external"), false);
});
