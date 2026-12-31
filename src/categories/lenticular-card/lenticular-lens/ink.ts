import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { createLensPlate, lensPlateLayout } from "../printPlate";
import type { LoadedPrintFrames } from "../textures";

/** 相纸和两面柱镜共用一张印版。制版后不再向 GPU 上传原画。 */
export async function createLensInk(
  scene: Scene, images: LoadedPrintFrames, eyeToPaperMm: number, signal?: AbortSignal
) {
  const layout = lensPlateLayout(scene.getEngine().getCaps().maxTextureSize, eyeToPaperMm, images.frames.length);
  const { pitch, periods, columnsPerPeriod, height, frameCount, centers } = layout;
  const canvas = await createLensPlate(images.frames, layout, images.artworkCenterY, signal);
  signal?.throwIfAborted();
  // 不生成 mip，防止远处的柱镜采到混合油墨，也避免 WebGL 1 把印版缩放到 2 的幂。
  const plate = new DynamicTexture("ink-75", canvas, scene, false, Texture.BILINEAR_SAMPLINGMODE);
  // 最外侧柱镜的折射落点可能越过裁线，此时延用同侧的出血色。
  plate.wrapU = plate.wrapV = Texture.CLAMP_ADDRESSMODE;
  // 柱镜交界处的 UV 会跨过整组油墨，驱动的各向异性采样会误把这次跳跃当成像素宽度。
  plate.anisotropicFilteringLevel = 1;
  plate.gammaSpace = false;
  // Babylon 在恢复 WebGL 上下文时调用无参 update()。首次上传沿用相同方向，由 readInk 转换坐标。
  plate.update();
  return {
    plate, frameCount,
    centers: new Vector4(centers[0], centers[1], centers[2] ?? 0, centers[3] ?? 0),
    layout: new Vector4(pitch, periods, columnsPerPeriod, height*pitch/columnsPerPeriod)
  };
}

export type LensInk = Awaited<ReturnType<typeof createLensInk>>;

export function bindInk(shader: ShaderMaterial, ink: LensInk) {
  shader.setTexture("plate", ink.plate);
  shader.setVector4("inkLayout", ink.layout);
  shader.setVector4("inkCenters", ink.centers);
}

const plateSampling = `
uniform sampler2D plate;
uniform vec4 inkLayout; // 印版节距 mm、完整周期数、每周期列数、含裁边高度 mm
uniform vec4 inkCenters; // A/B/C/D 的墨条中心，单位为周期
const float bandWidth = 1.0 / float(INK_COUNT);

// 正视焦点在物理周期的 0.5 处。四列四变时 A 落在 0.625，查表要补半列。
float plateX(float x) {
  return x + (inkCenters.x - 0.5);
}

// x 以卡心为起点，以一个完整周期为单位。保留两边裁切余量。
vec3 readInk(float x, float v) {
  vec4 c = texture2D(plate, vec2(0.5+x/inkLayout.y, 1.0-v));
  return mix(vec3(0.86,0.85,0.82), sheetLinear(c.rgb), c.a);
}
// 将每条墨带平移到周期中央。原函数含完整周期，支持反向、跨零和跨周期的弦。
vec4 inkArea(float u, bool soften) {
  vec4 t = vec4(plateX(u) + 0.5) - inkCenters;
  vec4 d = fract(t) - 0.5;
  vec4 area = bandWidth*floor(t) + clamp(d+0.5*bandWidth,0.0,bandWidth);
  if (soften) {
    // 在线性过渡区内积分，延续双变的 1/32 周期过渡宽度。
    vec4 edge = max(vec4(0.0),1.0/64.0-abs(abs(d)-0.5*bandWidth));
    area -= sign(d)*16.0*edge*edge;
  }
  return area;
}

vec4 coverage(float a, float b) {
  vec4 share;
  if (abs(b-a)<0.0001) {
    vec4 d = fract(vec4(plateX(0.5*(a+b))+0.5)-inkCenters)-0.5;
    share = 0.5+32.0*(0.5*bandWidth-abs(d));
  } else {
    share = (inkArea(b,true)-inkArea(a,true))/(b-a);
  }
  share = clamp(share,0.0,1.0);
#if INK_COUNT == 2
  return vec4(share.x,1.0-share.x,0.0,0.0);
#elif INK_COUNT == 3
  share.w = 0.0;
#endif
  return share / max(dot(share,vec4(1.0)),0.000001);
}

// 只在同色条之间重建细节，避免整张缩小时用单个样本代替一个完整周期。
vec3 sampleBand(float u, float v, float offset) {
  // 首尾必须夹到本帧的中心。跨周期分成两半的墨条在两端都有出血色。
  float limit = 0.5*inkLayout.y;
  u = clamp(plateX(u),-limit+offset,limit-fract(1.0-offset));
  float x = floor(u-offset)+offset;
  float halfBand = 0.5*(bandWidth-1.0/inkLayout.z);
  float t = u-x;
  vec3 a = readInk(x+min(t,halfBand),v);
  vec3 b = readInk(x+max(t,1.0-halfBand),v);
  return mix(a,b,clamp((t-halfBand)/(1.0-2.0*halfBand),0.0,1.0));
}

vec3 paperColor(float u, float v, vec4 weights) {
  vec3 color = sampleBand(u,v,inkCenters.x)*weights.x + sampleBand(u,v,inkCenters.y)*weights.y;
#if INK_COUNT >= 3
  color += sampleBand(u,v,inkCenters.z)*weights.z;
#endif
#if INK_COUNT == 4
  color += sampleBand(u,v,inkCenters.w)*weights.w;
#endif
  return color;
}

vec3 edgeInk(float positionX) {
  return paperColor(positionX/inkLayout.x,0.5-localPosition.y/inkLayout.w,vec4(bandWidth));
}
`;

export const inkSampling = plateSampling + `
vec3 cutInk() {
  return edgeInk(localPosition.x);
}

// 先求光线在纸面的横向偏移（印版周期）、纵坐标和透射率。此处不读取纹理。
vec3 inkRay(float q, vec3 V) {
  vec2 arc = arcAt(q,V.xz);
  vec3 n = vec3(arc.x,0.0,arc.y);
  vec3 inside = refract(-V,n,1.0/ior);
  float dz = dimensions.w-lens.y*(1.0-arc.y);
  float path = dz/max(0.001,-inside.z);
  float y = localPosition.y+(dz-0.5*dimensions.w-localPosition.z)*V.y/V.z;
  float dx = (arc.x*lens.y+inside.x*path)/inkLayout.x;
  float v = 0.5-(y+inside.y*path)/inkLayout.w;
  return vec3(dx,v,(1.0-interfaceR(dot(n,V)))*exp(-finish.w*path));
}

// 各分量分别对应 A/B/C/D，累计透射能量和加权落点。
struct InkHits {
  vec4 x;
  vec4 y;
  vec4 energy;
};

// 在同一根柱镜内用弦近似折射轨迹，窄墨条只贡献实际覆盖的比例。
void addInk(vec3 a, vec3 b, float column, float weight, inout InkHits hits) {
  float ratio = lens.x/inkLayout.x;
  // 柱心位于半整数。去掉整数周期，仅保留制版视距引起的相位差。
  float origin = 0.5+column*(ratio-1.0);
  vec3 mid = 0.5*(a+b);
  vec4 energy = coverage(origin+a.x,origin+b.x)*(weight*mid.z);
  hits.x += energy*(column*ratio+mid.x);
  hits.y += energy*mid.y;
  hits.energy += energy;
}

// 近景在像素中心两侧各取一个像素宽度，按平滑核的积分分配能量。
// 在槽口处分段，避免把相邻两根柱镜的落点连成穿过整张墨条的长弦。
void localInk(float start, float end, float column, vec2 window, float detail,
              vec3 V, inout InkHits hits) {
  float w0 = smoothstep(window.x,window.y,start);
  vec3 a = inkRay(start,V);
  for (int i=1;i<=4;i++) {
    float q1 = mix(start,end,float(i)*0.25);
    float w1 = smoothstep(window.x,window.y,q1);
    vec3 b = inkRay(q1,V);
    addInk(a,b,column,(w1-w0)*detail,hits);
    w0 = w1;
    a = b;
  }
}

vec3 frameColor(vec3 hit, float offset, float rowSpan) {
  if (hit.z<0.000001) return vec3(0.0);
  vec2 uv = hit.xy/hit.z;
  float u = uv.x;
  // 竖向没有交错，按像素覆盖范围分层采样。横向只用同帧墨条重建。
  if (rowSpan==0.0) return hit.z*sampleBand(u,uv.y,offset);
  float dy = rowSpan/inkLayout.w;
  return 0.5*hit.z*(sampleBand(u,uv.y-0.25*dy,offset)+sampleBand(u,uv.y+0.25*dy,offset));
}

vec3 transmittedInk(vec3 V, float phase, float lo, float footprint, float rowSpan) {
  InkHits hits = InkHits(vec4(0.0),vec4(0.0),vec4(0.0));
  float pixels = 1.0/footprint;
  float detail = smoothstep(5.0,9.0,pixels);
  if (detail<1.0) {
    // 分辨不了槽口时沿整段可见弧积分。两端曲率变化快，用更短的弦。
    // 余弦项用原函数积分，在不等长的分段上仍保持整周期平均亮度。
    float contrast = smoothstep(2.0,6.0,pixels);
    float q0 = lo;
    vec3 a = inkRay(q0,V);
    float s0 = sin(6.2831853*(q0-phase));
    for (int i=1;i<=10;i++) {
      float q1 = lo+smoothstep(0.0,10.0,float(i));
      vec3 b = inkRay(q1,V);
      float s1 = sin(6.2831853*(q1-phase));
      float weight = q1-q0+contrast*(s1-s0)/6.2831853;
      addInk(a,b,phase-lo,weight*(1.0-detail),hits);
      a = b;
      q0 = q1;
      s0 = s1;
    }
  }
  if (detail>0.0) {
    float left = phase-lo-footprint;
    float column = floor(left)+0.5;
    float a = lo+fract(left), b = a+2.0*footprint;
    vec2 window = vec2(a,b);
    localInk(a,min(b,lo+1.0),column,window,detail,V,hits);
    if (b>lo+1.0) localInk(lo,b-1.0,column+1.0,window-1.0,detail,V,hits);
  }
  vec3 color = vec3(0.0);
  for (int i=0; i<INK_COUNT; i++) {
    color += frameColor(vec3(hits.x[i],hits.y[i],hits.energy[i]),inkCenters[i],rowSpan);
  }
  return color;
}
`;

export const bareInk = plateSampling + `
// 纸芯两面的印刷方向相反，沿厚度连接各自的裁边色。
vec3 cutInk() {
  float front = clamp(0.5+localPosition.z/dimensions.w,0.0,1.0);
  return mix(edgeInk(-localPosition.x),edgeInk(localPosition.x),front);
}

vec3 paperAlbedo(vec2 uv) {
  float u = (uv.x-0.5)*dimensions.x/inkLayout.x;
  float w = 1.0;
#ifdef LENS_DERIVATIVES
  w = max(0.0001,length(vec2(dFdx(u),dFdy(u))));
#endif
  vec4 weights = (inkArea(u+0.5*w,false)-inkArea(u-0.5*w,false))/w;
  // 每周期有两个或更多屏幕像素时保留实际覆盖率。低于奈奎斯特频率才逐渐抑制摩尔纹。
  weights = mix(clamp(weights,0.0,1.0),vec4(bandWidth),smoothstep(0.5,0.68,w));
  float v = 0.5+(uv.y-0.5)*dimensions.y/inkLayout.w;
  return paperColor(u,v,weights);
}
`;
