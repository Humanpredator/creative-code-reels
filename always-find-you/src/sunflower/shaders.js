import { fogFrag } from '../util.js'

export const STEM_H = 4.2

// part: 0 stem · 1 leaf · 2 bract · 3 petal · 4 seed
// aQ = (u centre, s centre, half length, half height) on the part's surface (negative = turned 180°)
// aP = part parameters · aTex = atlas rect · aCol = rgb + random · aTm = (land, open start, open end, -)
export const nameVertex = /* glsl */ `
  uniform float uTime, uDisk, uGlow; uniform vec3 uSway; uniform mat4 uHead;
  attribute float aPart; attribute vec4 aQ, aP, aTex, aCol, aTm;
  varying vec2 vUv; varying vec4 vTex; varying vec3 vCol; varying float vA, vFly, vFogDepth;
  const float STEM_H = ${STEM_H.toFixed(2)};
  vec3 stemC(float t){ return vec3(0.10*sin(t*3.0), STEM_H*t, 0.30*t*t) + uSway*t*t; }
  vec3 stemT(float t){ return normalize(vec3(0.30*cos(t*3.0), STEM_H, 0.6*t) + uSway*2.0*t); }

  vec3 surf(float u, float s, float o){
    if (aPart < 0.5) {
      vec3 T = stemT(u), N1 = normalize(cross(T, vec3(0.,0.,1.))), N2 = cross(N1, T);
      return stemC(u) + mix(0.095, 0.065, u)*(cos(s)*N1 + sin(s)*N2);
    }
    if (aPart < 1.5) {
      vec3 B = stemC(aP.x), Y = vec3(0.,1.,0.), O = vec3(cos(aP.y), 0., sin(aP.y));
      vec3 S = normalize(cross(Y, O));
      float el = mix(1.45, 0.5, o), L = aP.z*mix(0.3, 1.0, o);
      vec3 d = O*cos(el) + Y*sin(el), n = normalize(cross(d, S));
      float fold = mix(1.25, 0.18, o);
      return B + d*L*u - Y*0.55*o*L*u*u + S*s*cos(fold) + n*abs(s)*sin(fold);
    }
    vec3 lp;
    if (aPart < 3.5) {
      float phi = aP.x, isB = step(aPart, 2.5);
      vec3 e = vec3(cos(phi), sin(phi), 0.), b = vec3(-sin(phi), cos(phi), 0.), z = vec3(0.,0.,1.);
      float tilt0 = mix(0.2, 0.38, isB), tm = mix(tilt0, aP.y, o) + mix(-0.5, 0.14, o)*u*0.5;
      vec3 d = e*sin(tm) + z*cos(tm), n = normalize(cross(d, b));
      float L = aP.z*mix(0.45, 1.0, o);
      lp = uDisk*mix(0.97, 0.88, isB)*e + d*L*u + b*s*mix(0.6, 1.0, o) + n*(1.3*s*s) + vec3(0.,0.,aP.w);
    } else {
      vec2 c = aP.xy*uDisk; float k = uDisk/0.75, ca = cos(aP.z), sa = sin(aP.z);
      vec2 q = c + (vec2(ca, sa)*u + vec2(-sa, ca)*s)*k;
      lp = vec3(q, 0.16*k*(1.0 - dot(aP.xy, aP.xy)) + 0.03);
    }
    return (uHead*vec4(lp, 1.)).xyz;
  }

  void main(){
    float a = smoothstep(aTm.x, aTm.x + 1.4, uTime);
    vUv = uv; vTex = aTex; vA = a;
    if (a <= 0.001) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float o = (aPart < 0.5 || aPart > 3.5) ? 1.0 : smoothstep(aTm.y, aTm.z, uTime);
    float u = aQ.x + position.x*2.0*aQ.z, s = aQ.y + position.y*2.0*aQ.w;
    vec3 p = surf(u, s, o);
    vec3 N = normalize(cross(surf(u + 0.002, s, o) - p, surf(u, s + 0.002, o) - p) + 1e-6);
    float k = 1.0 - a, r = aCol.w;     // letters drift in like fireflies
    vec3 dir = normalize(vec3(sin(r*91.7), 0.35 + cos(r*53.1)*0.6, cos(r*37.3)) + 1e-4);
    p += (dir*(2.0 + 3.0*fract(r*13.7)) + vec3(sin(uTime*1.3 + r*20.0), 0.4, cos(uTime*1.1 + r*30.0)))*k*k*k;
    vFly = k;
    vec4 wp = modelMatrix*vec4(p, 1.), mv = viewMatrix*wp;
    gl_Position = projectionMatrix*mv; vFogDepth = -mv.z;
    vec3 Nw = normalize(mat3(modelMatrix)*N), Vd = normalize(cameraPosition - wp.xyz);
    vec3 Lm = normalize(vec3(-0.28, 0.2, -0.94));                     // the moon, behind
    float diff = abs(dot(Nw, Lm)), front = abs(dot(Nw, Vd)), rim = pow(1.0 - front, 3.0);
    // before she is found: moonlit like everyone else. After: she glows from within.
    vec3 moon = aCol.rgb*vec3(0.5, 0.6, 0.95)*(0.08 + 0.25*diff) + vec3(0.45, 0.55, 0.9)*rim*0.2*aCol.rgb;
    vec3 warm = aCol.rgb*(0.7 + 0.35*front) + aCol.rgb*rim*0.9;
    vCol = mix(moon, warm, uGlow);
  }`

export const nameFragment = /* glsl */ `
  uniform sampler2D uAtlas; uniform float uGlow;
  varying vec2 vUv; varying vec4 vTex; varying vec3 vCol; varying float vA, vFly;
  ${fogFrag}
  void main(){
    vec2 st = mix(vTex.xy, vTex.zw, vUv);
    float m = texture2D(uAtlas, st).a*(0.35 + 0.65*vA);
    // far away a word is only a few pixels: let it melt into solid colour instead of vanishing
    float far = clamp((length(fwidth(st))*1024.0 - 1.5)/5.0, 0.0, 1.0);
    float alpha = smoothstep(mix(0.3, 0.03, far), mix(0.55, 0.2, far), m);
    if (alpha < 0.02) discard;
    vec3 c = mix(vCol, vec3(1.0, 0.82, 0.45)*1.8, smoothstep(0.05, 0.6, vFly));
    c = mix(applyFog(c), c, 0.6*uGlow);   // once she glows, the fog can't hide her
    gl_FragColor = vec4(c, alpha);
  }`
