export const sampleLighting = `
uniform vec3 keyDirection, violetDirection, keyPower, violetPower, lampPower, lampPosition;
uniform float lampRange;
uniform float transparentHost;
uniform samplerCube environment;
uniform vec3 probeInfo;

vec3 diffuse(vec3 n, vec3 lamp, vec3 energy){
  return vec3(0.24)+energy*max(dot(n,lamp),0.0)+keyPower*max(dot(n,-keyDirection),0.0)
         +violetPower*max(dot(n,-violetDirection),0.0);
}

void sampleLamp(out vec3 lamp, out vec3 energy, out float d2){
  vec3 delta=lampPosition-surface;
  d2=max(dot(delta,delta),0.0001);
  lamp=delta*inversesqrt(d2);
  float fade=d2/(lampRange*lampRange);
  fade=max(0.0,1.0-fade*fade);
  energy=lampPower*(fade*fade/d2);
}

vec4 sceneBackground(){
  return transparentHost>0.5 ? vec4(0.0) : vec4(vec3(0.0021),1.0);
}
`;

export const sampleReflection = `
vec3 apetReflection(vec3 coat,vec3 V,float width,float r,float edge){
  vec3 lamp,energy;
  float d2;
  sampleLamp(lamp,energy,d2);
  vec3 R=reflect(-V,coat);
  vec3 env=textureCube(environment,mix(R,vec3(R.x,R.z,-R.y),probeInfo.y)).rgb;
  env=mix(env,sheetLinear(env),probeInfo.z)*probeInfo.x;
  vec3 shine=env*r
    +energy*specular(coat,V,lamp,sqrt(width*width+0.004/d2))
    +keyPower*specular(coat,V,-keyDirection,width)
    +violetPower*specular(coat,V,-violetDirection,width);
  return shine+edge*vec3(0.19,0.22,0.24)*diffuse(coat,lamp,energy);
}
`;

// 成品的中框独立受光。磨切面以印版边色为主，粗糙高光随灯光和视角移动。
export const printedEdge = `
vec3 printedEdge(vec3 N, vec3 V, vec3 lamp, vec3 energy) {
  const float roughness = 0.55;
  vec3 shine = energy*specular(N,V,lamp,roughness)
    +keyPower*specular(N,V,-keyDirection,roughness)
    +violetPower*specular(N,V,-violetDirection,roughness);
  return cutInk()*diffuse(N,lamp,energy)+shine*0.16;
}
`;

export const paperSurface = `
uniform sampler2D microNormal;
void main(){
  vec3 X=normalize(world[0].xyz), Y=normalize(world[1].xyz), Z=normalize(world[2].xyz);
  vec3 n=normalize(localNormal);
  vec3 N=normalize(n.x*X+n.y*Y+n.z*Z);
  vec3 V=normalize(eye-surface);
  if(dot(N,V)<=0.0) discard;
  vec3 lamp,energy;
  float d2;
  sampleLamp(lamp,energy,d2);
  // 在分支前计算纸面墨条的像素覆盖率，保持倒圆交界处的屏幕导数有效。
  vec3 paper=paperAlbedo(coords);
  if(abs(n.z)<0.999) {
    gl_FragColor=vec4(outputRGB(printedEdge(N,V,lamp,energy)),1.0);
    return;
  }
  vec2 grain=texture2D(microNormal,coords*vec2(0.74,0.74*dimensions.y/dimensions.x)).rg*2.0-1.0;
  vec3 slope=(grain.x*sign(n.z)*X-grain.y*Y)*abs(n.z);
  vec3 matte=normalize(N+0.28*slope);
  vec3 radiance=paper*diffuse(matte,lamp,energy)+energy*specular(matte,V,lamp,0.38)*0.4;
  gl_FragColor=vec4(outputRGB(radiance),1.0);
}
`;
