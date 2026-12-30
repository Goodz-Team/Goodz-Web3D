import {
  ACRYLIC_SHADOW_FRAGMENT_COMMON,
  ACRYLIC_SHADOW_VERTEX_ASSIGNMENTS,
  ACRYLIC_SHADOW_VERTEX_DECLARATIONS
} from "../acrylic/shaders/shadow";
import { VIEW_ANGLE_FRAME_GLSL } from "../../rendering/viewAngleFrame";

// Mod_Ugc_Card 的局部 X 轴沿卡宽方向。使用统一的轴，避免顶点切线在圆角处偏转。
export const lenticularVertex = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform vec3 cardCenter;
varying vec2 vUV;
varying vec3 vPosition;
varying vec3 vCenter;
varying vec3 vAcross;
varying vec3 vNormal;

#ifdef HAS_LENS_SHADOWS
${ACRYLIC_SHADOW_VERTEX_DECLARATIONS}
#endif

void main() {
  vUV = uv;
  vec4 worldPosition = world * vec4(position, 1.0);
  vPosition = worldPosition.xyz;
#ifdef HAS_LENS_SHADOWS
  ${ACRYLIC_SHADOW_VERTEX_ASSIGNMENTS}
#endif
  vCenter = (world * vec4(cardCenter, 1.0)).xyz;
  vAcross = normalize(world[0].xyz);
  vNormal = normalize(mat3(world) * normal);
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

export const lenticularFragment = `
#ifdef HAS_PROBE_LOD
#extension GL_EXT_shader_texture_lod : enable
#endif
#ifdef HAS_DERIVATIVES
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
varying vec2 vUV;
varying vec3 vPosition;
varying vec3 vCenter;
varying vec3 vAcross;
varying vec3 vNormal;
uniform sampler2D frameA;
uniform sampler2D frameB;
uniform samplerCube environment;
uniform sampler2D grainNormal;
uniform vec3 softboxPosition;
uniform vec3 softboxRadiance;
uniform float softboxRange;
uniform float grainStrength;
uniform float coatRoughness;
uniform float coatStrength;
uniform float ambientFill;
uniform vec3 eye;
uniform float lensDepth;
uniform float refractiveIndex;
uniform float lensRadius;
uniform float aperture;
uniform float cardAspect;
uniform float spotRadius;
uniform vec2 ridgeFade;
uniform float ridgeCount;
uniform float refractionStrength;
uniform float perspectiveFactor;
uniform float roughness;
uniform float axialRoughness;
uniform float lightExposure;
uniform float reflectionStrength;
uniform vec4 probeParams;
uniform vec4 artworkUV;
uniform vec3 keyDirection;
uniform vec3 violetDirection;
uniform vec3 keyRadiance;
uniform vec3 violetRadiance;
uniform float outputLinear;
uniform float flip;

#ifdef HAS_LENS_SHADOWS
${ACRYLIC_SHADOW_FRAGMENT_COMMON}
#endif

${VIEW_ANGLE_FRAME_GLSL}

vec3 decodeColor(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

vec3 encodeColor(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055,
             step(vec3(0.0031308), c));
}

// 坐标系为卡宽、卡高（向下）、朝外法线。所有长度均以一个柱镜周期为单位。
vec2 arcNormal(float x) {
  float nx = x / lensRadius;
  return vec2(nx, sqrt(max(1.0 - nx * nx, 0.0)));
}

// 从柱镜谷底反向沿视线与圆弧求交，取朝向观察者的根。
float entryX(float x, float slope) {
  float base = sqrt(lensRadius * lensRadius - 0.25);
  float b = base - slope * x;
  float a = 1.0 + slope*slope;
  float c = 0.25 - x*x;
  float root = sqrt(max(0.0, b*b + a*c));
  float rise = b < 0.0 ? (root-b) / a : c / max(0.00001, b+root);
  return clamp(x - slope * rise, -0.5, 0.5);
}

vec2 printHit(vec3 incident, float x) {
  vec2 arc = arcNormal(x);
  vec3 inside = refract(incident, vec3(arc.x, 0.0, arc.y), 1.0 / refractiveIndex);
  float depth = lensDepth - lensRadius * (1.0 - arc.y);
  return vec2(x, 0.0) + inside.xy * (depth / max(-inside.z, 0.05));
}

float fresnel(float cosine) {
  float r = (refractiveIndex - 1.0) / (refractiveIndex + 1.0);
  float x = 1.0 - clamp(cosine, 0.0, 1.0);
  return r*r + (1.0-r*r) * x*x*x*x*x;
}

vec3 probe(vec3 ray) {
  vec3 direction = mix(ray, vec3(ray.x, ray.z, -ray.y), probeParams.z);
#ifdef HAS_PROBE_LOD
  vec3 radiance = textureCubeLodEXT(environment, direction, probeParams.y).rgb;
#else
  vec3 radiance = textureCube(environment, direction).rgb;
#endif
  return mix(radiance, decodeColor(radiance), probeParams.w) * probeParams.x;
}

// 光源方向和颜色均来自场景。按柱面局部切向和轴向分别计算半角分布。
float lobe(vec3 L, vec3 H, vec3 lensN, vec3 side, vec3 axis) {
  float x = dot(H, side) / roughness;
  float y = dot(H, axis) / axialRoughness;
  return max(dot(L, lensN), 0.0) * exp(-x*x-y*y);
}

// 有限尺寸的光源在外膜上形成亮芯，较粗的微面分布形成周围的柔光。
// 两个各向异性 GGX 分布沿同一条半角向量求值，使用同一组表面微法线。
float distribution(vec3 h, vec2 width) {
  vec2 q = h.xy / width;
  float d = dot(q, q) + h.z*h.z;
  return 1.0 / max(0.00001, width.x * width.y * d*d);
}

float coatSpecular(vec3 L, vec3 H, vec3 V, vec3 N, vec3 T, vec3 B, float width) {
  float nl = max(dot(N,L), 0.0);
  float nv = max(dot(N,V), 0.001);
  vec3 h = vec3(dot(T,H), dot(B,H), dot(N,H));
  float core = distribution(h, width * vec2(1.24, 0.85));
  float halo = distribution(h, width * vec2(2.95, 2.1));
  // Smith 遮蔽项。光照以漫反射白板为基准，BRDF 的 1/π 已计入曝光。
  float a2 = width*width;
  float masking = 0.5 / max(0.0001, nv * sqrt(nl*nl*(1.0-a2)+a2)
                                  + nl * sqrt(nv*nv*(1.0-a2)+a2));
  return coatStrength * nl * masking * fresnel(dot(V,H)) * mix(halo, core, 0.32);
}

struct Lighting {
  vec3 probeColor;
  float key;
  float violet;
  float lamp;
  float reflected;
};

vec3 unitVector(vec3 v) {
  return v * inversesqrt(max(dot(v, v), 1e-10));
}

// 分别累加每道柱镜上的光能。先平均法线会让小尺寸的柱镜退化成平板。
Lighting illuminate(float phase, float slope, vec3 N, vec3 T, vec3 B, vec3 V,
                    vec3 key, vec3 violet, vec3 keyH, vec3 violetH,
                    vec3 lamp, vec3 lampH) {
  vec2 arc = arcNormal(entryX(phase, slope));
  vec3 lensN = N * arc.y + T * arc.x;
  vec3 side = T * arc.y - N * arc.x;
  float F = fresnel(dot(lensN,V));
  vec3 reflected = probe(reflect(-V, lensN)) * F;
  return Lighting(reflected, F*lobe(key, keyH, lensN, side, B),
                  F*lobe(violet, violetH, lensN, side, B),
                  F*lobe(lamp, lampH, lensN, side, B), F);
}

// 将一根柱镜分成四个区间，求屏幕像素足迹盖住每个区间的长度。
// 小于两像素时各占 1/4，保留平均反射。近看时逐步恢复精确圆弧交点。
vec4 coverage(float phase, float pixelWidth, float detail) {
  vec4 center = vec4(-0.375, -0.125, 0.125, 0.375);
  vec4 dist = abs(fract(phase - center + 0.5) - 0.5);
  float w = clamp(pixelWidth, 0.25, 0.5);
  vec4 weights = clamp(0.5*w + 0.125 - dist, 0.0, 0.25) / w;
  return mix(vec4(0.25), weights, detail);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 B = normalize(cross(N, vAcross));
  vec3 T = cross(B, N);
  vec3 V = normalize(eye - vPosition);
  float angle = viewAngleSignal(vCenter - eye, vPosition - eye, T, perspectiveFactor);
  float coord = vUV.x * ridgeCount;
#ifdef HAS_DERIVATIVES
  vec2 gradient = vec2(dFdx(coord), dFdy(coord));
  float pixelWidth = max(length(gradient), 0.8 * fwidth(coord));
  float pitchPixels = 1.0 / max(pixelWidth, 0.00001);
#else
  float pixelWidth = 1.0;
  float pitchPixels = 0.0;
#endif
  float detail = smoothstep(ridgeFade.x, ridgeFade.y, pitchPixels);
  float closeUp = smoothstep(6.0, 9.0, pitchPixels);
  float phase = fract(coord) - 0.5;
  float slope = clamp(-dot(V,T) / max(dot(N,V), 0.01), -3.0, 3.0);

  // 补偿印刷节距与视距后，只保留少量横向视差。三维俯仰分量参与折射。
  // 常规尺寸将相邻细棱组成一对透光条，坐标始终随卡面转动。
#ifdef HAS_DERIVATIVES
  float cell = fract(coord * 0.5) * 2.0;
  float edgeDist = min(cell, 2.0 - cell);
  float halfFilter = clamp(0.5 * pixelWidth, 0.001, 0.5);
  float pairPhase = 0.25 * clamp((cell - 1.0) / halfFilter, -1.0, 1.0)
                  * clamp(edgeDist / halfFilter, 0.0, 1.0);
  pairPhase *= smoothstep(0.6, 1.35, pitchPixels);
#else
  float pairPhase = 0.0;
#endif
  float slit = mix(pairPhase, phase, smoothstep(4.0, 6.0, pitchPixels));
  // 保持中央光线折入介质后的水平斜率，避免上下翻动推动整张图的透光分界。
  float maxY = sqrt(max(0.0, 1.0 - angle*angle));
  float y = clamp(-dot(V,B), -maxY, maxY);
  float sinY = y / refractiveIndex;
  float horizontal = angle * sqrt(max(0.0, 1.0 - sinY*sinY));
  vec3 incident = vec3(horizontal, y, -sqrt(max(0.0, 1.0-horizontal*horizontal-y*y)));
  float hit = printHit(incident, slit * 2.0 * aperture).x;
  float mask = frameBlend(abs(hit), 0.25 - spotRadius, 0.25 + spotRadius) * flip;

  // 圆弧上的局部偏折只改变同一个采样位置，不在图案上做空间模糊。
  float x = entryX(phase, slope);
  vec3 localRay = -vec3(dot(V,T),dot(V,B),dot(V,N));
  vec2 displacement = printHit(localRay,x) - printHit(localRay,0.0) - vec2(phase,0.0);
  vec2 offset = clamp(displacement, -0.55, 0.55) * vec2(1.0, cardAspect)
              * (refractionStrength * detail / ridgeCount);
  vec2 sampleUV = vUV + offset;
  sampleUV = artworkUV.xy + sampleUV * artworkUV.zw;
  vec3 a = decodeColor(texture2D(frameA, sampleUV).rgb);
  vec3 b = decodeColor(texture2D(frameB, sampleUV).rgb);
  vec3 ink = mix(a, b, mask);

  vec3 key = unitVector(-keyDirection);
  vec3 violet = unitVector(-violetDirection);
  vec3 keyH = unitVector(V+key);
  vec3 violetH = unitVector(V+violet);
  // 镜面颗粒固定在卡面上。采样带 mip 的线性法线，缩小后微面自然趋向平均值。
  vec2 grainUV = vUV * vec2(0.52, 0.52 / cardAspect);
  vec2 micro = texture2D(grainNormal, grainUV).rg * 2.0 - 1.0;
  vec3 tilt = (micro.x*T + micro.y*B) * grainStrength;
  vec3 coatN = normalize(N + tilt);
  vec3 coatB = normalize(cross(coatN, T));
  vec3 coatT = cross(coatB, coatN);

  vec3 lampVector = softboxPosition - vPosition;
  float distance2 = max(0.001, dot(lampVector, lampVector));
  vec3 lamp = lampVector * inversesqrt(distance2);
  vec3 lampH = unitVector(V + lamp);
  float radius2 = distance2 / max(0.001, softboxRange*softboxRange);
  float falloff = max(0.0, 1.0 - radius2*radius2);
  vec4 weights = coverage(phase, pixelWidth, detail);
  Lighting sum = Lighting(vec3(0.0), 0.0, 0.0, 0.0, 0.0);
  for (int i=0; i<4; i++) {
    float u = mix(float(i)*0.25-0.375, phase, closeUp);
    Lighting sampleLight = illuminate(u, slope, N, T, B, V, key, violet, keyH, violetH, lamp, lampH);
    sum.probeColor += weights[i] * sampleLight.probeColor;
    sum.key += weights[i] * sampleLight.key;
    sum.violet += weights[i] * sampleLight.violet;
    sum.lamp += weights[i] * sampleLight.lamp;
    sum.reflected += weights[i] * sampleLight.reflected;
  }
  vec3 lampPower = softboxRadiance * (lightExposure * falloff*falloff / distance2);
  vec3 keyPower = keyRadiance * lightExposure;
  vec3 violetPower = violetRadiance * lightExposure;
#ifdef HAS_LENS_SHADOWS
  keyPower *= unityDirectionalKeyShadowVisibility();
  violetPower *= unityDirectionalVioletShadowVisibility();
#endif
  // 油墨接收穿过柱镜的光，散射会抹平细小法线的起伏。环境底光保留暗处的印刷纹理。
  vec3 irradiance = vec3(ambientFill) + keyPower * max(dot(N,key), 0.0)
                  + violetPower * max(dot(N,violet), 0.0) + lampPower * max(dot(N,lamp), 0.0);
  vec3 keyCoat = keyPower * coatSpecular(key,keyH,V,coatN,coatT,coatB,coatRoughness);
  vec3 violetCoat = violetPower * coatSpecular(violet,violetH,V,coatN,coatT,coatB,coatRoughness);
  // 近处灯面张角变大，反射区域随之变宽。
  float lampWidth = sqrt(coatRoughness*coatRoughness + 0.0016 / distance2);
  vec3 lampCoat = lampPower * coatSpecular(lamp,lampH,V,coatN,coatT,coatB,lampWidth);
  vec3 keyLight = keyCoat + keyPower * (3.6 * sum.key);
  vec3 violetLight = violetCoat + violetPower * (3.6 * sum.violet);
  vec3 lampLight = lampCoat + lampPower * (2.5 * sum.lamp);
  vec3 environmentLight = sum.probeColor * reflectionStrength;
  vec3 shine = keyLight + violetLight + lampLight + environmentLight;
  vec3 color = ink * irradiance * (1.0 - sum.reflected) + shine;
  // 用同一个系数压缩高亮，避免亮色油墨与灯面高光重合时丢失色相和颗粒。
  float peak = max(max(color.r, color.g), color.b);
  float excess = max(peak - 0.72, 0.0);
  color *= 1.0 - excess * excess / ((0.32 + excess) * max(peak, 0.001));
  color = max(color, vec3(0.0));
  gl_FragColor = vec4(outputLinear > 0.5 ? color : encodeColor(color), 1.0);
}
`;
