import { areDebugLogsEnabled } from "./options";

declare global {
  interface Window {
    __badgeDebugLog?: (level: string, ...args: unknown[]) => void;
    __badgeDebugGetLog?: () => string;
  }
}

export type DebugLogLevel = "debug" | "info" | "warn" | "error";

const ENABLE_DEBUG_LOGS = areDebugLogsEnabled();
const DEBUG_LOG_LIMIT = 180;
const DEBUG_COPY_BUTTON_ID = "badge-debug-copy-log";
const DEBUG_COPY_STYLE_ID = "badge-debug-copy-style";

type DebugLogEntry = {
  t: string;
  ms: number;
  level: DebugLogLevel;
  args: unknown[];
};

const debugStartTime = performance.now();
const debugEntries: DebugLogEntry[] = [];

function normalizeDebugValue(value: unknown, seen = new WeakSet<object>(), depth = 0): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack
    };
  }

  if (value instanceof Element) {
    return {
      tagName: value.tagName,
      id: value.id || undefined,
      className: value.className || undefined
    };
  }

  if (value === null || typeof value !== "object") {
    return value;
  }

  if (seen.has(value)) {
    return "[Circular]";
  }

  if (depth > 5) {
    return "[Object]";
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => normalizeDebugValue(item, seen, depth + 1));
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, normalizeDebugValue(item, seen, depth + 1)])
  );
}

function recordDebugLog(level: DebugLogLevel, ...args: unknown[]) {
  debugEntries.push({
    t: new Date().toISOString(),
    ms: Math.round(performance.now() - debugStartTime),
    level,
    args: args.map((arg) => normalizeDebugValue(arg))
  });

  if (debugEntries.length > DEBUG_LOG_LIMIT) {
    debugEntries.splice(0, debugEntries.length - DEBUG_LOG_LIMIT);
  }
}

function getDebugEventName(entry: DebugLogEntry) {
  const firstArg = entry.args[0];
  return typeof firstArg === "string" ? firstArg : null;
}

function createDebugSnapshot() {
  const latestByEvent: Record<string, DebugLogEntry> = {};

  debugEntries.forEach((entry) => {
    const eventName = getDebugEventName(entry);

    if (eventName) {
      latestByEvent[eventName] = entry;
    }
  });

  return JSON.stringify(
    {
      copiedAt: new Date().toISOString(),
      environment: {
        href: window.location.href,
        userAgent: navigator.userAgent,
        language: navigator.language,
        platform: navigator.platform,
        viewport: {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio,
          screenWidth: window.screen.width,
          screenHeight: window.screen.height
        },
        webgl: {
          webgl1: "WebGLRenderingContext" in window,
          webgl2: "WebGL2RenderingContext" in window
        }
      },
      summary: {
        copiedEntryCount: debugEntries.length,
        hasFirstFrame: Boolean(latestByEvent["render.firstFrame"]),
        hasContextLost: Boolean(latestByEvent["canvas.webglcontextlost"]),
        lastError: [...debugEntries].reverse().find((entry) => entry.level === "error") ?? null,
        latest: latestByEvent
      },
      entries: debugEntries
    },
    null,
    2
  );
}

async function copyTextToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some embedded/mobile browsers expose Clipboard API but reject it without a visible text selection.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.append(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

function setButtonLabel(button: HTMLButtonElement, label: string) {
  button.textContent = label;
  button.setAttribute("aria-label", label);
}

function installDebugCopyStyles() {
  if (document.getElementById(DEBUG_COPY_STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = DEBUG_COPY_STYLE_ID;
  style.textContent = `
    #${DEBUG_COPY_BUTTON_ID} {
      position: fixed;
      right: max(14px, env(safe-area-inset-right));
      bottom: max(14px, env(safe-area-inset-bottom));
      z-index: 2147483647;
      min-width: 92px;
      height: 34px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 6px;
      background: rgba(12, 12, 16, 0.82);
      color: rgba(255, 255, 255, 0.92);
      font: 600 12px/1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      letter-spacing: 0;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
      cursor: pointer;
      touch-action: manipulation;
    }

    #${DEBUG_COPY_BUTTON_ID}:active {
      transform: translateY(1px);
      background: rgba(28, 28, 36, 0.92);
    }
  `;
  document.head.append(style);
}

function installDebugCopyButton() {
  if (!document.body || document.getElementById(DEBUG_COPY_BUTTON_ID)) {
    return;
  }

  installDebugCopyStyles();

  const button = document.createElement("button");
  button.id = DEBUG_COPY_BUTTON_ID;
  button.type = "button";
  setButtonLabel(button, "Copy logs");

  button.addEventListener("click", async () => {
    try {
      writeDebugLog("info", "debug.copy.clicked");
      await copyTextToClipboard(createDebugSnapshot());
      setButtonLabel(button, "Copied");
      window.setTimeout(() => setButtonLabel(button, "Copy logs"), 1400);
    } catch (error) {
      writeDebugLog("error", "debug.copy.failed", error);
      setButtonLabel(button, "Copy failed");
      window.setTimeout(() => setButtonLabel(button, "Copy logs"), 1800);
    }
  });

  document.body.append(button);
}

window.__badgeDebugGetLog = createDebugSnapshot;

if (ENABLE_DEBUG_LOGS) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installDebugCopyButton, { once: true });
  } else {
    installDebugCopyButton();
  }
}

// Keep normal visits quiet; detailed traces are enabled by ?debug or a page-injected collector.
export function writeDebugLog(level: DebugLogLevel, ...args: unknown[]) {
  recordDebugLog(level, ...args);

  if (window.__badgeDebugLog) {
    window.__badgeDebugLog(level, ...args);
    return;
  }

  if (ENABLE_DEBUG_LOGS || level === "error") {
    console[level]?.(...args);
  }
}
