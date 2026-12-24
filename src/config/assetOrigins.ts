// Optional per-directory CDN origins for shared runtime assets.
// Leave empty to serve all assets from the viewer deployment root, or map
// directory prefixes (e.g. "assets/shared/textures/bases") to HTTPS origins.
export const ASSET_DIRECTORY_ORIGINS: Readonly<Record<string, string>> = {};

export function findAssetOrigin(path: string, origins: Readonly<Record<string, string>>) {
  let directory = path.replace(/^\/+/, "").split(/[?#]/, 1)[0];
  if (!directory.startsWith("assets/")) return undefined;
  for (let slash = directory.lastIndexOf("/"); slash !== -1; slash = directory.lastIndexOf("/")) {
    directory = directory.slice(0, slash);
    const configured = origins[directory];
    if (typeof configured !== "string") continue;
    const origin = configured.replace(/\/+$/, "");
    if (origin && !origin.endsWith(".example.invalid")) return origin;
  }
  return undefined;
}
