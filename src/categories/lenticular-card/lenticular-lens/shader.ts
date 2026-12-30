import { sheetCommon, sheetOutput } from "../apet/apetShader";
import { printedEdge, sampleLighting, sampleReflection } from "./lighting";
import { cylinderOptics } from "./optics";
import { inkSampling } from "./ink";

export const lensVertex = `
precision highp float;
attribute vec3 position, normal;
attribute vec2 uv;
attribute float zone;
uniform mat4 world, worldViewProjection;
varying vec3 localPosition, localNormal, surface;
varying vec2 coords;
varying float faceZone;
void main() {
  localPosition = position;
  localNormal = normal;
  surface = (world*vec4(position,1.0)).xyz;
  coords = uv;
  faceZone = zone;
  gl_Position = worldViewProjection*vec4(position,1.0);
}
`;

export const lensFragment = `
#ifdef LENS_LOD
#extension GL_EXT_shader_texture_lod : enable
#endif
#ifdef LENS_DERIVATIVES
#extension GL_OES_standard_derivatives : enable
#endif
${sheetCommon}
${sheetOutput}
${sampleLighting}
${sampleReflection}
varying float faceZone;
uniform vec4 lens; // 节距、圆弧半径、弧高、倒圆半径（mm）
uniform vec4 finish;
uniform sampler2D microNormal;
${cylinderOptics}
#ifdef LENS_PRINT
${inkSampling}
${printedEdge}
#endif

#ifdef LENS_LOD
float probeDetail;
#endif

vec3 environmentRay(vec3 ray, float detail) {
  vec3 dir = mix(ray,vec3(ray.x,ray.z,-ray.y),probeInfo.y);
#ifdef LENS_LOD
  vec3 color = textureCubeLodEXT(environment,dir,mix(3.8,1.2,detail*probeDetail)).rgb;
#else
  vec3 color = textureCube(environment,dir).rgb;
#endif
  return mix(color,sheetLinear(color),probeInfo.z)*probeInfo.x;
}

vec3 coatedNormal(vec3 n, vec2 grain) {
  return normalize(n+vec3(n.z*grain.x,grain.y,-n.x*grain.x));
}

#ifdef LENS_PRINT
vec3 reflectedArc(float q, vec3 V, mat3 frame, vec2 grain, float detail) {
  vec2 arc = arcAt(q,V.xz);
  vec3 n = vec3(arc.x,0.0,arc.y);
  vec3 ray = reflect(-V,coatedNormal(n,grain));
  return interfaceR(dot(n,V))*environmentRay(frame*ray,detail);
}

// 斜视时槽口处的菲涅耳反射很窄。只过滤环境贴图仍会采到反射率的尖峰，
// 因此对反射率与倒影的乘积按投影面积积分，独立于印版的折射光线。
vec3 printReflection(vec3 V, mat3 frame, vec2 grain, float phase, float lo, float footprint) {
  float pixels = 1.0/footprint;
  float detail = smoothstep(5.0,9.0,pixels);
  vec3 light = vec3(0.0);
  if (detail<1.0) {
    // 等距六点的余弦权重之和恒为零。先恢复可分辨的基频，平均亮度不随相位跳动。
    float contrast = smoothstep(2.0,6.0,pixels);
    for (int i=0;i<6;i++) {
      float q = lo+(float(i)+0.5)/6.0;
      float weight = 1.0+contrast*cos(6.2831853*(phase-q));
      light += weight*reflectedArc(q,V,frame,grain,0.0);
    }
    light *= (1.0-detail)/6.0;
  }
  if (detail>0.0) {
    // 放大时槽口仍可能比单像素窄，和印版共用相同的平滑窗口。
    float previous = 0.0;
    for (int j=0;j<5;j++) {
      float u = (float(j)+0.5)/5.0;
      float q = lo+fract(phase-lo+(2.0*u-1.0)*footprint);
      float weight = smoothstep(0.0,1.0,u+0.1);
      light += reflectedArc(q,V,frame,grain,1.0)*(detail*(weight-previous));
      previous = weight;
    }
  }
  return light;
}
#else

// 由介质向空气出射。用空气侧余弦复用 APET 的无偏振菲涅耳，临界角以外全部反射。
float internalR(float cosine, float detail) {
  float c2 = 1.0-ior*ior*max(0.0,1.0-cosine*cosine);
  float exact = interfaceR(sqrt(max(0.0,c2)));
  // 一个远景积分采样覆盖一段弧，平滑临界角处的反射率变化。
  float filtered = mix(1.0,interfaceR(sqrt(max(0.16,c2))),smoothstep(-0.22,0.24,c2));
  return mix(filtered,exact,detail);
}

// 正看从圆弧入射到平背，反看从平背入射到圆弧。用一次内反射近似间接光。
vec4 traceSheet(float q, vec3 V, vec3 direction, mat3 frame, vec2 grain, bool front, float detail) {
  vec2 arc = arcAt(q,direction.xz);
  vec3 dome = vec3(arc.x,0.0,arc.y);
  vec3 back = vec3(0.0,0.0,-1.0);
  vec3 n = front ? dome : back;
  vec3 other = front ? back : dome;
  float enter = interfaceR(dot(n,V));
  vec3 inside = refract(-V,n,1.0/ior);
  float dz = dimensions.w-lens.y*(1.0-arc.y);
  float path = dz/max(0.001,abs(inside.z));
  float loss = exp(-finish.w*path);
  vec3 reflected = environmentRay(frame*reflect(-V,coatedNormal(n,grain)),detail);
  float bounce = internalR(dot(inside,other),detail);
  float through = (1.0-enter)*(1.0-bounce)*loss;
  // 远处以模糊的环境辐亮度估算回程，避免用单条出射光线代表像素内的整段圆弧。
  if (detail==0.0) return vec4((enter+(1.0-enter)*bounce*loss*loss*(1.0-enter))*reflected,through);
  vec3 shine = enter*reflected;
  vec3 returning = reflect(inside,other);
  vec3 exitN = back;
  if (front) {
    float x = arc.x*lens.y+inside.x*path+(dimensions.w-lens.z)*returning.x/max(0.001,returning.z);
    float lo = visibleStart(returning.xz);
    vec2 exitArc = arcAt(lo+fract(x/lens.x-lo),returning.xz);
    exitN = vec3(exitArc.x,0.0,exitArc.y);
  }
  float exitCos = dot(returning,exitN);
  if (exitCos>0.0 && (front || returning.z<0.0)) {
    vec3 outRay = refract(returning,-exitN,ior);
    if (dot(outRay,outRay)>0.5) {
      shine += (1.0-enter)*bounce*loss*loss*(1.0-internalR(exitCos,detail))*environmentRay(frame*outRay,detail);
    }
  }
  return vec4(shine,through);
}
#endif

vec3 toLocal(mat3 frame, vec3 direction) {
  return vec3(dot(direction,frame[0]),dot(direction,frame[1]),dot(direction,frame[2]));
}

void main() {
  mat3 frame = mat3(normalize(world[0].xyz),normalize(world[1].xyz),normalize(world[2].xyz));
  vec3 worldV = normalize(eye-surface);
  vec3 V = toLocal(frame,worldV);
  vec3 n = normalize(localNormal);
  bool front = faceZone>0.5;
  // 在谷底参考平面求导，避免直接对槽口处跳变的法线或相位求导。
  vec3 direction = front ? V : refract(-V,vec3(0.0,0.0,-1.0),1.0/ior);
  direction.z = max(direction.z,0.001);
  float valley = 0.5*dimensions.w-lens.z;
  float coord = (localPosition.x+(valley-localPosition.z)*direction.x/direction.z)/lens.x;
  float footprint = 1.0;
#ifdef LENS_PRINT
  float rowSpan = 0.0;
#endif
#ifdef LENS_DERIVATIVES
  footprint = max(0.0001,length(vec2(dFdx(coord),dFdy(coord))));
#ifdef LENS_PRINT
  // 交错印版没有 mip。计算沿柱镜轴向的像素覆盖范围。
  // 一个印版像素以内交给双线性过滤，不额外模糊近景。
  vec2 dy = vec2(dFdx(localPosition.y),dFdy(localPosition.y));
  float texel = inkLayout.x/inkLayout.z;
  rowSpan = sqrt(max(0.0,dot(dy,dy)-texel*texel));
#endif
#endif
#ifndef LENS_PRINT
  float border = outline(localPosition.xy);
  float pixel = 0.16;
#ifdef LENS_DERIVATIVES
  pixel = max(0.0001,length(vec2(dFdx(border),dFdy(border))));
#endif
#endif
  vec2 grain = finish.z*(texture2D(microNormal,coords*vec2(0.74,0.74*dimensions.y/dimensions.x)).rg*2.0-1.0);
  if (dot(n,V)<=0.0) discard;
  vec4 behind = sceneBackground();
  vec3 lamp, energy;
  float d2;
  sampleLamp(lamp,energy,d2);
  if (abs(faceZone)<0.999 || (front && V.z<=0.001)) {
#ifdef LENS_PRINT
    vec3 edge = printedEdge(frame*n,worldV,lamp,energy);
#else
    vec3 edge = apetReflection(frame*n,worldV,finish.y,interfaceR(dot(n,V)),1.0);
#endif
    gl_FragColor = sheetColor(edge,0.0,behind);
    return;
  }

  float lo = visibleStart(direction.xz);
  float phase = coord-0.5;
  float pixelsPerLens = 1.0/footprint;

#ifdef LENS_LOD
  // 像素覆盖的圆弧越宽，反射方向的跨度越大。独立过滤环境倒影，保留印版的折射采样。
  probeDetail = front ? smoothstep(2.0,10.0,pixelsPerLens) : 1.0;
#endif
#ifdef LENS_PRINT
  // 两片的内侧紧贴纸芯，不重复绘制。漫射入光计一次平均表面透射。
  if (!front) discard;
  vec3 inkLight = diffuse(frame[2],lamp,energy)*(1.0-interfaceR(1.0))*exp(-finish.w*dimensions.w);
  vec4 optics = vec4(transmittedInk(V,phase,lo,footprint,rowSpan)*inkLight,0.0);
  optics.rgb += printReflection(V,frame,grain,phase,lo,footprint);
#else
  float resolved = smoothstep(1.5,3.4,pixelsPerLens);
  vec4 optics = vec4(0.0);
  // 远景按等投影面积累加一周期的反射能量，近景取像素内部的光线。
  if (resolved<1.0) {
    for (int i=0;i<6;i++) {
      float x = lo+(float(i)+0.5)/6.0;
      optics += traceSheet(x,V,direction,frame,grain,front,0.0);
    }
    optics *= (1.0-resolved)/6.0;
  }
  if (resolved>0.0) {
    for (int j=0;j<3;j++) {
      float sampleX = phase+(float(j)-1.0)*footprint/3.0-lo;
      optics += traceSheet(lo+fract(sampleX),V,direction,frame,grain,front,1.0)*(resolved/3.0);
    }
  }
#endif

  if (front) {
    float lampWidth = sqrt(finish.x*finish.x+0.004/d2);
    optics.rgb += energy*grooveLight(V,toLocal(frame,lamp),lampWidth,grain,phase,footprint)
      +keyPower*grooveLight(V,toLocal(frame,-keyDirection),finish.x,grain,phase,footprint)
      +violetPower*grooveLight(V,toLocal(frame,-violetDirection),finish.x,grain,phase,footprint);
  } else {
    // 环境反射已计入光路，平背只补场景灯的直接高光。
    vec3 coat = normalize(frame*vec3(-grain.x,grain.y,-1.0));
    optics.rgb += apetReflection(coat,worldV,finish.x,0.0,0.0);
  }
#ifndef LENS_PRINT
  // 只有透明裸片需要补偿亚像素切边散射，成品由真实倒圆和中框着色。
  float rim = 1.0-smoothstep(0.0,1.45*pixel,max(0.0,-border-lens.w));
  rim *= min(1.0,lens.w/pixel);
  optics.rgb += vec3(0.19,0.22,0.24)*rim;
  optics.a *= 1.0-0.78*rim;
#endif
  gl_FragColor = sheetColor(optics.rgb,optics.a,behind);
}
`;
