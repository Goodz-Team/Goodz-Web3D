export const DEBUG_BUILD_ID = "ios-success-dist-restore-20260513-1316";

export const DEBUG_QUERY_PARAMS = {
  debug: "debug",
  unityPostDebug: "unityPostDebug",
  unityPost: "unityPost",
  unityBloom: "unityBloom",
  unityLiftGammaGain: "unityLiftGammaGain",
  cardDebug: "cardDebug"
} as const;

export type UnityPostDebugOptions = {
  postEnabled: boolean;
  bloomEnabled: boolean;
  liftGammaGainEnabled: boolean;
};

function readSearchParams() {
  if (typeof window === "undefined") {
    return new URLSearchParams();
  }

  return new URLSearchParams(window.location.search);
}

function isDisabledParam(searchParams: URLSearchParams, name: string) {
  const value = searchParams.get(name);
  return value === "0" || value === "false" || value === "off";
}

export function areDebugLogsEnabled() {
  return readSearchParams().has(DEBUG_QUERY_PARAMS.debug);
}

export function getCardDebugMode(): number {
  const value = readSearchParams().get(DEBUG_QUERY_PARAMS.cardDebug);
  const mode = parseInt(value ?? "0", 10);
  // 1-36: legacy/general stages; 60-64: RefPattern-specific diagnostics.
  return Number.isFinite(mode) && mode >= 0 && (mode <= 36 || (mode >= 60 && mode <= 64)) ? mode : 0;
}

export type UnityPostOverrideOptions = {
  bloomIntensity?: number;
  bloomThreshold?: number;
  bloomScatter?: number;
  gamma?: number;
  lift?: number;
  gain?: number;
};

function parseFloatParam(searchParams: URLSearchParams, name: string): number | undefined {
  const value = searchParams.get(name);
  if (value === null) return undefined;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function getUnityPostOverrides(): UnityPostOverrideOptions {
  const searchParams = readSearchParams();
  return {
    bloomIntensity: parseFloatParam(searchParams, "bloomIntensity"),
    bloomThreshold: parseFloatParam(searchParams, "bloomThreshold"),
    bloomScatter: parseFloatParam(searchParams, "bloomScatter"),
    gamma: parseFloatParam(searchParams, "gamma"),
    lift: parseFloatParam(searchParams, "lift"),
    gain: parseFloatParam(searchParams, "gain")
  };
}

export function getUnityPostDebugOptions(): UnityPostDebugOptions {
  const searchParams = readSearchParams();

  if (searchParams.get(DEBUG_QUERY_PARAMS.unityPostDebug) !== "1") {
    return {
      postEnabled: true,
      bloomEnabled: true,
      liftGammaGainEnabled: true
    };
  }

  return {
    postEnabled: !isDisabledParam(searchParams, DEBUG_QUERY_PARAMS.unityPost),
    bloomEnabled: !isDisabledParam(searchParams, DEBUG_QUERY_PARAMS.unityBloom),
    liftGammaGainEnabled: !isDisabledParam(searchParams, DEBUG_QUERY_PARAMS.unityLiftGammaGain)
  };
}
