import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { unityRenderQueueToAlphaIndex } from "../layers/layers";

type UnityAcrylicRenderStateConfig = {
  renderQueue: number;
  cullMode: number;
  zWrite: number;
  zTest?: number;
  stencilReference?: number;
  stencilCompareFunction?: number;
  stencilPassOperation?: number;
};

type UnityAcrylicRenderStateOptions = {
  needDepthPrePass?: boolean;
};

type UnityQueuedShaderMaterial = ShaderMaterial & {
  alphaIndex: number;
};

export function offsetUnityAcrylicAlphaIndex(material: ShaderMaterial, offset: number) {
  const queuedMaterial = material as UnityQueuedShaderMaterial;
  queuedMaterial.alphaIndex += offset;
}

function unityCompareFunctionToBabylon(compareFunction = 4) {
  switch (compareFunction) {
    case 1:
      return Constants.NEVER;
    case 2:
      return Constants.LESS;
    case 3:
      return Constants.EQUAL;
    case 4:
      return Constants.LEQUAL;
    case 5:
      return Constants.GREATER;
    case 6:
      return Constants.NOTEQUAL;
    case 7:
      return Constants.GEQUAL;
    case 8:
      return Constants.ALWAYS;
    default:
      return 0;
  }
}

function unityStencilOperationToBabylon(stencilOperation = 0) {
  switch (stencilOperation) {
    case 1:
      return Constants.ZERO;
    case 2:
      return Constants.REPLACE;
    case 3:
      return Constants.INCR;
    case 4:
      return Constants.DECR;
    case 5:
      return Constants.INVERT;
    case 6:
      return Constants.INCR_WRAP;
    case 7:
      return Constants.DECR_WRAP;
    default:
      return Constants.KEEP;
  }
}

export function applyUnityAcrylicRenderState(
  material: ShaderMaterial,
  config: UnityAcrylicRenderStateConfig,
  options: UnityAcrylicRenderStateOptions = {}
) {
  material.alphaMode = Constants.ALPHA_COMBINE;
  (material as UnityQueuedShaderMaterial).alphaIndex = unityRenderQueueToAlphaIndex(config.renderQueue);
  material.backFaceCulling = config.cullMode !== 0;
  material.cullBackFaces = config.cullMode !== 1;
  material.disableDepthWrite = config.zWrite < 0.5;
  material.forceDepthWrite = config.zWrite >= 0.5;
  material.depthFunction = unityCompareFunctionToBabylon(config.zTest);

  const stencilCompareFunction = config.stencilCompareFunction ?? 0;
  const stencilPassOperation = config.stencilPassOperation ?? 0;
  const stencilReference = config.stencilReference ?? 0;
  material.stencil.enabled = stencilCompareFunction > 0 || stencilPassOperation > 0 || stencilReference > 0;
  material.stencil.func = unityCompareFunctionToBabylon(stencilCompareFunction);
  material.stencil.funcRef = stencilReference;
  material.stencil.opStencilFail = Constants.KEEP;
  material.stencil.opDepthFail = Constants.KEEP;
  material.stencil.opStencilDepthPass = unityStencilOperationToBabylon(stencilPassOperation);

  if (options.needDepthPrePass !== undefined) {
    material.needDepthPrePass = options.needDepthPrePass;
  }
}
