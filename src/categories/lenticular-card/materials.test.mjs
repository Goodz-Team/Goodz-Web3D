import assert from "node:assert/strict";
import test from "node:test";
import { frameBlend, viewAngleSignal } from "../../rendering/viewAngleFrame.ts";
import { LENTICULAR_PRESET, lenticularLensDepth } from "./materials.ts";
import { lenticularFragment } from "./shaders.ts";

const { switchAngle, refractiveIndex, lensRadius, aperture, spotRadius, perspectiveFactor } = LENTICULAR_PRESET;
const depth = lenticularLensDepth(switchAngle, refractiveIndex);
// 横版卡的半宽、半高和普通卡片的相机距离。x、y 为卡面局部坐标，范围 [-1, 1]。
const center = [0, 0, 2.24];
function ray(yaw, x, y = 0, pitch = 0) {
  const a = yaw * Math.PI / 180;
  const b = pitch * Math.PI / 180;
  const tangent = [Math.cos(a), 0, Math.sin(a)];
  const up = [-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)];
  const pixel = center.map((c, i) => c + 0.44 * x * tangent[i] + 0.3175 * y * up[i]);
  const signal = viewAngleSignal(center, pixel, tangent, perspectiveFactor);
  const vertical = pixel.reduce((sum, v, i) => sum + v * up[i], 0) / Math.hypot(...pixel);
  const axial = Math.min(Math.abs(vertical), Math.sqrt(1 - signal * signal));
  return [signal * Math.sqrt(1 - (axial / refractiveIndex) ** 2), axial];
}

// 在圆弧的切向、轴向分别应用斯涅尔定律，独立核对 GLSL refract 的落点。
function transmissionB(yaw, x, phase, y, pitch) {
  const [across, axial] = ray(yaw, x, y, pitch);
  const outward = -Math.sqrt(Math.max(0, 1 - across ** 2 - axial ** 2));
  const u = phase * 2 * aperture;
  const nx = u / lensRadius;
  const nz = Math.sqrt(1 - nx * nx);
  const tangent = (across * nz - outward * nx) / refractiveIndex;
  const normal = Math.sqrt(1 - tangent ** 2 - (axial / refractiveIndex) ** 2);
  const slope = (tangent * nz - normal * nx) / (normal * nz + tangent * nx);
  const hit = u + (depth - lensRadius * (1 - nz)) * slope;
  return frameBlend(Math.abs(hit), 0.25 - spotRadius, 0.25 + spotRadius);
}
function meanB(yaw, x, y = 0, pitch = 0) {
  return (transmissionB(yaw, x, -0.25, y, pitch) + transmissionB(yaw, x, 0.25, y, pitch)) / 2;
}

test("the cylinder spans a whole pitch and exposes a curved, view-dependent surface", () => {
  const maxTilt = Math.asin(0.5 / lensRadius) * 180 / Math.PI;
  assert.ok(maxTilt > 40 && maxTilt < 41);
  assert.ok(aperture > 0 && aperture < 0.5);
  assert.ok(depth > lensRadius);
  const base = Math.sqrt(lensRadius ** 2 - 0.25);
  for (const slope of [-3, -0.6, 0, 0.6, 3]) {
    for (const x of [-0.499, -0.25, 0, 0.25, 0.499]) {
      const a = 1 + slope ** 2, b = base - slope * x, c = 0.25 - x ** 2;
      const root = Math.sqrt(b * b + a * c);
      const rise = b < 0 ? (root - b) / a : c / (b + root);
      const u = x - slope * rise;
      assert.ok(rise >= 0 && Math.abs(u) <= 0.5);
      assert.ok(Math.abs(Math.hypot(u, base + rise) - lensRadius) < 1e-12);
      assert.ok(base + rise - slope * u > 0, "交点应朝向相机");
    }
  }
});

test("pixel coverage preserves average reflection below two pixels and resolves the curved surface above it", () => {
  const { ridgeCount, ridgeFadeStart, ridgeFadeEnd } = LENTICULAR_PRESET;
  assert.equal(ridgeCount, 240);
  for (const pitch of [0.8, 1.5, 2, 2.5, 3.2, 4, 6, 9]) {
    const detail = frameBlend(pitch, ridgeFadeStart, ridgeFadeEnd);
    const w = Math.max(0.25, Math.min(0.5, 1 / pitch));
    for (let j = 0; j < 100; j++) {
      const weights = [-0.375, -0.125, 0.125, 0.375].map(center => {
        const d = Math.abs(j / 100 - 0.5 - center);
        const frac = Math.min(0.25, Math.max(0, w / 2 + 0.125 - Math.min(d, 1 - d))) / w;
        return 0.25 + (frac - 0.25) * detail;
      });
      assert.ok(Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-12);
      if (pitch <= 2) assert.deepEqual(weights, [0.25, 0.25, 0.25, 0.25]);
      if (pitch >= 4) assert.ok(Math.max(...weights) >= 0.5);
    }
  }
});

test("the optics use card-local phase and sample both artworks once at the same point", () => {
  assert.doesNotMatch(lenticularFragment, /gl_FragCoord/);
  assert.match(lenticularFragment, /refract\(incident,/);
  for (const frame of ["frameA", "frameB"]) {
    assert.equal(lenticularFragment.split("texture2D(" + frame + ", sampleUV)").length, 2);
  }
  const f0 = ((refractiveIndex - 1) / (refractiveIndex + 1)) ** 2;
  assert.ok(f0 > 0.038 && f0 < 0.04);
});

test("both edges and center show only A after snap and only B at either side", () => {
  for (const x of [-1, 0, 1]) {
    for (const phase of [-0.5, 0, 0.5]) {
      assert.deepEqual([0, -60, -18, 0, 18, 60, 0].map(yaw => transmissionB(yaw, x, phase)),
        [0, 1, 1, 0, 1, 1, 0]);
      // 6° 位于光斑边界。即使 B 为纯白、A 为纯黑，增量也必须小于半个 sRGB 色阶。
      for (const yaw of [-6, 6]) assert.ok(transmissionB(yaw, x, phase) * 12.92 * 255 < 0.5);
    }
  }
});

test("the secondary image remains faintly visible on either side of the midpoint", () => {
  for (const direction of [-1, 1]) {
    for (const x of [-1, 0, 1]) {
      const early = meanB(direction * 9, x);
      const late = 1 - meanB(direction * 15, x);
      assert.ok(early > 0.05 && early < 0.15, "约 9° 时 B 应隐约可见");
      assert.ok(late > 0.05 && late < 0.15, "约 15° 时 A 应留有轮廓");
    }
  }
});

test("at the critical angle each part of the card resolves both inks locally", () => {
  for (const direction of [-1, 1]) {
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      const yaw = direction * switchAngle;
      const low = transmissionB(yaw, x, -0.25 * direction);
      const high = transmissionB(yaw, x, 0.25 * direction);
      assert.ok(low > 0 && low < 0.5 && high > 0.5 && high < 1);
      assert.ok(Math.abs(meanB(yaw, x) - 0.5) < 0.05, "光栅交错应分布在整个卡面，不能形成横向擦除");
    }
  }
});

test("moving across the aperture reveals successive strips without a full-face jump", () => {
  for (const direction of [-1, 1]) {
    for (const x of [-1, 0, 1]) {
      for (const phase of [-0.5, -0.25, 0, 0.25, 0.5]) {
        let previous = 0;
        for (let step = 1; step <= 180; step++) {
          const weight = transmissionB(direction * step / 10, x, phase);
          assert.ok(weight >= previous && weight - previous < 0.02, "每 0.1° 透光量变化不超过两个百分点");
          previous = weight;
        }
        assert.equal(previous, 1);
      }
    }
  }
});

test("pitch preserves the selected view and the midpoint through both tilt directions", () => {
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const pitch of [-33, 0, 33]) {
        for (const phase of [-0.5, -0.25, 0, 0.25, 0.5]) {
          assert.equal(transmissionB(0, x, phase, y, pitch), 0);
          for (const dir of [-1, 1]) {
            assert.equal(transmissionB(dir * 18, x, phase, y, pitch), 1);
            assert.ok(Math.abs(meanB(dir * switchAngle, x, y, pitch) - 0.5) < 0.05);
          }
        }
      }
    }
  }
});

test("coating has a finite highlight and off-axis falloff independent of the print signal", () => {
  const { coatRoughness, coatStrength, ambientFill, grainStrength } = LENTICULAR_PRESET;
  assert.ok(ambientFill > 0 && ambientFill < 1);
  assert.ok(grainStrength > 0 && grainStrength < 1);
  const f0 = ((refractiveIndex - 1) / (refractiveIndex + 1)) ** 2;
  // 正视时沿柱镜横截面取半角。亮芯应比外圈集中，偏离镜面后仍有柔光。
  const distribution = (angle, x, y) =>
    1 / (x * y * ((Math.sin(angle) / x) ** 2 + Math.cos(angle) ** 2) ** 2);
  const lobe = angle => {
    const core = distribution(angle, 1.24 * coatRoughness, 0.85 * coatRoughness);
    const halo = distribution(angle, 2.95 * coatRoughness, 2.1 * coatRoughness);
    return coatStrength * f0 * (0.32 * core + 0.68 * halo) / 4;
  };
  assert.ok(lobe(0) > 0 && lobe(0) < 1);
  assert.ok(lobe(0) > lobe(0.12) && lobe(0.12) > lobe(0.36));
  assert.equal(lobe(-0.12), lobe(0.12));
});
