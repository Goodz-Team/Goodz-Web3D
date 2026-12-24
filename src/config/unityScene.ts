// Global runtime switches shared by all Unity-derived 3D goodz viewers.
export const DESKTOP_MAX_RENDER_DEVICE_PIXEL_RATIO = 2;
export const IOS_MAX_RENDER_DEVICE_PIXEL_RATIO = 3;
export const MAX_REQUESTED_RENDER_DEVICE_PIXEL_RATIO = 3;
export const MOBILE_BADGE_MAX_SCREEN_WIDTH = 0.92;
export const MOBILE_BADGE_MAX_SCREEN_HEIGHT = 0.82;
export const ENABLE_UNITY_POST_PROCESSING = true;
export const REFLECTION_PROBE_SKIP_REASON = null;
export const ENABLE_UNITY_REFLECTION_PROBE = !REFLECTION_PROBE_SKIP_REASON;

export function getIosRenderSkipReason() {
  const userAgent = navigator.userAgent;
  const isIos = /\b(iPhone|iPad|iPod)\b/i.test(userAgent);

  if (!isIos) {
    return null;
  }

  return "ios-webkit";
}

export const IOS_RENDER_SKIP_REASON = getIosRenderSkipReason();
export const USE_IOS_WEBKIT_SAFE_MODE = Boolean(IOS_RENDER_SKIP_REASON);
export const DISABLE_IOS_HDR_PREFILTER = USE_IOS_WEBKIT_SAFE_MODE;
const IOS_BROWSER_USER_AGENT = navigator.userAgent;
const IS_IOS_EMBEDDED_OR_ALT_BROWSER =
  /\b(Lark|Feishu|LKBrowserIdentifier|CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger|MQQBrowser)\b/i.test(
    IOS_BROWSER_USER_AGENT
  );
const IS_IOS_SAFARI = /\bVersion\/[\d.]+.*\bSafari\//i.test(IOS_BROWSER_USER_AGENT) && !IS_IOS_EMBEDDED_OR_ALT_BROWSER;
export const USE_IOS_SAFARI_NATIVE_CONTEXT = USE_IOS_WEBKIT_SAFE_MODE && IS_IOS_SAFARI;

export function getMaxRenderDevicePixelRatio() {
  return USE_IOS_WEBKIT_SAFE_MODE ? IOS_MAX_RENDER_DEVICE_PIXEL_RATIO : DESKTOP_MAX_RENDER_DEVICE_PIXEL_RATIO;
}

export function getUnityRenderDevicePixelRatio(requestedRenderDevicePixelRatio?: number) {
  if (requestedRenderDevicePixelRatio !== undefined) {
    return Math.min(
      Math.max(requestedRenderDevicePixelRatio, 1),
      MAX_REQUESTED_RENDER_DEVICE_PIXEL_RATIO
    );
  }

  const devicePixelRatio = Math.max(window.devicePixelRatio || 1, 1);
  return Math.min(devicePixelRatio, getMaxRenderDevicePixelRatio());
}

export function getUnityHardwareScalingLevel(requestedRenderDevicePixelRatio?: number) {
  return 1 / getUnityRenderDevicePixelRatio(requestedRenderDevicePixelRatio);
}

// URP-HighFidelity is the active render pipeline in ProjectSettings/GraphicsSettings.asset.
// Badge_ChouKa uses soft realtime shadows on both directional lights; the point light has shadows disabled.
export const UNITY_SHADOWS = {
  enabled: true,
  mainDirectional: {
    unityShadowType: 2,
    unityStrength: 1,
    unityBias: 0.05,
    unityNormalBias: 0.4,
    unitySoftShadowQuality: 1,
    mapSize: 4096,
    frustumEdgeFalloff: 0.035,
    shadowOrthoScale: 0.08,
    babylonBias: 0.00018,
    babylonNormalBias: 0.0035,
    receiverBias: 0.00035,
    softnessTexels: 1.35,
    minimumVisibility: 0.08,
    strength: 1
  },
  additionalDirectional: {
    unityShadowType: 2,
    unityStrength: 1,
    unityBias: 0.05,
    unityNormalBias: 0.4,
    unitySoftShadowQuality: 1,
    mapSize: 512,
    frustumEdgeFalloff: 0.045,
    shadowOrthoScale: 0.1,
    babylonBias: 0.00024,
    babylonNormalBias: 0.004,
    receiverBias: 0.00042,
    softnessTexels: 1.6,
    minimumVisibility: 0.12,
    strength: 0.82
  }
} as const;
