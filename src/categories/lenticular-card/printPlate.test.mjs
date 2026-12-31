import assert from "node:assert/strict";
import test from "node:test";
import { createLensPlate, frameLayout, lensPlateLayout } from "./printPlate.ts";
import { artworkWindow } from "./artwork.ts";
import { LENTICULAR_CONFIG, PRINT_LAYOUTS } from "./config.ts";
import { PRINT_75 } from "./lenticular-lens/profile.ts";

test("每种光栅规格的全部列档都完整覆盖一个周期，主图居中且墨条边界落在整列", () => {
  assert.deepEqual(LENTICULAR_CONFIG.supportedFrameCounts, [2, 3, 4]);
  assert.equal(PRINT_75.lpi, LENTICULAR_CONFIG.lensLpi);
  for (const count of LENTICULAR_CONFIG.supportedFrameCounts) {
    const { columnTiers } = PRINT_LAYOUTS[count];
    assert.ok(columnTiers.length > 0);
    assert.deepEqual(columnTiers, [...new Set(columnTiers)].sort((a, b) => b - a));
    for (const columns of columnTiers) {
      const { centers, shift } = frameLayout(count, columns);
      assert.equal(centers.length, count);
      assert.equal(centers[0] - shift, 0.5);
      const width = columns / count;
      assert.ok(Number.isInteger(width) && width > 0);
      const coverage = Array(columns).fill(0);
      for (const center of centers) {
        const start = center * columns - width / 2;
        assert.ok(Number.isInteger(start));
        for (let i = 0; i < width; i++) coverage[(start + i + columns) % columns]++;
      }
      assert.deepEqual(coverage, Array(columns).fill(1));
    }
  }
});

test("横版取景等比铺满，竖图按指定高度裁切，超宽图水平居中", () => {
  const aspect = 88 / 63.5;
  for (const [w, h] of [[88, 63.5], [63.5, 88], [1900, 600]]) {
    for (const y of [0, 0.38, 0.5, 1]) {
      const crop = artworkWindow(w, h, aspect, y);
      assert.ok(Math.abs(w * crop.width / (h * crop.height) - aspect) < 1e-10);
      assert.equal(Math.max(crop.width, crop.height), 1);
      assert.equal(crop.x + crop.width / 2, 0.5);
      assert.ok(crop.y >= 0 && crop.y + crop.height <= 1);
      if (w < h && y === 0.38) assert.equal(crop.y + crop.height / 2, y);
    }
  }
});

test("75 线印版保留实际节距，低分辨率只减少周期内的列数", () => {
  for (const limit of [1040, 2048, 2078, 2079, 4096]) {
    const layout = lensPlateLayout(limit, Infinity, 2);
    const columns = limit < 2079 ? 4 : 8;
    assert.deepEqual(layout, {
      frameCount: 2, centers: [0.5, 0], periods: 188, columnsPerPeriod: columns, pitch: 25.4/75,
      width: 188 * columns, height: columns === 8 ? 2079 : 1040
    });
    const mmPerPixel = PRINT_75.pitch / columns;
    const margin = (layout.width * mmPerPixel - PRINT_75.width) / 2;
    assert.ok(layout.height <= limit && layout.height * mmPerPixel >= PRINT_75.height);
    assert.ok(Math.abs(margin - PRINT_75.pitch / 4) < 1e-10);
  }
  for (const invalid of [0, 1024, NaN]) {
    assert.throws(() => lensPlateLayout(invalid, Infinity, 2), RangeError);
  }
});

test("75 线片按默认视距制版，首尾柱顶主光线也落在 A 条中心附近", () => {
  const { pitch, thickness, ior, width, height } = PRINT_75;
  const distance = 224;
  for (const invalid of [0, thickness, -1, NaN]) {
    assert.throws(() => lensPlateLayout(4096, invalid, 2), RangeError);
  }
  for (const limit of [2048, 4096]) {
    const plate = lensPlateLayout(limit, distance, 2);
    assert.equal(plate.periods,188);
    assert.deepEqual([plate.width,plate.height],limit === 2048 ? [752,1038] : [1504,2075]);
    const px = plate.pitch/plate.columnsPerPeriod;
    assert.equal((25.4/plate.pitch).toFixed(2), "74.86");
    assert.equal((25.4/px).toFixed(2), limit === 2048 ? "299.44" : "598.89");
    assert.ok(plate.height*px >= height && plate.height*px < height+px);
    assert.ok(plate.width*px >= width && plate.width*px < width+2*plate.pitch);
    for (let i = 0; i < plate.periods; i++) {
      const k = i+0.5-plate.periods/2;
      const x = k*pitch;
      const angle = Math.atan(x/(distance-thickness));
      const refracted = Math.asin(Math.sin(angle)/ior);
      const hit = x+thickness*Math.tan(refracted);
      assert.ok(Math.abs(hit-k*plate.pitch) < 0.004*plate.pitch);
    }
  }
});

test("75 线双变底图沿竖向固定，中央谷底为 B，两档分辨率取景一致", async t => {
  const { createCanvas } = await import("canvas");
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  const a = createCanvas(100, 300), b = createCanvas(100, 300);
  for (const [image, color] of [[a, "#ff0000"], [b, "#0000ff"]]) {
    const ctx = image.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 208, 150);
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 150, 208, 150);
  }
  for (const [limit, stripe] of [[4096, "BBAAAABB"], [2048, "BAAB"]]) {
    const layout = lensPlateLayout(limit, 224, 2);
    const plate = await createLensPlate([a, b], layout, 0.25);
    assert.equal(plate.width, 188 * stripe.length);
    assert.equal(plate.height, layout.height);
    for (const y of [10, plate.height / 2, plate.height - 10]) {
      const row = plate.getContext("2d").getImageData(0, y, plate.width, 1).data;
      const actual = Array.from({ length: plate.width }, (_, x) =>
        row[x * 4] === 255 ? "A" : row[x * 4 + 2] === 255 ? "B" : "?");
      assert.equal(actual.join(""), stripe.repeat(188));
    }
  }
});

test("三、四变按 GPU 限制选择完整列档，原图帧数超限或缺失时报错", async () => {
  for (const [count, tiers] of [[3, [[779, 3], [1557, 6], [3113, 12]]], [4, [[1038, 4], [2075, 8]]]]) {
    assert.throws(() => lensPlateLayout(tiers[0][0] - 1, 224, count), /纹理尺寸上限/);
    for (const [height, columns] of tiers) {
      const layout = lensPlateLayout(height, 224, count);
      assert.equal(layout.frameCount, count);
      assert.equal(layout.height, height);
      assert.equal(layout.width, 188 * columns);
      assert.equal(layout.columnsPerPeriod, columns);
      assert.equal(layout.pitch, lensPlateLayout(4096, 224, 2).pitch);
      await assert.rejects(createLensPlate([], layout), /帧数不一致/);
    }
  }
  for (const count of [undefined, 0, 1, 3.5, 5]) assert.throws(() => lensPlateLayout(4096, 224, count), RangeError);
  assert.throws(() => frameLayout(4, 6), RangeError);
});

test("三、四变的印版首尾和各周期按光线相位交错，透明帧不残留前一帧的颜色", async t => {
  const { createCanvas } = await import("canvas");
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  const frames = ["red", "lime", "blue", "transparent"].map(color => {
    const canvas = createCanvas(40, 60);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 40, 60);
    return canvas;
  });
  for (const [count, limit, stripe] of [
    [3, 1024, "CAB"], [3, 2048, "CCAABB"], [3, 4096, "CCCCAAAABBBB"],
    [4, 2048, "DCAB"], [4, 4096, "DCCAABBD"]
  ]) {
    const layout = lensPlateLayout(limit, 224, count);
    const { centers, shift } = frameLayout(count, layout.columnsPerPeriod);
    assert.equal(centers[0] - shift, 0.5);
    assert.ok(Math.abs(centers[1] - shift - (0.5 + 1/count)) < 1e-12);
    assert.ok(Math.abs(centers[2] - shift - (0.5 - 1/count)) < 1e-12);
    if (count === 4) assert.equal(centers[3] - shift, 0);
    const plate = await createLensPlate(frames.slice(0, count), layout);
    const row = plate.getContext("2d").getImageData(0, Math.floor(plate.height / 2), plate.width, 1).data;
    const rgba = { A: [255,0,0,255], B: [0,255,0,255], C: [0,0,255,255], D: [0,0,0,0] };
    for (let i = 0; i < plate.width; i++) {
      const expected = stripe[i % stripe.length];
      assert.deepEqual([...row.subarray(i*4, i*4+4)], rgba[expected]);
    }
  }
});

test("竖版印刷时边框和中央图案均保持直立，预滤金线不混入相邻帧", async t => {
  const { createCanvas } = await import("canvas");
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  const a = createCanvas(80, 112), b = createCanvas(80, 112);
  for (const [image, color] of [[a, "red"], [b, "blue"]]) {
    const ctx = image.getContext("2d");
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, 80, 112);
    ctx.fillStyle = "lime";
    ctx.fillRect(70, 0, 10, 112);
    ctx.fillStyle = color;
    ctx.fillRect(10, 26, 60, 30);
    ctx.fillRect(40, 60, 1, 16);
  }
  const layout = { frameCount: 2, centers: [0.5, 0], width: 80, height: 112, periods: 10, columnsPerPeriod: 8, pitch: 1 };
  const ctx = (await createLensPlate([a, b], layout)).getContext("2d");
  const rgb = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
  assert.deepEqual(rgb(75, 56), [0, 255, 0]);
  assert.deepEqual(rgb(40, 41), [0, 0, 255]);
  assert.deepEqual(rgb(42, 41), [255, 0, 0]);
  assert.deepEqual(rgb(42, 58), [0, 0, 0]);
  assert.ok(rgb(42, 66)[0] > 0);
  assert.equal(rgb(42, 66)[2], 0);
  assert.equal(rgb(40, 66)[0], 0);
});

test("滑动滤波与逐列求和逐字节一致，保留透明区和两侧边缘", async t => {
  const { createCanvas } = await import("canvas");
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  globalThis.document = { createElement: () => createCanvas(1, 1) };
  const width = 48, height = 3;
  const source = createCanvas(width, height);
  const ctx = source.getContext("2d");
  for (let x = 0; x < width; x++) {
    ctx.fillStyle = `rgba(${x * 5}, ${255 - x * 4}, ${x * 19 % 256}, ${x % 7 / 6})`;
    ctx.fillRect(x, 0, 1, 1);
    if (x < 10 || x > 30) ctx.fillRect(x, 2, 1, 1);
  }
  const src = ctx.getImageData(0, 0, width, height).data;
  for (const columnsPerPeriod of [4, 8]) {
    const layout = { frameCount: 2, centers: [0.5, 0], width, height, periods: width / columnsPerPeriod, columnsPerPeriod, pitch: 1 };
    const radius = columnsPerPeriod / 2;
    const expected = ctx.getImageData(0, 0, width, height);
    for (let y = 0; y < height; y++) {
      for (let x = radius; x < width - radius; x++) {
        const i = (y * width + x) * 4;
        const sums = [0, 0, 0, 0];
        for (let k = i - 4 * radius; k <= i + 4 * radius; k += 4) {
          for (let c = 0; c < 3; c++) sums[c] += src[k + 3] * src[k + c] ** 2;
          sums[3] += src[k + 3];
        }
        if (!sums[3]) continue;
        for (let c = 0; c < 3; c++) expected.data[i + c] = Math.sqrt(sums[c] / sums[3]);
        expected.data[i + 3] = sums[3] / (2 * radius + 1);
      }
    }
    // 两帧传同一张图，逐列检查整张印版。参考值也经过画布的预乘透明度转换。
    const ref = createCanvas(width, height).getContext("2d");
    ref.putImageData(expected, 0, 0);
    const actual = (await createLensPlate([source, source], layout)).getContext("2d");
    assert.deepEqual(actual.getImageData(0, 0, width, height).data, ref.getImageData(0, 0, width, height).data);
  }
});

test("制版分批让出主线程，取消后跳过剩余帧，释放印版和滤波画布", async t => {
  const { createCanvas } = await import("canvas");
  const previous = globalThis.document;
  t.after(() => { globalThis.document = previous; });
  const canvases = [];
  globalThis.document = { createElement: () => {
    const canvas = createCanvas(1, 1);
    canvases.push(canvas);
    return canvas;
  } };
  let now = 0;
  t.mock.method(performance, "now", () => (now += 17));
  const frame = createCanvas(400, 32);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 0);
  await assert.rejects(createLensPlate([frame, null, null, null], lensPlateLayout(2048, 224, 4), undefined, controller.signal),
    { name: "AbortError" });
  assert.deepEqual(canvases.map(canvas => canvas.width), [0, 0]);
  assert.equal(frame.width, 400);
});
