export const sheetVertex = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec3 localPosition;
varying vec3 localNormal;
varying vec3 surface;
varying vec2 coords;
void main(){
  localPosition = position;
  localNormal = normal;
  coords = uv;
  surface = (world * vec4(position, 1.0)).xyz;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`;

export const sheetCommon = `
precision highp float;
uniform mat4 world;
uniform vec3 eye;
uniform float ior, outputLinear;
uniform vec4 dimensions; // 宽、高、外圆角、厚度，单位 mm
varying vec3 localPosition;
varying vec3 localNormal;
varying vec3 surface;
varying vec2 coords;

vec3 sheetLinear(vec3 c){
  return mix(c/12.92, pow((c+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),c));
}

vec3 outputRGB(vec3 c){
  c=max(vec3(0.0),c);
  float peak=max(max(c.r,c.g),c.b);
  if(peak>0.78) c*=(1.0-0.0484/(peak-0.56))/peak;
  if(outputLinear>0.5) return c;
  return mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));
}

// 无偏振光，空气进入透明介质。两平行表面在相反方向具有相同的反射率。
float interfaceR(float cosine){
  float a=clamp(cosine,0.0,1.0);
  float b=sqrt(1.0-(1.0-a*a)/(ior*ior));
  float s=(a-ior*b)/(a+ior*b);
  float p=(ior*a-b)/(ior*a+b);
  return 0.5*(s*s+p*p);
}

float specular(vec3 N, vec3 V, vec3 L, float width){
  vec3 H=normalize(L+V);
  float nv=max(dot(N,V),0.001), nl=max(dot(N,L),0.0);
  float nh=max(dot(N,H),0.0);
  float a2=width*width;
  float d=nh*nh*(a2-1.0)+1.0;
  float smith=0.5/max(0.0001,nv*sqrt(nl*nl*(1.0-a2)+a2)+nl*sqrt(nv*nv*(1.0-a2)+a2));
  return nl*interfaceR(dot(H,V))*a2*smith/(d*d);
}

float outline(vec2 p){
  vec2 q=abs(p)-0.5*dimensions.xy+dimensions.z;
  return length(max(vec2(0.0),q))+min(max(q.x,q.y),0.0)-dimensions.z;
}

`;

// 未提供场景反射时使用中性的半球环境光。
export const defaultReflection = `
vec3 apetReflection(vec3 N,vec3 V,float width,float r,float edge){
  float up=0.5+0.5*reflect(-V,N).y*(1.0-width);
  vec3 ambient=mix(vec3(0.025,0.034,0.046),vec3(0.26,0.31,0.37),up);
  return ambient*r+vec3(0.20,0.23,0.26)*edge;
}
`;

export const clearBackground = `
vec4 apetBackground(vec3 at,vec3 ray){
  return vec4(0.0);
}
`;

// 环境函数只负责反射照明和出射后的取样。片内折射、吸收和双界面菲涅耳在此统一处理。
export const sheetOutput = `
vec4 sheetColor(vec3 shine, float t, vec4 behind) {
  if(behind.a>0.5){
    return vec4(outputRGB(shine+t*behind.rgb),1.0);
  }else{
    // 没有片后采样时保留宿主透明度。亮灯反射需要额外覆盖率才能在网页上显示。
    vec3 color=outputRGB(shine);
    float peak=min(1.0,max(color.r,max(color.g,color.b)));
    // 后处理在线性空间时，覆盖率需先转回显示空间，避免预乘后亮丝被裁到背景亮度。
    float alpha=max(1.0-t,outputLinear>0.5 ? pow(peak,1.0/2.2) : peak);
    float weight=outputLinear>0.5 ? pow(alpha,2.2) : alpha;
    return vec4(min(vec3(1.0),color/max(weight,0.0001)),alpha);
  }
}
`;

export const apetFragment = `
${sheetOutput}
uniform vec4 finish; // 正面与磨切边粗糙度、微法线强度、吸收系数
uniform float bevel;
#ifdef SHEET_NORMAL
uniform sampler2D microNormal;
#else
// 微小的表面起伏只扰动反射方向。没有贴图时按片材局部坐标生成，两面各自固定。
float speckle(vec2 p){
  vec3 h=fract(p.xyx*vec3(0.1031,0.1030,0.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float ripple(vec2 p){
  vec2 a=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(speckle(a),speckle(a+vec2(1,0)),f.x),
             mix(speckle(a+vec2(0,1)),speckle(a+vec2(1,1)),f.x),f.y)-0.5;
}
#endif
void main(){
  vec3 X=normalize(world[0].xyz),Y=normalize(world[1].xyz),Z=normalize(world[2].xyz);
  vec3 n=normalize(localNormal);
  vec3 N=normalize(n.x*X+n.y*Y+n.z*Z);
  vec3 V=normalize(eye-surface);
  if(dot(N,V)<=0.0) discard;
  float edge=1.0-smoothstep(0.35,0.999,abs(n.z));
  float border=outline(localPosition.xy);
  float pixel=0.16;
#if __VERSION__ >= 300
  pixel=max(length(vec2(dFdx(border),dFdy(border))),0.0001);
#endif
#ifdef SHEET_NORMAL
  vec2 grain=texture2D(microNormal,coords*vec2(0.74,0.74*dimensions.y/dimensions.x)).rg*2.0-1.0;
#else
  vec2 point=localPosition.xy+sign(n.z)*vec2(10.0,4.0);
  vec2 grain=0.095*vec2(ripple(point*0.31),ripple(point.yx*0.31));
  grain+=0.052*vec2(ripple(point*4.7),ripple(point.yx*4.7));
#endif
  vec3 coat=normalize(N+finish.z*(grain.x*X-grain.y*Y)*abs(n.z));
  vec3 ray=-vec3(dot(V,X),dot(V,Y),dot(V,Z));
  vec3 inside=refract(ray,n,1.0/ior);
  // 正、反两面都沿实际厚度到达另一平面。平行平片出射方向与入射方向相同。
  float path=dimensions.w/max(0.01,abs(inside.z));
  vec3 at=localPosition+inside*path;
  float exitBorder=outline(at.xy);
  // 屏幕上倒圆常比一个像素更细。按轮廓的像素足迹，估计磨切边在片元内的覆盖率。
  float rim=1.0-smoothstep(0.0,1.45*pixel,max(0.0,-border-bevel));
  float cut=smoothstep(-0.5*pixel,0.5*pixel,exitBorder);
  float coverage=max(rim*min(1.0,bevel/pixel),cut);
  if(edge>0.0 || exitBorder>0.0){
    at=localPosition;
    path=dimensions.w;
  }
  edge=max(edge,coverage);
  float f=interfaceR(dot(N,V));
  float absorb=exp(-finish.w*path);
  // 求和内部多次反射。吸收为零时 R+T=1。
  float t=(1.0-f)*(1.0-f)*absorb/max(0.000001,1.0-f*f*absorb*absorb);
  float r=f+f*absorb*t;
  vec3 shine=apetReflection(coat,V,mix(finish.x,finish.y,edge),r,edge);
  vec4 behind=apetBackground(at,ray);
  t*=1.0-0.78*edge;
  gl_FragColor=sheetColor(shine,t,behind);
}
`;
