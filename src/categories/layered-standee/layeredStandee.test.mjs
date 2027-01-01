import assert from "node:assert/strict";
import test from "node:test";
import { LAYERED_STANDEE_CATEGORY, orderedPlates } from "./catalog.ts";
import { baseGeometry, foot, plateGeometry } from "./geometry.ts";

const [item] = LAYERED_STANDEE_CATEGORY.items;
const [disc, figure, cloud] = item.plates;

for (const plates of [
  [cloud, disc],
  item.plates,
  [disc, { ...figure, z: -60 }, { ...figure, z: 60 }, cloud]
]) {
  test(`builds ${plates.length} freestanding plates and their matching slots`, () => {
    const sorted = orderedPlates(plates);
    assert.equal(sorted.length, plates.length);
    const base = baseGeometry({ ...item, plates });
    assert.ok(base.positions.every(Number.isFinite));
    for (const [i, plate] of sorted.entries()) {
      if (i) assert.ok(plate.z - sorted[i - 1].z > item.thickness);
      const data = plateGeometry(plate, item.thickness);
      assert.ok(data.positions.every(Number.isFinite) && data.normals.every(Number.isFinite));
      assert.ok(Math.min(...data.positions.filter((_, j) => j % 3 === 1)) > -item.base.thickness);
      const [l, r] = foot(plate);
      for (const x of [l + 12, r - 12]) {
        assert.ok(base.positions.some((v, j) => j % 3 === 0 && Math.abs(v - x) < .001 &&
          base.positions[j + 1] === 0 && base.positions[j + 2] === -plate.z + item.thickness / 2 + 4));
      }
    }
  });
}

for (const count of [0, 1, 5]) {
  test(`rejects ${count} plates before opening a WebGL context`, () => {
    assert.throws(() => orderedPlates(Array(count).fill(disc)), new RegExp(`2 to 4 plates, received ${count}`));
  });
}
