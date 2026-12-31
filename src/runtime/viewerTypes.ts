import type {
  SetTurntableRotationOptions,
  TurntableRotation
} from "./interaction/turntableGesture";

export type { SetTurntableRotationOptions, TurntableRotation };

/** 正方形缩略图中的推荐取景区域，宽度和中心坐标均为 0 到 1 的比例。 */
export type ThumbnailRegion = {
  width: number;
  center: { x: number; y: number };
};

export type DisplayRegion = {
  /** Square width in CSS pixels. */
  width: number;
  /** Center point relative to the container's top-left corner, in CSS pixels. */
  center: {
    x: number;
    y: number;
  };
};

export type ViewerLayerDebug = {
  readonly options: readonly { id: string; label: string; imageUrl?: string; showEffectToggles?: boolean }[];
  readonly selected: string;
  select(id: string): void;
  readonly effectToggles?: readonly {
    readonly label: string;
    readonly enabled: boolean;
    setEnabled(enabled: boolean): void;
  }[];
};

export type ViewerBacklightControl = {
  readonly enabled: boolean;
  readonly intensity: number;
  setEnabled(enabled: boolean): void;
  setIntensity(intensity: number): void;
};

export type ViewerRuntime = {
  resize(): void;
  dispose(): void;
  layerDebug?: ViewerLayerDebug;
  observeFps?(update: (fps: number) => void): void;
  backlightControl?: ViewerBacklightControl;
  setSparkleEnabled?(enabled: boolean): void;
  setActive?(active: boolean): void;
  /**
   * Update the target square region used for 3D content framing.
   * Pass undefined to frame against the full container again.
   */
  setDisplayRegion(displayRegion?: DisplayRegion): void;
  /**
   * 设置谷子朝向。yaw：水平朝向（度，0=正面，180=背面，动画走最短路径）；
   * pitch：俯仰角（度，可选，省略时保持当前值）。animate 默认 true 平滑过渡。
   */
  setRotation(yawDegrees: number, pitchDegrees?: number, options?: SetTurntableRotationOptions): void;
  /** 读取当前朝向（度），可用于轮播切换谷子后恢复原角度。 */
  getRotation(): TurntableRotation;
  /**
   * 导出当前画面展示区域的 alpha map：PNG dataURL（data:image/png;base64,...），
   * 物品区域非透明、其余全透明。物理像素分辨率（DPR>1 时为 CSS 尺寸 × DPR，
   * 清晰度与 3D 画面一致）。设置了展示取景区域时裁剪到该正方形区域
   * （坐标为 CSS 像素），与 getDisplayRegionScreenshot 的输出尺寸和区域一致；
   * 未设置时为完整 canvas 画面。捕获失败（无内容、canvas 尺寸为 0 等）时返回 null。
   */
  getDisplayRegionAlphaMap?(): Promise<string | null>;
  /**
   * 导出当前画面截图（供 UI 显示用）：PNG dataURL（data:image/png;base64,...），
   * 内容为真实渲染画面（含完整后处理），物理像素分辨率（DPR>1 时为 CSS 尺寸 × DPR，
   * 清晰度与 3D 画面一致）。设置了展示取景区域时裁剪到该正方形区域（坐标为 CSS 像素），
   * 未设置时为完整 canvas 画面。手机窄屏模式（视口短边 ≤768px 或触屏设备）下
   * 背景像素透明（不含背景，只截取谷子）。捕获失败（无相机、canvas 尺寸为 0 等）时返回 null。
   */
  getDisplayRegionScreenshot?(): Promise<string | null>;
};
