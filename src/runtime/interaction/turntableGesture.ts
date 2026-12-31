import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";

const DEFAULT_TURNTABLE_DRAG = {
  radiansPerPixel: 0.0085,
  minPitch: -0.58,
  maxPitch: 0.58
} as const;

const TURNTABLE_SNAP = {
  returnSpeed: 14,
  epsilon: 0.0005
} as const;

const TOUCH_DRAG_THRESHOLD_PX = 6;
const FULL_TURN_RADIANS = Math.PI * 2;

/** 谷子当前朝向（度）。yaw：水平朝向，0=正面，180=背面；pitch：俯仰角。 */
export type TurntableRotation = {
  yaw: number;
  pitch: number;
};

export type SetTurntableRotationOptions = {
  /** 是否平滑过渡到目标角度，默认 true。false 时立即生效。 */
  animate?: boolean;
};

export type TurntableGestureController = {
  applyRotation: () => void;
  /**
   * 设置谷子朝向。yaw 与 ?cardRotationY 同约定（0=正面，180=背面），
   * 动画走最短路径；用户拖动会打断进行中的动画。
   */
  setRotation: (yawDegrees: number, pitchDegrees?: number, options?: SetTurntableRotationOptions) => void;
  getRotation: () => TurntableRotation;
  dispose: () => void;
};

export type TurntableGestureOptions = {
  canvas: HTMLCanvasElement;
  objectRoot: TransformNode;
  pitchRoot?: TransformNode;
  yawRoot?: TransformNode;
  localEulerDegrees: Vector3;
  initialYawDegrees: number;
  pitchEnabled?: boolean;
  radiansPerPixel?: number;
  minPitch?: number;
  maxPitch?: number;
  /** Negate applied yaw to match Unity's Y-rotation direction convention. */
  invertYaw?: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function wrapSignedRadians(value: number) {
  return ((((value + Math.PI) % FULL_TURN_RADIANS) + FULL_TURN_RADIANS) % FULL_TURN_RADIANS) - Math.PI;
}

function getShortestAngleDelta(fromRadians: number, toRadians: number) {
  return wrapSignedRadians(toRadians - fromRadians);
}

function getNearestFacingYaw(yawRadians: number) {
  // Let the object settle on the nearest inspectable face instead of always snapping to front.
  const deltaToFront = getShortestAngleDelta(yawRadians, 0);
  const deltaToBack = getShortestAngleDelta(yawRadians, Math.PI);
  return Math.abs(deltaToBack) < Math.abs(deltaToFront) ? Math.PI : 0;
}

function readRotationOverrideDegrees(urlParams: URLSearchParams, names: readonly string[], fallback: number) {
  for (const name of names) {
    const value = urlParams.get(name);
    if (value === null) {
      continue;
    }

    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

function readInitialObjectEuler(localEulerDegrees: Vector3) {
  const urlParams = new URLSearchParams(window.location.search);
  return new Vector3(
    readRotationOverrideDegrees(urlParams, ["rotationX", "rx"], localEulerDegrees.x),
    readRotationOverrideDegrees(urlParams, ["rotationY", "ry"], localEulerDegrees.y),
    readRotationOverrideDegrees(urlParams, ["rotationZ", "rz"], localEulerDegrees.z)
  );
}

export function createTurntableGestureController(options: TurntableGestureOptions): TurntableGestureController {
  const radiansPerPixel = options.radiansPerPixel ?? DEFAULT_TURNTABLE_DRAG.radiansPerPixel;
  const minPitch = options.minPitch ?? DEFAULT_TURNTABLE_DRAG.minPitch;
  const maxPitch = options.maxPitch ?? DEFAULT_TURNTABLE_DRAG.maxPitch;
  const pitchEnabled = options.pitchEnabled ?? true;
  const pitchRoot = options.pitchRoot ?? options.objectRoot;
  const yawRoot = options.yawRoot ?? options.objectRoot;
  const objectLocalEulerDegrees = readInitialObjectEuler(options.localEulerDegrees);
  const initialYawRadians = (options.initialYawDegrees * Math.PI) / 180;

  let objectYaw = (objectLocalEulerDegrees.y * Math.PI) / 180;
  let objectPitch = pitchEnabled ? (-objectLocalEulerDegrees.x * Math.PI) / 180 : 0;
  let activeObjectPointerId: number | null = null;
  let pendingTouch = false;
  let horizontalTouchDrag = false;
  let snapTargetYaw: number | null = null;
  let snapTargetTotalYaw: number | null = null;
  let lastSnapTimestamp = 0;
  let rotationTween: { targetYaw: number; targetPitch: number; lastTimestamp: number } | null = null;
  const lastObjectPointer = new Vector2(0, 0);

  function cancelSnap() {
    snapTargetYaw = null;
    snapTargetTotalYaw = null;
    lastSnapTimestamp = 0;
  }

  function startSnap() {
    rotationTween = null;
    const currentTotalYaw = initialYawRadians + objectYaw;
    const targetTotalYaw = getNearestFacingYaw(currentTotalYaw);
    snapTargetYaw = objectYaw + getShortestAngleDelta(currentTotalYaw, targetTotalYaw);
    snapTargetTotalYaw = targetTotalYaw;
    lastSnapTimestamp = performance.now();
  }

  function updateSnap() {
    if (snapTargetYaw === null || snapTargetTotalYaw === null) {
      return;
    }

    const now = performance.now();
    const deltaSeconds = Math.min(Math.max((now - lastSnapTimestamp) * 0.001, 0), 0.05);
    const blend = 1 - Math.exp(-TURNTABLE_SNAP.returnSpeed * deltaSeconds);
    lastSnapTimestamp = now;

    objectYaw += (snapTargetYaw - objectYaw) * blend;
    if (pitchEnabled) {
      objectPitch += (0 - objectPitch) * blend;
    }

    if (
      Math.abs(snapTargetYaw - objectYaw) <= TURNTABLE_SNAP.epsilon &&
      (!pitchEnabled || Math.abs(objectPitch) <= TURNTABLE_SNAP.epsilon)
    ) {
      objectYaw = snapTargetTotalYaw - initialYawRadians;
      objectPitch = 0;
      cancelSnap();
    }
  }

  function updateRotationTween() {
    if (rotationTween === null) {
      return;
    }

    const now = performance.now();
    const deltaSeconds = Math.min(Math.max((now - rotationTween.lastTimestamp) * 0.001, 0), 0.05);
    const blend = 1 - Math.exp(-TURNTABLE_SNAP.returnSpeed * deltaSeconds);
    rotationTween.lastTimestamp = now;

    objectYaw += (rotationTween.targetYaw - objectYaw) * blend;
    objectPitch += (rotationTween.targetPitch - objectPitch) * blend;

    if (
      Math.abs(rotationTween.targetYaw - objectYaw) <= TURNTABLE_SNAP.epsilon &&
      Math.abs(rotationTween.targetPitch - objectPitch) <= TURNTABLE_SNAP.epsilon
    ) {
      objectYaw = rotationTween.targetYaw;
      objectPitch = rotationTween.targetPitch;
      rotationTween = null;
    }
  }

  function setRotation(yawDegrees: number, pitchDegrees?: number, options?: SetTurntableRotationOptions) {
    if (!Number.isFinite(yawDegrees)) {
      return;
    }
    if (pitchDegrees !== undefined && !Number.isFinite(pitchDegrees)) {
      return;
    }

    cancelSnap();
    const targetTotalYaw = (yawDegrees * Math.PI) / 180;
    const currentTotalYaw = initialYawRadians + objectYaw;
    const targetYaw = objectYaw + getShortestAngleDelta(currentTotalYaw, targetTotalYaw);
    const targetPitch =
      pitchDegrees === undefined || !pitchEnabled
        ? objectPitch
        : clamp((pitchDegrees * Math.PI) / 180, minPitch, maxPitch);

    if (options?.animate === false) {
      objectYaw = targetYaw;
      objectPitch = targetPitch;
      rotationTween = null;
      return;
    }

    rotationTween = { targetYaw, targetPitch, lastTimestamp: performance.now() };
  }

  function getRotation(): TurntableRotation {
    return {
      yaw: ((initialYawRadians + objectYaw) * 180) / Math.PI,
      pitch: (objectPitch * 180) / Math.PI
    };
  }

  function applyRotation() {
    updateSnap();
    updateRotationTween();
    const rawYaw = initialYawRadians + objectYaw;
    const yaw = options.invertYaw ? -rawYaw : rawYaw;
    const pitch = objectPitch;
    const localRoll = (-objectLocalEulerDegrees.z * Math.PI) / 180;

    options.objectRoot.rotation.x = pitchRoot === options.objectRoot ? pitch : 0;
    options.objectRoot.rotation.y = yawRoot === options.objectRoot ? yaw : 0;
    options.objectRoot.rotation.z = localRoll;

    if (yawRoot !== options.objectRoot) {
      yawRoot.rotation.x = pitchRoot === yawRoot ? pitch : 0;
      yawRoot.rotation.y = yaw;
      yawRoot.rotation.z = 0;
    }

    if (pitchRoot !== options.objectRoot && pitchRoot !== yawRoot) {
      pitchRoot.rotation.x = pitch;
      pitchRoot.rotation.y = 0;
      pitchRoot.rotation.z = 0;
    }
  }

  function getObjectFacingPitchDragSign() {
    const yaw = initialYawRadians + objectYaw;
    // When the back side faces the camera, vertical drag feels inverted unless pitch sign is flipped.
    return Math.cos(yaw) < 0 ? -1 : 1;
  }

  function onPointerDown(event: PointerEvent) {
    if (!event.isPrimary || activeObjectPointerId !== null) {
      return;
    }

    activeObjectPointerId = event.pointerId;
    lastObjectPointer.x = event.clientX;
    lastObjectPointer.y = event.clientY;
    pendingTouch = event.pointerType === "touch" && getComputedStyle(options.canvas).touchAction === "pan-y";
    if (!pendingTouch) {
      startObjectDrag(event);
    }
  }

  function startObjectDrag(event: PointerEvent) {
    cancelSnap();
    rotationTween = null;
    options.canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onPointerMove(event: PointerEvent) {
    if (event.pointerId !== activeObjectPointerId) {
      return;
    }

    const dx = event.clientX - lastObjectPointer.x;
    const dy = event.clientY - lastObjectPointer.y;
    if (pendingTouch) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < TOUCH_DRAG_THRESHOLD_PX) {
        return;
      }

      pendingTouch = false;
      if (Math.abs(dy) >= Math.abs(dx)) {
        activeObjectPointerId = null;
        return;
      }

      horizontalTouchDrag = true;
      // Once a horizontal drag starts, keep both yaw and pitch until release.
      startObjectDrag(event);
    }

    lastObjectPointer.x = event.clientX;
    lastObjectPointer.y = event.clientY;

    const pitchDragSign = getObjectFacingPitchDragSign();
    objectYaw -= dx * radiansPerPixel;
    if (pitchEnabled) {
      objectPitch = clamp(objectPitch - dy * radiansPerPixel * pitchDragSign, minPitch, maxPitch);
    }
    applyRotation();
    event.preventDefault();
  }

  function onTouchMove(event: TouchEvent) {
    if (horizontalTouchDrag && event.cancelable) {
      event.preventDefault();
    }
  }

  function endObjectDrag(event: PointerEvent) {
    if (event.pointerId !== activeObjectPointerId) {
      return;
    }

    activeObjectPointerId = null;
    horizontalTouchDrag = false;
    if (pendingTouch) {
      pendingTouch = false;
      return;
    }
    if (options.canvas.hasPointerCapture(event.pointerId)) {
      options.canvas.releasePointerCapture(event.pointerId);
    }
    startSnap();
    event.preventDefault();
  }

  if (options.canvas.classList.contains("goodz-viewer-canvas")) {
    options.canvas.addEventListener("touchmove", onTouchMove, { passive: false });
  }
  options.canvas.addEventListener("pointerdown", onPointerDown);
  options.canvas.addEventListener("pointermove", onPointerMove);
  options.canvas.addEventListener("pointerup", endObjectDrag);
  options.canvas.addEventListener("pointercancel", endObjectDrag);
  applyRotation();

  return {
    applyRotation,
    setRotation,
    getRotation,
    dispose() {
      options.canvas.removeEventListener("touchmove", onTouchMove);
      options.canvas.removeEventListener("pointerdown", onPointerDown);
      options.canvas.removeEventListener("pointermove", onPointerMove);
      options.canvas.removeEventListener("pointerup", endObjectDrag);
      options.canvas.removeEventListener("pointercancel", endObjectDrag);
    }
  };
}
