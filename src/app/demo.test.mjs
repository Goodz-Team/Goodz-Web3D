import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { createServer } from "vite";

const chrome = process.env.CHROME_BIN || "google-chrome";
const options = {
  skip: spawnSync(chrome, ["--version"]).error?.code === "ENOENT" && "Set CHROME_BIN to run the browser tests"
};

// Run the real page in an isolated Chrome profile. Only the WebGL mount is stubbed.
async function inBrowser(t, path, exercise) {
  const profile = await mkdtemp(join(tmpdir(), "goodz-demo-"));
  t.after(() => rm(profile, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({
    server: { host: "127.0.0.1", port: 0, hmr: false },
    plugins: [{
      name: "demo-test",
      configureServer({ middlewares }) {
        middlewares.use("/fixture", (_, res) => {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(`<!doctype html><iframe src="${path}"></iframe><script>
            window.onload = async () => {
              const result = await (${exercise})(frames[0]);
              document.body.innerText = JSON.stringify(result);
            };
          </script>`);
        });
        middlewares.use("/embed/goodz-viewer.es.js", (_, res) => {
          res.setHeader("Content-Type", "text/javascript");
          res.end(`export async function mountGoodzViewer({ cardDetail, container }) {
            if (cardDetail.card.type === "bad") throw new Error("Unknown goodz category: bad");
            const root = document.createElement("div");
            root.className = "goodz-viewer-root";
            container.append(root);
            if (window.mountGate) await window.mountGate;
            root.dataset.state = "ready";
            return { dispose() { root.remove(); }, getRotation() {} };
          }`);
        });
      }
    }]
  });
  t.after(() => server.close());
  await server.listen();
  const { stdout } = await promisify(execFile)(chrome, [
    "--headless", "--no-first-run", `--user-data-dir=${profile}`,
    "--dump-dom", "--virtual-time-budget=3000", server.resolvedUrls.local[0] + "fixture"
  ], { timeout: 30000 });
  const body = stdout.match(/<body>(.*?)<\/body>/s)?.[1];
  assert.ok(body?.startsWith("["), stdout);
  return JSON.parse(body);
}

test("Japanese home can scroll to the final category and playground", options, async t => {
  const reachable = await inBrowser(t, "/?lang=ja#/", win => {
    const home = win.document.querySelector(".home-screen");
    return [[580, 720], [600, 720], [844, 390]].map(([width, height]) => {
      win.frameElement.width = width;
      win.frameElement.height = height;
      home.scrollTop = home.scrollHeight;
      return [".category-button:last-child", ".home-embed-link"].every(selector => {
        const rect = home.querySelector(selector).getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= height;
      });
    });
  });
  assert.deepEqual(reachable, [true, true, true]);
});

test("lenticular canvas tracks window resizes without ResizeObserver and stops on disposal", options, async t => {
  const result = await inBrowser(t, "/?lang=en#/", async () => {
    const { mountLenticularCanvas } = await import("/src/app/ui/viewer/lenticular.ts");
    window.ResizeObserver = undefined;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    document.body.append(canvas);
    const values = [];
    const dispose = mountLenticularCanvas(canvas, { kind: "print" }, {
      setDisplayRegion: region => values.push(region.center.x)
    });
    const mounted = canvas.classList.contains("lenticular-canvas");
    canvas.width = 600;
    window.dispatchEvent(new Event("resize"));
    dispose();
    window.dispatchEvent(new Event("resize"));
    return [values, mounted, canvas.classList.contains("lenticular-canvas")];
  });
  assert.deepEqual(result, [[160, 300], true, false]);
});

test("history restores both language and route once per URL", options, async t => {
  const states = await inBrowser(t, "/?lang=ja#/", async win => {
    const doc = win.document;
    const app = doc.querySelector("#app");
    doc.querySelector(".category-button").click();
    await new Promise(resolve => win.addEventListener("hashchange", resolve, { once: true }));
    doc.querySelector('[data-locale="en"]').click();
    const observer = new MutationObserver(() => {});
    observer.observe(app, { childList: true });
    const restore = (url, hashChange) => {
      win.history.replaceState(null, "", url);
      win.dispatchEvent(new win.PopStateEvent("popstate"));
      if (hashChange) win.dispatchEvent(new win.HashChangeEvent("hashchange"));
      return [doc.documentElement.lang, app.dataset.view, observer.takeRecords().length];
    };
    return [restore("/?lang=ja#/", false), restore("/?lang=en#/batchi", true)];
  });
  assert.deepEqual(states, [["ja", "home", 1], ["en", "category", 1]]);
});

test("a failed remount stays failed across language switches until a valid retry", options, async t => {
  const states = await inBrowser(t, "/embed-demo.html?lang=en", async win => {
    const get = id => win.document.getElementById(id);
    const read = () => [get("status-text").textContent, get("viewer").childElementCount];
    const editor = get("card-json");
    while (!get("status-text").textContent.startsWith("Ready")) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    const original = editor.value;
    const detail = JSON.parse(original);
    detail.card.type = "bad";
    editor.value = JSON.stringify(detail);
    get("transparent-toggle").click();
    await new Promise(resolve => setTimeout(resolve, 0));
    const failed = read();
    get("lang-alt").click();
    const japanese = read();
    get("lang-btn").click();
    const english = read();
    editor.value = original;
    get("apply-btn").click();
    await new Promise(resolve => setTimeout(resolve, 0));
    return [failed, japanese, english, read()];
  });
  const error = ["Error: Unknown goodz category: bad", 0];
  assert.deepEqual(states.slice(0, 3), [error, ["読み込めませんでした", 0], error]);
  assert.match(states[3][0], /^Ready/);
  assert.equal(states[3][1], 1);
});

test("Apply during a pending remount leaves only one viewer to dispose", options, async t => {
  const states = await inBrowser(t, "/embed-demo.html?lang=en", async win => {
    const get = id => win.document.getElementById(id);
    const controls = [get("preset-select"), get("apply-btn"), get("transparent-toggle")];
    const disabled = () => controls.map(control => control.disabled);
    const count = () => get("viewer").querySelectorAll(".goodz-viewer-root").length;
    while (!win.goodzEmbedViewer) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    let release;
    win.mountGate = new Promise(resolve => { release = resolve; });
    get("transparent-toggle").click();
    get("apply-btn").click();
    const pending = disabled();
    release();
    await new Promise(resolve => setTimeout(resolve, 0));
    const ready = get("viewer").querySelectorAll('.goodz-viewer-root[data-state="ready"]').length;
    const mounted = count();
    win.goodzEmbedViewer.dispose();
    return [ready, mounted, count(), pending, disabled()];
  });
  assert.deepEqual(states, [1, 1, 0, [true, true, true], [false, false, false]]);
});
