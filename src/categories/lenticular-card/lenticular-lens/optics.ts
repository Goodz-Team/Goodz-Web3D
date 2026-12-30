// 长度沿卡宽归一为柱镜周期，参考平面穿过各个谷底。相邻柱镜在掠视时会相互遮挡。
export const cylinderOptics = `
float radiusInPeriods() { return lens.y/lens.x; }
float baseHeight() { return (lens.y-lens.z)/lens.x; }

// 当前柱镜实际可见的投影区间为 [lo,lo+1]。转过切线方向后，区间起点由相邻圆弧的轮廓决定。
float visibleStart(vec2 direction) {
  float r = radiusInPeriods(), b = baseHeight();
  float slope = direction.x/max(0.001, direction.y);
  float shift = min(0.0, 0.5 + abs(slope)*b - r*sqrt(1.0+slope*slope));
  return -0.5 + (abs(slope)>2.0*b ? sign(slope)*shift : 0.0);
}

// 由谷底的投影坐标求射线与圆弧朝向观察者的交点法线。direction 为局部 XZ 方向。
vec2 arcAt(float q, vec2 direction) {
  vec2 unit = normalize(direction);
  vec2 across = vec2(unit.y,-unit.x);
  float d = clamp(dot(vec2(q,baseHeight()),across)/radiusInPeriods(),-1.0,1.0);
  return unit*sqrt(max(0.0,1.0-d*d)) + across*d;
}

float projectArc(vec2 arc, float slope) {
  return radiusInPeriods()*arc.x - slope*(radiusInPeriods()*arc.y-baseHeight());
}

// GGX 在高光中心附近的横截面近似 (1+x²)⁻²。其原函数让亚像素亮丝也能被积分到像素中。
float ggxIntegral(float x) {
  return 0.5 + (atan(x)+x/(1.0+x*x))*0.318309886;
}

float segment(float a, float b, float center, float scale) {
  return max(0.0,ggxIntegral((b-center)/scale)-ggxIntegral((a-center)/scale));
}

float grooveLight(vec3 V, vec3 L, float roughness, vec2 grain, float q, float footprint) {
  if (L.z<=0.001) return 0.0;
  vec3 H = normalize(L+V);
  vec2 peak = H.xz/max(length(H.xz),0.00001);
  float slope = V.x/max(V.z,0.001);
  float lv = visibleStart(V.xz), ll = visibleStart(L.xz);
  // 同时看得见光源和观察者的圆弧。邻柱挡光部分不贡献镜面高光。
  float left = max(arcAt(lv,V.xz).x,arcAt(ll,L.xz).x);
  float right = min(arcAt(lv+1.0,V.xz).x,arcAt(ll+1.0,L.xz).x);
  if (left>=right) return 0.0;
  float a = projectArc(vec2(left,sqrt(max(0.0,1.0-left*left))),slope);
  float b = projectArc(vec2(right,sqrt(max(0.0,1.0-right*right))),slope);
  float tilt = peak.x - grain.x*peak.y;
  vec2 arc = vec2(tilt,sqrt(max(0.0,1.0-tilt*tilt)));
  float center = projectArc(arc,slope);
  float jacobian = radiusInPeriods()*(arc.y+slope*arc.x);
  if (jacobian<=0.0) return 0.0;
  float axial = H.y-grain.y;
  float width = sqrt(roughness*roughness+axial*axial)*jacobian;
  width = clamp(width,0.0001,2.0);
  vec3 N = normalize(vec3(peak.x,grain.y,peak.y));
  float power = specular(N,V,L,roughness)*1.57079633*width;
  float average = segment(a,b,center,width);
  // 每柱不足两个像素时连基频也无法分辨。按完整可见弧的积分保留反光能量。
  float pixels = 1.0/footprint;
  if (pixels<=2.0) return power*average;

  // 每柱约 4 像素时，窄亮丝的二次谐波已贴近采样极限，先只恢复基频。
  // (1+s)exp(-s) 是上述 GGX 截面的归一化基频响应。余弦项的周期均值为零。
  float peakWeight = smoothstep(5.0,9.0,pixels);
  float soft = average;
  if (peakWeight<1.0) {
    float s = 6.2831853*width;
    float contrast = smoothstep(2.0,6.0,pixels)*(1.0+s)*exp(-s);
    soft *= 1.0+contrast*cos(6.2831853*(q-clamp(center,a,b)));
    if (peakWeight==0.0) return power*soft;
  }

  // 近景给亚像素亮丝保留一个像素的最小采样宽度，按展宽前后的积分归一。
  // 放大到足以分辨高光后，直接使用实际 GGX 宽度。
  float w = footprint;
  float scale = max(width,w);
  float x = lv+fract(q-lv)-0.5*w;
  float y = x+w;
  float local = segment(max(x,a),min(y,b),center,scale);
  if (x<lv) local += segment(max(x+1.0,a),b,center,scale);
  if (y>lv+1.0) local += segment(a,min(y-1.0,b),center,scale);
  if (width<w) local *= average/max(segment(a,b,center,scale),0.000001);
  return power*mix(soft,local/w,peakWeight);
}
`;
