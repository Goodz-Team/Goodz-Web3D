// Texture coordinates and tangent frame come from the printable surface.
export const layeredVertex = `
precision highp float;
attribute vec3 position, normal;
attribute vec4 tangent;
attribute vec2 uv;
uniform mat4 world, worldViewProjection;
varying vec2 st;
varying vec3 point, axisU, axisV, outward;

void main() {
  st = uv;
  point = (world * vec4(position, 1.0)).xyz;
  outward = normalize(mat3(world) * normal);
  axisU = normalize(mat3(world) * tangent.xyz);
  axisV = normalize(mat3(world) * cross(normal, tangent.xyz)) * tangent.w;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

export const layeredFragment = `
precision highp float;
varying vec2 st;
varying vec3 point, axisU, axisV, outward;
uniform vec3 eye;
uniform float linearOutput;
uniform sampler2D artwork, relief, ink, pattern, foil, varnish;
uniform vec3 metal0, metal1, metal2, metal3;
uniform float holo;

vec2 edgeSlope(sampler2D mask, float reach) {
  vec2 s = vec2(reach, 0.0);
  return vec2(texture2D(mask, st + s).r - texture2D(mask, st - s).r,
              texture2D(mask, st + s.yx).r - texture2D(mask, st - s.yx).r);
}

vec3 metalRamp(float light) {
  vec3 shade = mix(metal0, metal1, smoothstep(0.0, 0.46, light));
  shade = mix(shade, metal2, smoothstep(0.46, 0.82, light));
  return mix(shade, metal3, smoothstep(0.82, 1.0, light));
}

float lamp(float at, float centre, float halfWidth, float soft) {
  return 1.0 - smoothstep(halfWidth - soft, halfWidth + soft, abs(at - centre));
}

// A lamp spread by the grating: white in the middle, violet to red on both sides.
vec3 pillar(float d) {
  float x = abs(d);
  float t = clamp((x - 0.045) / 0.235, 0.0, 1.0);
  vec3 hue = clamp(vec3(1.5 - abs(4.0 * t - 3.4), 1.5 - abs(4.0 * t - 2.1), 1.5 - abs(4.0 * t - 0.8)), 0.0, 1.0);
  hue.r += 0.30 * (1.0 - smoothstep(0.0, 0.22, t));
  hue = mix(vec3(dot(hue, vec3(0.30, 0.50, 0.20))), hue, 0.80);
  float fall = exp(-x * x / 0.030) * (1.0 - smoothstep(0.22, 0.30, x));
  return hue * fall + vec3(0.95, 0.98, 1.0) * exp(-x * x / 0.0016);
}

void main() {
  vec3 view = normalize(eye - point);
  vec3 n = normalize(outward);
  vec3 u = normalize(axisU);
  vec3 v = normalize(axisV);
  vec2 bump = vec2(0.0);
#ifdef HAS_RELIEF
  bump = texture2D(relief, st).rg * 2.0 - 1.0;
#endif
  vec3 face = normalize(n + 0.06 * (u * bump.x - v * bump.y));
  float facing = clamp(dot(n, view), 0.0, 1.0);

  // Matte laminate: no mirror image, only a wide sheen that follows the dome and the rolled edge.
  vec3 key = normalize(vec3(-0.46, 0.62, -0.64));
  float lit = dot(face, key);
  vec3 print = pow(texture2D(artwork, st).rgb, vec3(2.2));
  vec3 color = print * mix(0.50, 1.06, smoothstep(-0.35, 0.95, lit));
  vec3 middle = normalize(key + view);
  float sheen = 0.050 * pow(max(dot(face, middle), 0.0), 9.0);
  // The rolled edge turns away fast: it darkens, then catches one thin line of the lamp.
  float curl = 1.0 - smoothstep(0.50, 0.965, facing);
  color *= 1.0 - 0.42 * curl * (1.0 - 0.55 * clamp(lit, 0.0, 1.0));
  float rim = curl * (0.60 * pow(max(dot(n, normalize(vec3(-0.62, 0.66, -0.42))), 0.0), 20.0) + 0.20 * pow(max(dot(n, normalize(vec3(0.70, -0.52, -0.48))), 0.0), 26.0));

#ifdef HAS_INK
  float film = 1.0 - texture2D(ink, st).r;
  vec2 facets = texture2D(pattern, st * 4.0).rg - 0.5;
  vec2 tilt = vec2(dot(u, view), dot(v, view));
  float order = dot(st - 0.5, vec2(1.18, 0.42)) + dot(tilt, vec2(1.55, -0.95)) + dot(facets, vec2(0.012, 0.008));
  float a = fract(order + 0.5) - 0.5;
  float b = fract(order * 0.83 + 0.27 + 0.10 * st.y) - 0.5;
  vec3 light = (pillar(a) + 0.42 * pillar(b)) * (1.0 + 0.55 * facets.x);
  float flash = smoothstep(0.985, 1.0, cos(43.0 * facets.x + 9.0 * tilt.x + 7.0 * tilt.y));
  vec3 filmColor = color * 0.80 + light * (0.20 + 0.66 * print) * 0.78 + flash * 0.20 * (0.25 + light);
  color = mix(color, filmColor, film);
#endif
  color += (sheen + rim) * (1.0 - color);

#ifdef HAS_FOIL
  float stamp = texture2D(foil, st).r;
  vec2 bevel = edgeSlope(foil, 0.00165);
  vec3 metalNormal = normalize(face - 0.17 * (u * bevel.x + v * bevel.y));
  vec3 mirror = reflect(-view, metalNormal);
  float strip = dot(mirror.xy, vec2(0.86, 0.51)) + dot(st - 0.5, vec2(1.06, 0.63));
  float glow = 0.33 + 0.25 * sin(6.0 * strip + 0.9) + 0.10 * sin(11.0 * mirror.y - 2.0 * strip);
  glow += 0.84 * lamp(strip, -0.24, 0.075, 0.060);
  glow += 0.80 * lamp(strip, 0.34, 0.050, 0.045);
  glow += 0.66 * lamp(strip, 0.86, 0.090, 0.070);
  glow += 0.66 * lamp(strip, -0.84, 0.090, 0.070);
  glow += 0.55 * dot(bevel, vec2(0.65, 0.76));
  vec3 metal = metalRamp(clamp(glow, 0.0, 1.0)) * mix(0.55, 1.0, smoothstep(0.05, 0.75, facing));
  // Only holographic silver splits the reflected light across the full foil.
  if (holo > 0.0) {
    vec3 phase = strip * 1.35 + vec3(0.0, 0.333, 0.667);
    vec3 iridescence = 0.5 + 0.5 * cos(6.2831853 * phase);
    metal *= mix(vec3(1.0), 0.08 + 1.65 * iridescence * iridescence, holo);
  }
  float shadow = texture2D(foil, st - vec2(0.0014, 0.0030)).r;
  color = mix(color * (1.0 - 0.55 * shadow), metal, stamp);
#endif

#ifdef HAS_VARNISH
  // A clear raised coat: it deepens the ink below and mirrors the lamps with a hard edge.
  float coat = texture2D(varnish, st).r;
  vec2 lip = edgeSlope(varnish, 0.0034);
  vec3 reflection = reflect(-view, n);
  float across = dot(reflection.xy, vec2(0.91, -0.42)) + 0.34 * dot(st - 0.5, vec2(0.91, 0.42));
  float shine = 0.50 * lamp(across, -0.15, 0.046, 0.010);
  shine += 0.40 * lamp(across, -0.066, 0.012, 0.006);
  shine += 0.40 * lamp(across, 0.19, 0.026, 0.008);
  shine += 0.44 * lamp(across, 0.66, 0.046, 0.012);
  shine += 0.44 * lamp(across, -0.70, 0.046, 0.012);
  shine += 0.10 * smoothstep(-0.25, 0.55, reflection.y);
  vec3 wet = color * (0.58 + 0.42 * color);
  wet = max(mix(vec3(dot(wet, vec3(0.30, 0.59, 0.11))), wet, 1.22), 0.0);
  wet *= 1.0 - 0.22 * clamp(-dot(lip, vec2(0.6, 0.8)), 0.0, 1.0);
  shine += 0.16 * clamp(dot(lip, vec2(0.6, 0.8)), 0.0, 1.0);
  color = mix(color, wet + (1.0 - wet) * min(shine, 1.0) * vec3(0.84, 0.90, 0.94), coat);
#endif
  gl_FragColor = vec4(linearOutput > 0.5 ? color : pow(color, vec3(1.0 / 2.2)), 1.0);
}
`;
