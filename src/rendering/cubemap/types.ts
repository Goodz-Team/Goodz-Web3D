export type ImageCubemapMapping = "singleFace" | "equirectangular" | "crossHorizontal";

export type ImageCubemapOptions = {
  sourceMapping: ImageCubemapMapping;
  faceSize: number;
  generateMipMaps?: boolean;
  decodeSrgbToLinearBytes?: boolean;
  linearFloatUpload?: boolean;
  cubeFaceInvertY?: boolean;
  /** DirectX cross 的 X/Z 面在拆面时翻转 V；不由宽高比推断。 */
  flipV?: boolean;
  maxEdge?: number;
};
