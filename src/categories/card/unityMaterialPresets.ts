// Material presets for LYP_FX/Card.shader.
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { CardSurfaceConfig } from "../../card";

export const CARD_FACE_2_JIE_DU_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -1,
  allLightPower: 1,
  defaultLightPower: 1.5,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 40,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.995,
    normalPower: 0.03,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.7,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.15, 0),
    rampAngleDegrees: 137,
    scale: 0.8,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.35,
    range: 0,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 1,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: false,
    power: 0,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 0,
      saturation: 1,
      contrast: 1,
      normalPower: 0,
      lightLerp: 0
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_3_MO_YAO_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -1,
  allLightPower: 1,
  defaultLightPower: 1.5,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 40,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.995,
    normalPower: 0.03,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.7,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.15, 0),
    rampAngleDegrees: 137,
    scale: 0.8,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.35,
    range: 0,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 1,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 20,
    color: new Color3(1, 0.828098, 0.523585),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 4.2,
      saturation: 0.85,
      contrast: 1.3,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_3_YUE_BO_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -1,
  allLightPower: 1,
  defaultLightPower: 1.5,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 40,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.995,
    normalPower: 0.03,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.7,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.15, 0),
    rampAngleDegrees: 137,
    scale: 0.8,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.35,
    range: 0,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 1,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 20,
    color: new Color3(1, 0.828098, 0.523585),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 4.2,
      saturation: 0.85,
      contrast: 1.3,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_4_YUE_BO_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -1.2,
  allLightPower: 1,
  defaultLightPower: 1.5,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 40,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.995,
    normalPower: 0.03,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0.1,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.7,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.15, 0),
    rampAngleDegrees: 137,
    scale: 0.8,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.2,
    range: 0,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: true,
    power: 1,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0.1,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 20,
    color: new Color3(1, 0.828098, 0.523585),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 4.2,
      saturation: 0.85,
      contrast: 1.3,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_5_YUE_BO_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -1,
  allLightPower: 1,
  defaultLightPower: 1.5,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 20,
    saturation: 1,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0,
    lightLerp: 0.85,
    lerp: 0.98,
    normalPower: 0.08,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0.03,
    distortCoating: true,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.4,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.15, 0),
    rampAngleDegrees: 137,
    scale: 0.8,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.35,
    range: 0,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: true,
    power: 1,
    distortTexST: { scale: new Vector2(1.5, 3), offset: new Vector2(0.3, 0) },
    distortScale: 20,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 20,
    color: new Color3(1, 0.828098, 0.523585),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 4.2,
      saturation: 0.85,
      contrast: 1.3,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_002_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: 0,
  allLightPower: 1,
  defaultLightPower: 0.5,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 0,
    saturation: 1,
    contrast: 1,
    cubeRotator: 0,
    mainLerp: 0,
    lightLerp: 0,
    lerp: 1,
    normalPower: 0,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0,
    rampPivot: new Vector2(0, 0),
    rampScale: 1,
    color: new Color3(1, 1, 1),
    color02: new Color3(1, 1, 1)
  },
  ramp: {
    pivot: new Vector2(0.15, 0),
    rampAngleDegrees: 137,
    scale: 0.8,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.35,
    range: 0,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: false,
    power: 0,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 0,
      saturation: 1,
      contrast: 1,
      normalPower: 0,
      lightLerp: 0
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: 0,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_THBH_31_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 3,
  defaultLightPower: 0.5,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 0,
    saturation: 1,
    contrast: 1,
    cubeRotator: 0,
    mainLerp: 0,
    lightLerp: 0.9,
    lerp: 1,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0,
    rampPivot: new Vector2(0, 0),
    rampScale: 1,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: false,
    power: 10,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 20,
      saturation: 0,
      contrast: 1.6,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.47,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0,
    power: 0.25
  }
};

export const CARD_FACE_THBH_48_SHADER: CardSurfaceConfig = {
  color: new Color3(1.259696, 1.259696, 1.259696),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 2,
  defaultLightPower: 0.55,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 70,
    saturation: 1.5,
    contrast: 1,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.9,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.15,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 20,
      saturation: 0,
      contrast: 1.6,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.47,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0,
    power: 0.25
  }
};

export const CARD_FACE_THBH_56_SHADER: CardSurfaceConfig = {
  color: new Color3(1.259696, 1.259696, 1.259696),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 2,
  defaultLightPower: 0.5,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 50,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.9,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.25,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 20,
      saturation: 0,
      contrast: 1.6,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: true,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.47,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0,
    power: 0.25
  }
};

export const CARD_FACE_THBH_57_SHADER: CardSurfaceConfig = {
  color: new Color3(1.259696, 1.259696, 1.259696),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 2,
  defaultLightPower: 0.5,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 80,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.9,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.1,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 20,
      saturation: 0,
      contrast: 1.6,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: true,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.153,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0.475,
    power: 0.12
  }
};

export const CARD_FACE_THBH_58_SHADER: CardSurfaceConfig = {
  color: new Color3(1, 1, 1),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 2,
  defaultLightPower: 0.5,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 12,
    saturation: 4,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.2,
    lightLerp: 0.85,
    lerp: 0.98,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: true,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.2,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 0,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.1,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(1.5, 3), offset: new Vector2(0.3, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 3,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 17,
      saturation: 0,
      contrast: 1.7,
      normalPower: 0.07,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: true,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.47,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0.5,
    power: 0.3
  }
};

export const CARD_FACE_THBH_59_SHADER: CardSurfaceConfig = {
  color: new Color3(1.259696, 1.259696, 1.259696),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 2,
  defaultLightPower: 0.5,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 60,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.98,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.2,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 20,
      saturation: 0,
      contrast: 1.6,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: true,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.425,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0.475,
    power: 0.2
  }
};

export const CARD_FACE_THBH_60_SHADER: CardSurfaceConfig = {
  color: new Color3(1.259696, 1.259696, 1.259696),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.5,
  allLightPower: 2,
  defaultLightPower: 0.5,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 70,
    saturation: 1.5,
    contrast: 2,
    cubeRotator: 0,
    mainLerp: 0.3,
    lightLerp: 0.9,
    lerp: 0.98,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(0.5625, 0.75), offset: new Vector2(0, 0) },
    distortScale: 0.05,
    distortCoating: false,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0.3, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.05,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(0.8, 0.584836, 0.109804)
  },
  ramp: {
    pivot: new Vector2(0.24, 0),
    rampAngleDegrees: 137,
    scale: 0.7,
    defaultDistortScaleGloss: 0.03
  },
  fresnel: {
    enabled: true,
    power: 0.3,
    range: 0.02,
    rangeSub: 0,
    soft: 1,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 2,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.15,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(11.25, 15), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: true,
    power: 10,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(2.8125, 3.75), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 20,
      saturation: 0,
      contrast: 1.6,
      normalPower: 0.08,
      lightLerp: 0.3
    }
  },
  refPattern: {
    enabled: true,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 1.33,
    cycle: 1.15,
    smooth: 0.6,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 3, 0),
    lightLerp: 0.475,
    power: 0.3
  }
};

export const CARD_BACK_002_SHADER: CardSurfaceConfig = {
  color: new Color3(2, 2, 2),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.2,
  allLightPower: 1,
  defaultLightPower: 0.045,
  lightMainLerp: 0,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 0.2,
    saturation: 2,
    contrast: 1.5,
    cubeRotator: 0,
    mainLerp: 0,
    lightLerp: 0.85,
    lerp: 0,
    normalPower: 0.02,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    distortCoating: false,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0,
    rampPivot: new Vector2(0, 0),
    rampScale: 1,
    color: new Color3(1, 0.948515, 0.872641),
    color02: new Color3(1, 1, 1)
  },
  ramp: {
    pivot: new Vector2(-0.3, 0),
    rampAngleDegrees: 47,
    scale: 0.8,
    defaultDistortScaleGloss: 0.3
  },
  fresnel: {
    enabled: true,
    power: 1.5,
    range: 0,
    rangeSub: 0,
    soft: 0.3,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 0.1,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.1,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: false,
    power: 0,
    color: new Color3(1, 0.752567, 0.419811),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 0,
      saturation: 1,
      contrast: 1,
      normalPower: 0,
      lightLerp: 0
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_BACK_003_SHADER: CardSurfaceConfig = {
  color: new Color3(2, 2, 2),
  mainTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
  normalPower: -0.15,
  allLightPower: 2,
  defaultLightPower: 0.045,
  lightMainLerp: 0.5,
  lightColor: new Color3(1, 1, 1),
  laser: {
    power: 4,
    saturation: 1.5,
    contrast: 1,
    cubeRotator: 0,
    mainLerp: 0.15,
    lightLerp: 0.85,
    lerp: 0.9,
    normalPower: 0.015,
    normalMapST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    distortCoating: false,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02RampST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    tex02Lerp: 0.3,
    rampPivot: new Vector2(0, 0),
    rampScale: 0.95,
    color: new Color3(1, 1, 1),
    color02: new Color3(1, 1, 1)
  },
  ramp: {
    pivot: new Vector2(-0.3, 0),
    rampAngleDegrees: 47,
    scale: 0.8,
    defaultDistortScaleGloss: 0.3
  },
  fresnel: {
    enabled: true,
    power: 1.5,
    range: 0,
    rangeSub: 0,
    soft: 0.3,
    softSub: 5
  },
  glossOil: {
    enabled: true,
    power: 0.1,
    distortTexST: { scale: new Vector2(5.625, 7.5), offset: new Vector2(0, 0) },
    distortScale: 0.1,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  coating: {
    enabled: false,
    power: 0,
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) }
  },
  hotStamping: {
    enabled: false,
    power: 0,
    color: new Color3(1, 1, 1),
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    distortScale: 0,
    cube: {
      color: new Color3(1, 1, 1),
      power: 0,
      saturation: 1,
      contrast: 1,
      normalPower: 0,
      lightLerp: 0
    }
  },
  refPattern: {
    enabled: false,
    normalST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    normalPower: 40,
    maskTexST: { scale: new Vector2(1, 1), offset: new Vector2(0, 0) },
    rotator: 0.7,
    cycle: 1,
    smooth: 0,
    laserPower: -1,
    rotationAxis: new Vector3(0, 0, 1),
    point: new Vector3(0, 0, 0),
    lightLerp: 0,
    power: 0
  }
};

export const CARD_FACE_PRESETS: Record<string, CardSurfaceConfig> = {
  face_2_jie_du: CARD_FACE_2_JIE_DU_SHADER,
  face_3_mo_yao: CARD_FACE_3_MO_YAO_SHADER,
  face_3_yue_bo: CARD_FACE_3_YUE_BO_SHADER,
  face_4_yue_bo: CARD_FACE_4_YUE_BO_SHADER,
  face_5_yue_bo: CARD_FACE_5_YUE_BO_SHADER,
  face_002: CARD_FACE_002_SHADER,
  face_thbh_31: CARD_FACE_THBH_31_SHADER,
  face_thbh_48: CARD_FACE_THBH_48_SHADER,
  face_thbh_56: CARD_FACE_THBH_56_SHADER,
  face_thbh_57: CARD_FACE_THBH_57_SHADER,
  face_thbh_58: CARD_FACE_THBH_58_SHADER,
  face_thbh_59: CARD_FACE_THBH_59_SHADER,
  face_thbh_60: CARD_FACE_THBH_60_SHADER,
};

export const CARD_BACK_PRESETS: Record<string, CardSurfaceConfig> = {
  back_002: CARD_BACK_002_SHADER,
  back_003: CARD_BACK_003_SHADER,
};
