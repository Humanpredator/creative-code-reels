import * as THREE from 'three'

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
export const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const GOLDEN = Math.PI * (3 - Math.sqrt(5)) // 137.5°

// a low moon, just left of the way the camera looks at her: it sits behind her face when we find her
export const MOON_DIR = V(-0.28, 0.2, -0.94).normalize()
export const MOON_COLOR = new THREE.Color('#b8c8ff')

// one night fog shared by the built-in materials (scene.fog) and every custom shader
export const FOG_COLOR = new THREE.Color('#0a0f1f')
export const FOG_DENSITY = 0.055
export const fogUniforms = { uFogColor: { value: FOG_COLOR }, uFogDensity: { value: FOG_DENSITY } }
export const fogFrag = /* glsl */ `
  uniform vec3 uFogColor; uniform float uFogDensity; varying float vFogDepth;
  vec3 applyFog(vec3 c){ float f = 1.0 - exp(-uFogDensity*uFogDensity*vFogDepth*vFogDepth); return mix(c, uFogColor, clamp(f, 0.0, 1.0)); }`

// everything that sways shares one clock; uMoonView is the moon direction in view space (set every frame)
export const shared = { uTime: { value: 0 }, uMoonView: { value: new THREE.Vector3(0, 0, -1) } }

// wind sway on `transformed` (aH = 0 at the root, 1 at the top), for instanced built-in materials
export const windGLSL = (amount) => /* glsl */ `
  { vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
    float gust = 0.6 + 0.4*sin(uTime*0.35 + ip.x*0.08);
    float w = (sin(uTime*1.1 + ip.x*0.35 + ip.z*0.2)*0.7 + sin(uTime*2.3 + ip.x*1.7 + ip.z*0.9)*0.3)*gust;
    transformed.x += w*${amount.toFixed(3)}*aH*aH;
    transformed.z += cos(uTime*0.9 + ip.z*0.4 + ip.x*0.3)*${(amount * 0.6).toFixed(3)}*aH*aH; }`

// moonlight on built-in materials: a silver rim on every edge, and thin things (petals, blades)
// glow through when the moon is behind them
export function patchMoon(sh, { rim = 0.45, trans = 0.5 } = {}) {
  sh.uniforms.uMoonView = shared.uMoonView
  sh.fragmentShader = 'uniform vec3 uMoonView; varying float vThin;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 vd = normalize(vViewPosition);
      float edge = pow(1.0 - abs(dot(normal, vd)), 2.5);
      float behind = pow(max(dot(-vd, uMoonView), 0.0), 3.0);
      vec3 mc = vec3(0.6, 0.7, 1.0);
      totalEmissiveRadiance += mc*edge*${rim.toFixed(3)}*(0.25 + 0.75*behind)*(0.4 + 0.6*diffuseColor.rgb);
      totalEmissiveRadiance += diffuseColor.rgb*mc*behind*${trans.toFixed(3)}*vThin; }`)
}

// wind + moonlight for the grass (and anything else that only sways)
export function addWind(material, amount = 0.05, { rim = 0.45, trans = 0.5 } = {}) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime
    sh.vertexShader = 'uniform float uTime; attribute float aH; varying float vThin;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vThin = 1.0;' + windGLSL(amount))
    patchMoon(sh, { rim, trans })
  }
}
