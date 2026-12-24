import assert from "node:assert/strict";
import test from "node:test";

class FakeHTMLElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.style = {};
    this.attributes = new Map();
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  remove() {
    if (!this.parentElement) return;
    const index = this.parentElement.children.indexOf(this);
    if (index !== -1) this.parentElement.children.splice(index, 1);
    this.parentElement = null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  addEventListener() {}

  querySelectorAll(selector) {
    if (selector !== "[data-webgl-fallback]") return [];
    const results = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (child.dataset.webglFallback !== undefined) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }
}

globalThis.window ??= { location: { search: "" } };
globalThis.document = {
  body: new FakeHTMLElement("body"),
  createElement: (tagName) => new FakeHTMLElement(tagName)
};

const { showWebglFallback, removeWebglFallback } = await import("./webgl.ts");

test("fallback stays local to its canvas container and can be removed without accumulation", () => {
  const canvas = new FakeHTMLElement("canvas");
  const viewport = new FakeHTMLElement("div");
  viewport.appendChild(canvas);
  const logger = () => {};

  showWebglFallback(canvas, "test", {}, logger, "error", "/fallback.png");
  showWebglFallback(canvas, "test", {}, logger, "error", "/fallback.png");

  assert.equal(viewport.querySelectorAll("[data-webgl-fallback]").length, 1);
  assert.equal(viewport.querySelectorAll("[data-webgl-fallback]")[0].style.position, "absolute");
  removeWebglFallback(canvas);
  assert.equal(viewport.querySelectorAll("[data-webgl-fallback]").length, 0);
});
