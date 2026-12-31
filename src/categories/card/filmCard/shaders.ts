export const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
uniform vec2 halfThickness;
varying vec2 printUV;
varying vec3 worldPosition;
varying vec3 worldNormal;
varying float reverseSide;
varying vec2 relief;

void main() {
  // Shared print coordinates keep the white underprint aligned when the card flips.
  reverseSide = step(position.z, 0.0);
  printUV = uv;
  relief = vec2((halfThickness.x - abs(position.z)) / (halfThickness.x - halfThickness.y), 1.0 - abs(normal.z));
  worldPosition = (world * vec4(position, 1.0)).xyz;
  worldNormal = normalize(mat3(world) * normal);
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

export const fragmentSource = `
precision highp float;
uniform sampler2D portrait;
uniform sampler2D frameMask;
uniform vec4 aperture;
uniform vec4 apertureRadii;
uniform vec2 cornerRadiusUV;
uniform vec3 cameraPosition;
uniform float outputLinear;
varying vec2 printUV;
varying vec3 worldPosition;
varying vec3 worldNormal;
varying float reverseSide;
varying vec2 relief;

vec3 linearColor(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

float grain(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

// Interpolate the grain to avoid flicker as the card turns.
float frostGrain(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  return mix(mix(grain(cell), grain(cell + vec2(1.0, 0.0)), f.x),
             mix(grain(cell + vec2(0.0, 1.0)), grain(cell + 1.0), f.x), f.y) - 0.5;
}

void main() {
  vec2 px = printUV * vec2(640.0, 1000.0);
  vec2 opening = aperture.zw;
  vec2 local = px - aperture.xy;
  vec2 gap = min(local, opening - local);
  float distanceToLip = min(gap.x, gap.y);
  // Follow the curved lip so the shadow does not leave a square seam.
  vec2 offset = local - opening * 0.5;
  float radius = offset.y < 0.0
    ? (offset.x < 0.0 ? apertureRadii.x : apertureRadii.y)
    : (offset.x < 0.0 ? apertureRadii.w : apertureRadii.z);
  if (radius > 0.0 && max(gap.x, gap.y) < radius) {
    distanceToLip = radius - length(vec2(radius) - gap);
  }
  vec4 mask = texture2D(frameMask, printUV);
  vec3 V = normalize(cameraPosition - worldPosition);
  vec3 N = normalize(worldNormal);
  vec3 R = reflect(-V, N);
  float facing = min(abs(dot(V, N)), 1.0);
  float fresnel = pow(1.0 - facing, 5.0);
  vec3 key = normalize(vec3(-0.32, 0.42, -1.0));
  float light = max(dot(R, key), 0.0);
  float strip = dot(R, normalize(vec3(1.0, 0.38, 0.24)));
  vec3 color;
  float alpha = 1.0;
  float gloss = 0.0;
  if (relief.y > 0.5) {
    // Only the lit wall brightens, fading towards the film.
    float wall = 0.38 + 0.43 * max(dot(N, key), 0.0);
    color = vec3(0.94, 0.91, 1.0) * wall * (1.0 - 0.73 * relief.x);
  } else if (relief.x < 0.5) {
    float speck = grain(floor(px * 0.9));
    float softbox = pow(light, 46.0);
    float glint = exp(-100.0 * strip * strip);
    gloss = 0.006 + 0.19 * softbox + 0.06 * glint + 0.29 * fresnel;
    color = vec3(0.925, 0.907, 0.875) * (0.98 + 0.04 * speck);
    color = mix(color, vec3(0.013, 0.136, 0.145), mask.r * (1.0 - reverseSide));
    color = mix(color, vec3(0.52, 0.115, 0.182), mask.g * (1.0 - reverseSide));
    color += (0.22 * softbox + 0.11 * glint) * pow(speck, 3.0);
    vec2 margin = 0.5 - abs(printUV - 0.5);
    float bevel = length(max((cornerRadiusUV - margin) / max(cornerRadiusUV, vec2(0.00001)), 0.0));
    color += smoothstep(0.88, 1.0, bevel) * (0.05 + 0.13 * glint + 0.08 * R.y);
    color += smoothstep(-2.3, -1.0, distanceToLip) * (0.035 + 0.08 * glint);
  } else {
    // The white ink mask aligns with the artwork after trimming the left and bottom bleed.
    vec2 artUV = mix(vec2(0.04, 0.0), vec2(1.0, 0.94), local / opening);
    vec4 art = texture2D(portrait, artUV);
    vec3 pigment = linearColor(art.rgb);
    float sticker = smoothstep(0.01, 0.95, art.a);
    // Blend coverage between frost and ink. The white underprint blocks all transmission.
    float whiteInk = mask.b;
    float bare = 1.0 - sticker;
    float frostAlpha = bare * (1.0 - pow(0.85, 1.0 / max(0.48, facing)));
    sticker *= mix(0.50 + 0.04 * (1.0 - facing), 1.0, whiteInk);
    color = vec3(0.045, 0.32, 0.28) * frostAlpha;
    alpha = frostAlpha + sticker;

    float frost = 1.0 + 0.10 * frostGrain(px * 0.82) * smoothstep(0.03, 0.62, facing);
    gloss = 0.022 + 0.07 * pow(light, 5.0) + 0.03 * exp(-8.0 * strip * strip) + 0.08 * fresnel;
    if (reverseSide > 0.5) {
      vec3 underprint = mix(pigment, vec3(0.39, 0.495, 0.56) + 0.38 * pigment, whiteInk);
      color = (color + underprint * (0.88 + 0.12 * max(dot(N, key), 0.0)) * sticker) * frost;
    } else {
      // The glossy highlight spans both the artwork and the frosted film.
      color = color * frost + pigment * sticker;
      float shine = 0.005 + 0.21 * pow(light, 72.0) + 0.085 * exp(-260.0 * strip * strip) + 0.3 * fresnel;
      float reflection = dot(R, normalize(vec3(1.0, -0.46, 0.3)));
      shine = mix(shine, 1.0, 0.72 * exp(-3900.0 * reflection * reflection));
      gloss = mix(gloss * (1.0 - sticker), 1.0, shine);
    }
    float shadow = 0.56 * exp(-0.42 * max(distanceToLip, 0.0));
    color *= 1.0 - shadow;
    alpha = mix(alpha, 1.0, shadow);
  }
  // Apply gloss to premultiplied color so lighting never changes transmission.
  color = mix(color, vec3(alpha), gloss);
  // Shade the seam even when the recessed wall projects to less than a pixel.
  float edgeWidth = max(2.4, 1.15 * fwidth(distanceToLip));
  vec3 edgeColor = vec3(0.176, 0.185, 0.174);
  float seam = (1.0 - relief.y) * (1.0 - smoothstep(0.0, edgeWidth, abs(distanceToLip)));
  color = mix(color, edgeColor, seam);
  alpha = mix(alpha, 1.0, seam);
  #ifdef FILM_WHITE_BACKGROUND
  // Without a linear render target, composite before encoding to sRGB.
  if (outputLinear < 0.5) {
    color += vec3(1.0 - alpha);
    alpha = 1.0;
  }
  #endif
  color /= alpha;
  if (outputLinear < 0.5) {
    color = mix(12.92 * color, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), color));
  }
  gl_FragColor = vec4(color, alpha);
}`;
