import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import type { Plate } from "./catalog";

const vertexSource = `
precision highp float;
attribute vec3 position, normal;
attribute vec2 uv;
uniform mat4 world, worldViewProjection;
varying vec3 local, point, side;
varying vec2 edge;
void main() {
  local = position;
  point = (world * vec4(position, 1.)).xyz;
  side = mat3(world) * normal;
  edge = uv;
  gl_Position = worldViewProjection * vec4(position, 1.);
}`;

// In stand coordinates all plates are parallel. Intersect the light ray with
// each other print plane, using the alpha mip chain to soften distant shadows.
export function acrylicMaterial(scene: Scene, plates: Plate[], textures: Texture[], receiver: number) {
  const base = receiver === plates.length;
  const maps = plates.map((_, i) => `ink${i}`);
  const fragmentSource = `
precision highp float;
varying vec3 local, point, side;
varying vec2 edge;
uniform vec3 eye, light;
uniform vec2 baseSize;
uniform vec4 rect[4], depth;
uniform sampler2D baseInk;
${maps.map(map => `uniform sampler2D ${map};`).join("\n")}

vec2 imageUV(vec2 p, int i) {
  return p * rect[i].xy + rect[i].zw;
}
bool inside(vec2 p) {
  return all(greaterThanEqual(p, vec2(0.))) && all(lessThanEqual(p, vec2(1.)));
}
float coverage(vec3 p, int i, sampler2D ink) {
  if (abs(light.z) < .02) return 0.;
  float distanceToPrint = (depth[i] - p.z) / light.z;
  // Sample before clipping so adjacent fragments agree on the mip level.
  vec2 uv = imageUV(p.xy + distanceToPrint * light.xy, i);
  float blur = min(log2(1. + max(0., distanceToPrint) * .018), 3.5);
  float alpha = texture2D(ink, uv, blur).a;
  return distanceToPrint > 0. && inside(uv) ? alpha : 0.;
}
void main() {
  vec3 v = normalize(eye - point);
  if (edge.y > .2 && edge.y < .8) {
    float lit = .5 + .5 * dot(normalize(side.xy), normalize(vec2(-.5, .86)));
    vec3 rimColor = mix(vec3(.50, .64, .76), vec3(.97, .99, 1.), smoothstep(.25, .8, lit));
    gl_FragColor = vec4(rimColor, .82 * (1. - smoothstep(.55, 1., edge.x)));
    return;
  }
  if (edge.y > .5) {
    vec3 n = normalize(side);
    vec3 r = reflect(-v, n);
    float lip = smoothstep(.33, .47, abs(edge.x - .5));
    float flash = pow(abs(dot(r, normalize(vec3(-.55, .72, -.4)))), 8.);
    float gleam = .5 + .5 * sin(6. * r.y + 3. * r.x + .003 * point.y);
    float band = smoothstep(.32, .89, gleam + flash);
    vec3 glass = mix(vec3(.16, .35, .48), vec3(.78, .92, 1.), band);
    float line = smoothstep(.38, .45, abs(edge.x - .5));
    float glint = exp(-95. * pow(abs(edge.x - .23), 2.)) * band;
    glass = mix(glass, vec3(.97, .995, 1.), glint);
    glass = mix(glass, vec3(1.), line * (.52 + .48 * band));
    gl_FragColor = vec4(glass, .29 + .14 * band + lip * (.29 + .25 * band) + .36 * glint);
    return;
  }
  ${base ? `
  vec3 p = local;
  vec4 ink = texture2D(baseInk, local.xz / baseSize + .5);
  ` : `
  vec3 p = local + vec3(0., 0., depth[${receiver}]);
  vec2 uv = imageUV(p.xy, ${receiver});
  vec4 ink = texture2D(ink${receiver}, uv);
  if (!inside(uv)) ink = vec4(0.);
  `}
  float shade = 0.;
  ${maps.map((map, i) => i === receiver ? "" : `shade = max(shade, coverage(p, ${i}, ${map}));`).join("\n")}
  float diffuse = .98 + .035 * abs(light.z);
  vec3 printColor = ink.rgb * diffuse * (1. - .21 * shade);
  float film = ${base ? ".21" : ".055"} + .14 * shade;
  vec3 tint = mix(vec3(.84, .94, 1.), vec3(.34, .42, .55), shade);
  float alpha = ink.a + film * (1. - ink.a);
  gl_FragColor = vec4((ink.a * printColor + (1. - ink.a) * film * tint) / alpha, alpha);
}`;
  const material = new ShaderMaterial("cut-acrylic", scene, { vertexSource, fragmentSource }, {
    attributes: ["position", "normal", "uv"],
    uniforms: ["world", "worldViewProjection", "eye", "light", "baseSize", "rect", "depth"],
    samplers: [...maps, "baseInk"],
    needAlphaBlending: true
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  const rect = new Array(16).fill(0);
  const depth = new Array(4).fill(0);
  plates.forEach(({ size: [w, h], scale, centerX, ground, z }, i) => {
    material.setTexture(maps[i], textures[i]);
    rect.splice(i * 4, 4, 1 / (w * scale), -1 / (h * scale), centerX / w, ground / h);
    depth[i] = -z;
  });
  material.setTexture("baseInk", textures[plates.length]);
  material.setArray4("rect", rect);
  material.setArray4("depth", depth);
  return material;
}
