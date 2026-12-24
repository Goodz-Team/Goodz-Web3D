import assert from "node:assert/strict";
import test from "node:test";

globalThis.window = { location: { search: "" } };
globalThis.Element = class {};
const { createCardBagViewerLifecycle } = await import("./cardBagViewerLifecycle.ts");

function createHarness(documentHidden = false) {
  const engine = {
    runCount: 0,
    stopCount: 0,
    runRenderLoop() { this.runCount += 1; },
    stopRenderLoop() { this.stopCount += 1; },
    setHardwareScalingLevel() {}
  };
  const intersectionObservers = [];
  globalThis.IntersectionObserver = class {
    constructor(callback) {
      this.callback = callback;
      this.disconnected = false;
      intersectionObservers.push(this);
    }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.window = new EventTarget();
  window.visualViewport = null;
  window.devicePixelRatio = 1;
  globalThis.document = new EventTarget();
  document.hidden = documentHidden;
  const canvas = new EventTarget();
  canvas.isConnected = true;
  const runtime = createCardBagViewerLifecycle({
    canvas,
    engine,
    scene: {},
    gesture: { dispose() {}, setRotation() {}, getRotation() {} },
    renderFrame() {},
    loadedMeshes: [],
    cancelMobileFraming() {},
    scheduleMobileFraming() {},
    debugEventName: (name) => name
  });
  return { runtime, engine, intersectionObservers };
}

test("render loop follows activation, document visibility and viewport intersection", () => {
  const { runtime, engine, intersectionObservers } = createHarness();

  runtime.setActive(false);
  assert.equal(engine.stopCount, 1);
  runtime.setActive(true);
  assert.equal(engine.runCount, 1);

  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(engine.stopCount, 2);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(engine.runCount, 2);

  intersectionObservers[0].callback([{ isIntersecting: false }]);
  assert.equal(engine.stopCount, 3);
  intersectionObservers[0].callback([{ isIntersecting: true }]);
  assert.equal(engine.runCount, 3);

  runtime.setActive(false);
  intersectionObservers[0].callback([{ isIntersecting: true }]);
  assert.equal(engine.runCount, 3);
  runtime.setActive(true);
  assert.equal(engine.runCount, 4);
  runtime.dispose();
  assert.equal(intersectionObservers[0].disconnected, true);
});

test("lifecycle pauses immediately when the document is already hidden", () => {
  const { runtime, engine } = createHarness(true);

  assert.equal(engine.stopCount, 1);
  assert.equal(engine.runCount, 0);
  runtime.dispose();
});
