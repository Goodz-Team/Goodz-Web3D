import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { createLensPlate, lensPlateLayout } from "../printPlate";
import type { loadLenticularFrames } from "../textures";

/** 整张相纸和柱镜折射共用同一张印版。制版后不再传入 A、B 原画。 */
export async function createLensInk(
  scene: Scene, images: Awaited<ReturnType<typeof loadLenticularFrames>>, eyeToPaperMm: number, signal?: AbortSignal
) {
  if (!images.second) throw new Error("75 线双变底图需要两张尺寸一致的原图");
  const layout = lensPlateLayout(scene.getEngine().getCaps().maxTextureSize, eyeToPaperMm);
  const { pitch, periods, columnsPerPeriod, height } = layout;
  const canvas = await createLensPlate(images.front, images.second, layout, images.artworkCenterY, signal);
  // 不生成 mip，防止远处的柱镜采到混合油墨，也避免 WebGL 1 把印版缩放到 2 的幂。
  const plate = new DynamicTexture("ink-75", canvas, scene, false, Texture.BILINEAR_SAMPLINGMODE);
  // 最外侧柱镜的折射落点可能越过裁线，此时延用同侧的出血色。
  plate.wrapU = plate.wrapV = Texture.CLAMP_ADDRESSMODE;
  // 柱镜交界处的 UV 会跨过整组油墨，驱动的各向异性采样会误把这次跳跃当成像素宽度。
  plate.anisotropicFilteringLevel = 1;
  plate.gammaSpace = false;
  // Babylon 在恢复 WebGL 上下文时调用无参 update()。首次上传沿用相同方向，由 readInk 转换坐标。
  plate.update();
  return { plate, layout: new Vector4(pitch, periods, columnsPerPeriod, height*pitch/columnsPerPeriod) };
}

export type LensInk = Awaited<ReturnType<typeof createLensInk>>;

export function bindInk(shader: ShaderMaterial, ink: LensInk) {
  shader.setTexture("plate", ink.plate);
  shader.setVector4("inkLayout", ink.layout);
}

const plateSampling = `
uniform sampler2D plate;
uniform vec4 inkLayout; // 印版节距 mm、完整周期数、每周期列数、含裁边高度 mm
// x 以卡心为起点，以一个完整周期为单位。保留两边裁切余量。
vec3 readInk(float x, float v) {
  vec4 c = texture2D(plate, vec2(0.5+x/inkLayout.y, 1.0-v));
  return mix(vec3(0.86,0.85,0.82), sheetLinear(c.rgb), c.a);
}
// 切面取相隔半周期的两条油墨，避免在侧壁放大单条墨色。
vec3 edgeInk(float positionX) {
  float x = positionX/inkLayout.x;
  float v = 0.5-localPosition.y/inkLayout.w;
  return 0.5*(readInk(x-0.25,v)+readInk(x+0.25,v));
}

// 每周期中间一半印 A。求像素覆盖的实际墨条面积，缩小时抑制混叠。
float integralA(float u) {
  return 0.5*floor(u)+clamp(fract(u)-0.25,0.0,0.5);
}

// 只在同色条之间重建细节，避免整张缩小时用单个样本代替一个完整周期。
vec3 sampleBand(float u, float v, float offset) {
  float x = floor(u-offset)+offset;
  float halfBand = 0.25-0.5/inkLayout.z;
  float t = u-x;
  vec3 a = readInk(x+min(t,halfBand),v);
  vec3 b = readInk(x+max(t,1.0-halfBand),v);
  return mix(a,b,clamp((t-halfBand)/(1.0-2.0*halfBand),0.0,1.0));
}
`;

export const inkSampling = plateSampling + `
vec3 cutInk() {
  return edgeInk(localPosition.x);
}

// 印版每周期的中间一半是 A，边界延用 1/32 周期的线性过渡。
// 对过渡斜坡求原函数，避免折射焦点靠近墨条边界时因极小的落点变化跳变。
float inkArea(float u) {
  float d = fract(u)-0.5;
  float edge = max(0.0,1.0/64.0-abs(abs(d)-0.25));
  return integralA(u)-sign(d)*16.0*edge*edge;
}

float coverageA(float a, float b) {
  if (abs(b-a)<0.0001) {
    return clamp(0.5+32.0*(0.25-abs(fract(0.5*(a+b))-0.5)),0.0,1.0);
  }
  return clamp((inkArea(b)-inkArea(a))/(b-a),0.0,1.0);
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

// 在同一根柱镜内用弦近似折射轨迹。分帧累计能量和落点，窄墨条只贡献实际覆盖的比例。
void addInk(vec3 a, vec3 b, float column, float weight, inout vec3 frameA, inout vec3 frameB) {
  float ratio = lens.x/inkLayout.x;
  // 柱心位于半整数。去掉整数周期，仅保留制版视距引起的相位差。
  float origin = 0.5+column*(ratio-1.0);
  float share = coverageA(origin+a.x,origin+b.x);
  vec3 mid = 0.5*(a+b);
  vec3 hit = vec3(column*ratio+mid.x,mid.y,1.0)*(weight*mid.z);
  frameA += hit*share;
  frameB += hit*(1.0-share);
}

// 近景在像素中心两侧各取一个像素宽度，按平滑核的积分分配能量。
// 在槽口处分段，避免把相邻两根柱镜的落点连成穿过整张墨条的长弦。
void localInk(float start, float end, float column, vec2 window, float detail,
              vec3 V, inout vec3 frameA, inout vec3 frameB) {
  float w0 = smoothstep(window.x,window.y,start);
  vec3 a = inkRay(start,V);
  for (int i=1;i<=4;i++) {
    float q1 = mix(start,end,float(i)*0.25);
    float w1 = smoothstep(window.x,window.y,q1);
    vec3 b = inkRay(q1,V);
    addInk(a,b,column,(w1-w0)*detail,frameA,frameB);
    w0 = w1;
    a = b;
  }
}

vec3 frameColor(vec3 hit, float offset, float rowSpan) {
  if (hit.z<0.000001) return vec3(0.0);
  vec2 uv = hit.xy/hit.z;
  float limit = 0.5*inkLayout.y-offset;
  float u = clamp(uv.x,-limit,limit);
  // 竖向没有交错，按像素覆盖范围分层采样。横向只用同帧墨条重建。
  if (rowSpan==0.0) return hit.z*sampleBand(u,uv.y,offset);
  float dy = rowSpan/inkLayout.w;
  return 0.5*hit.z*(sampleBand(u,uv.y-0.25*dy,offset)+sampleBand(u,uv.y+0.25*dy,offset));
}

vec3 transmittedInk(vec3 V, float phase, float lo, float footprint, float rowSpan) {
  vec3 frameA = vec3(0.0), frameB = vec3(0.0);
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
      addInk(a,b,phase-lo,weight*(1.0-detail),frameA,frameB);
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
    localInk(a,min(b,lo+1.0),column,window,detail,V,frameA,frameB);
    if (b>lo+1.0) localInk(lo,b-1.0,column+1.0,window-1.0,detail,V,frameA,frameB);
  }
  return frameColor(frameA,0.5,rowSpan)+frameColor(frameB,0.0,rowSpan);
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
  float a = (integralA(u+0.5*w)-integralA(u-0.5*w))/w;
  // 每周期有两个或更多屏幕像素时保留实际覆盖率。低于奈奎斯特频率才逐渐抑制摩尔纹。
  a = mix(clamp(a,0.0,1.0),0.5,smoothstep(0.5,0.68,w));
  float v = 0.5+(uv.y-0.5)*dimensions.y/inkLayout.w;
  return mix(sampleBand(u,v,0.0),sampleBand(u,v,0.5),a);
}
`;
