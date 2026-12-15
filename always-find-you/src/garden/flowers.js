import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { shared, windGLSL, patchMoon } from '../util.js'

// A thousand flowers: roses (the rose-bouquet reds), cosmos, bells and daisies.
// Each kind is one InstancedMesh. Petals are curved surfaces shaped in the vertex shader,
// so every flower can open from a closed bud: each one has its own bloom time (aBloom),
// set by when the camera passes, so the garden opens in a wave around the lens.
const H0 = 0.7 // stem height before the per-flower scale
const OPEN = 2.6 // seconds for one flower to open

// ---------------------------------------------------------------- petal surface (same maths on the CPU and in GLSL)
// u across (-0.5..0.5), v along (0 base .. 1 tip). cup: 0 flat … π/2 upright. cupA: cupped across. curl: tip bends back.
function petalPoint(u, v, len, wid, cup, cupA, curl, k, az, y0) {
  const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(v, k)), 0.6)
  let x = 2 * u * w, y = v * len, z = -cupA * 4 * u * u * w + curl * v * v * len
  const th = Math.PI / 2 - cup, c = Math.cos(th), s = Math.sin(th)
  ;[y, z] = [y * c - z * s, y * s + z * c]
  const ca = Math.cos(az), sa = Math.sin(az)
  return [x * ca + z * sa, y + y0, -x * sa + z * ca]
}
const PETAL_GLSL = /* glsl */ `
  vec3 petalP(float u, float v, float len, float wid, float cup, float cupA, float curl, float k, float az, float y0, out vec3 n){
    float w = wid*pow(sin(3.14159265*pow(clamp(v, 0.0, 1.0), k)), 0.6);
    vec3 p = vec3(2.0*u*w, v*len, -cupA*4.0*u*u*w + curl*v*v*len);
    n = normalize(vec3(4.0*cupA*u, -2.0*curl*v, 1.0));
    float th = 1.5707963 - cup, c = cos(th), s = sin(th);
    p = vec3(p.x, p.y*c - p.z*s, p.y*s + p.z*c); n = vec3(n.x, n.y*c - n.z*s, n.y*s + n.z*c);
    float ca = cos(az), sa = sin(az);
    p = vec3(p.x*ca + p.z*sa, p.y + y0, -p.x*sa + p.z*ca); n = vec3(n.x*ca + n.z*sa, n.y, -n.x*sa + n.z*ca);
    return p; }`

// every part carries the same attribute set; mode: 0 still, 1+delay/4 opens (petals, sepals), 3 centre (grows)
function part(g, { hexBase, hexTip = hexBase, tint, mode = 0, def = [0, 0, 0, 0], shp = [0, 0, 0, 1], az = 0 }) {
  const n = g.attributes.position.count, uv = g.attributes.uv
  const col = new Float32Array(n * 3), cb = new THREE.Color(hexBase), ct = new THREE.Color(hexTip), c = new THREE.Color()
  const pet = new Float32Array(n * 4), d = new Float32Array(n * 4), s = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const v = uv ? uv.getY(i) : 1
    c.copy(cb).lerp(ct, THREE.MathUtils.smoothstep(v, 0, 0.55)).multiplyScalar(0.82 + 0.18 * v); col.set([c.r, c.g, c.b], i * 3)
    pet.set([uv ? uv.getX(i) - 0.5 : 0, v, az, mode], i * 4); d.set(def, i * 4); s.set(shp, i * 4)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aPetal', new THREE.BufferAttribute(new Float32Array(n).fill(tint ? 1 : 0), 1))
  g.setAttribute('aPet', new THREE.BufferAttribute(pet, 4)); g.setAttribute('aDef', new THREE.BufferAttribute(d, 4)); g.setAttribute('aShp', new THREE.BufferAttribute(s, 4))
  return g
}

// a ring of n petals: { len, wid, open (cup when open), closed (cup in the bud), cupA, curl, k, y, delay, base/tip colour }
function ring(n, o) {
  const { len, wid, open, closed = 1.52, cupA = 0.2, curl = 0, k = 0.75, y = H0, delay = 0, offset = 0, base = '#9a9a9a', tip = '#ffffff', tint = true } = o
  const parts = []
  for (let i = 0; i < n; i++) {
    const az = i / n * Math.PI * 2 + offset, g = new THREE.PlaneGeometry(1, 1, 4, 7), p = g.attributes.position, uv = g.attributes.uv
    for (let j = 0; j < p.count; j++) p.setXYZ(j, ...petalPoint(uv.getX(j) - 0.5, uv.getY(j), len, wid, open, cupA, curl, k, az, y))
    parts.push(part(g, { hexBase: base, hexTip: tip, tint, mode: 1 + delay / 4, def: [len, wid, open, y], shp: [closed, cupA, curl, k], az }))
  }
  return parts
}
const sepals = (n = 5, len = 0.05) => ring(n, { len, wid: 0.016, open: -0.45, closed: 1.42, cupA: 0.3, curl: 0.1, k: 0.6, y: H0 - 0.004, base: '#22401c', tip: '#3c6a2c', tint: false })

// a gently bent stem, and leaves that rise, droop at the tip and fold along the midrib
function stem(bend) {
  const g = new THREE.CylinderGeometry(0.0055, 0.009, H0, 6, 8), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const h = p.getY(i) / H0 + 0.5; p.setXYZ(i, p.getX(i) + bend * h * h, h * H0, p.getZ(i)) }
  g.computeVertexNormals(); return part(g, { hexBase: '#203a1a', hexTip: '#2f5226' })
}
function leaf(len, wid, rise, droop, az, y) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 8), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i) - 0.5, v = uv.getY(i), w = wid * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.7)), 0.8)
    let px = 2 * u * w, py = v * len, pz = -0.5 * Math.abs(2 * u) * w + droop * v * v * len
    const th = Math.PI / 2 - rise, c = Math.cos(th), s = Math.sin(th); [py, pz] = [py * c - pz * s, py * s + pz * c]
    const ca = Math.cos(az), sa = Math.sin(az); p.setXYZ(i, px * ca + pz * sa, py + y, -px * sa + pz * ca)
  }
  g.computeVertexNormals(); return part(g, { hexBase: '#1f3a1a', hexTip: '#3a6a2e' })
}
const greens = (bend = 0.02) => [stem(bend), leaf(0.15, 0.03, 0.75, 0.55, 0.3, H0 * 0.28), leaf(0.12, 0.026, 0.85, 0.5, 2.9, H0 * 0.47)]
function centre(r, hex, flat = 0.45) {
  const g = new THREE.SphereGeometry(r, 12, 8); g.scale(1, flat, 1); g.translate(0, H0 + r * 0.15, 0)
  return part(g, { hexBase: hex, mode: 3, def: [0, 0, 0, H0] })
}

function build(parts) {
  const clean = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const g = mergeGeometries(clean), p = g.attributes.position, h = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) h[i] = Math.max(0, p.getY(i)) / H0
  g.setAttribute('aH', new THREE.BufferAttribute(h, 1)); return g
}

const KINDS = {
  rose: { geo: () => build([...greens(0.015), ...sepals(5, 0.055),
      ...ring(5, { len: 0.085, wid: 0.062, open: 0.5, cupA: 0.32, curl: 0.3, k: 0.5, y: H0 + 0.002, base: '#6a5a5a' }),
      ...ring(5, { len: 0.072, wid: 0.056, open: 0.95, cupA: 0.4, curl: 0.16, k: 0.5, y: H0 + 0.005, offset: 0.6, delay: 0.35, base: '#6a5a5a' }),
      ...ring(5, { len: 0.058, wid: 0.05, open: 1.3, cupA: 0.5, curl: 0.05, k: 0.5, y: H0 + 0.008, offset: 1.2, delay: 0.7, base: '#5a4a4a', tip: '#d8d8d8' }),
      ...ring(4, { len: 0.042, wid: 0.045, open: 1.5, closed: 1.56, cupA: 0.6, k: 0.5, y: H0 + 0.01, offset: 0.3, delay: 1.0, base: '#4a3a3a', tip: '#b8b8b8' })]),
    colors: ['#5c0710', '#8a0c19', '#a5122a', '#c21c2c', '#6e0a1a'] },
  cosmos: { geo: () => build([...greens(0.03), ...sepals(8, 0.04),
      ...ring(8, { len: 0.14, wid: 0.058, open: 0.14, cupA: 0.12, curl: -0.04, k: 0.68, base: '#b07090' }), centre(0.026, '#e0a12a')]),
    colors: ['#f29bc4', '#e65c9c', '#fbd3e6', '#ffffff', '#c74a8f'] },
  bell: { geo: () => build([...greens(0.04), ...sepals(5, 0.035),
      ...ring(6, { len: 0.11, wid: 0.05, open: 1.12, cupA: 0.38, curl: 0.38, k: 0.6, base: '#7a7090' })]),
    colors: ['#c9c2ff', '#8f86e8', '#ffffff', '#b9d4ff', '#d9b8f2'] },
  daisy: { geo: () => build([...greens(0.02), ...sepals(10, 0.03),
      ...ring(14, { len: 0.085, wid: 0.017, open: 0.06, cupA: 0.1, k: 0.9, base: '#e8dcb0' }),
      ...ring(12, { len: 0.072, wid: 0.016, open: 0.22, cupA: 0.1, k: 0.9, offset: 0.22, delay: 0.25, base: '#e8dcb0' }), centre(0.022, '#f2c230', 0.6)]),
    colors: ['#ffffff', '#f4f1ea', '#fff6dd'] },
}

function bloomMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime
    sh.vertexShader = `uniform float uTime; attribute float aH, aPetal, aBloom; attribute vec4 aPet, aDef, aShp; varying float vThin;
      ${PETAL_GLSL}\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float bt = uTime - aBloom - max(aPet.w - 1.0, 0.0)*4.0*step(aPet.w, 2.5);
        float op = smoothstep(0.0, ${OPEN.toFixed(1)}, bt); op = op*op*(3.0 - 2.0*op);
        vec3 bloomPos = position;
        if (aPet.w > 0.5 && aPet.w < 2.5) {
          float cup = mix(aShp.x, aDef.z, op);
          bloomPos = petalP(aPet.x, aPet.y, aDef.x*mix(0.55, 1.0, op), aDef.y*mix(0.6, 1.0, op), cup, aShp.y, aShp.z*op, aShp.w, aPet.z, aDef.w, objectNormal);
        } else if (aPet.w > 2.5) {
          bloomPos = (position - vec3(0.0, aDef.w, 0.0))*mix(0.25, 1.0, op) + vec3(0.0, aDef.w, 0.0);
        }
        vThin = aPetal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bloomPos;' + windGLSL(0.06))
      .replace('#include <color_vertex>', `
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor, aPetal);   // only petals take the flower's own colour
        #endif`)
    patchMoon(sh, { rim: 0.22, trans: 0.3 })
  }
  return mat
}

// place ~count flowers in a disc, in drifts of the same kind, never on her or the tree trunks.
// bloomAt(x, z, r) gives each flower the second it starts to open.
export function makeFlowers({ count = 1000, radius = 10.5, avoid = [], R, bloomAt = () => 0 }) {
  const group = new THREE.Group(), names = Object.keys(KINDS), buckets = Object.fromEntries(names.map((n) => [n, []]))
  let made = 0, guard = 0
  while (made < count && guard++ < count * 20) {
    const r = radius * Math.sqrt(R()), a = R() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (avoid.some(([ax, az, ar]) => (x - ax) ** 2 + (z - az) ** 2 < ar * ar)) continue
    const drift = Math.sin(x * 0.45 + 1.3) + Math.cos(z * 0.5 - 0.7) + (R() - 0.5) * 1.2
    const kind = drift > 0.9 ? 'rose' : drift > 0.1 ? 'cosmos' : drift > -0.7 ? 'daisy' : 'bell'
    buckets[kind].push([x, z]); made++
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color()
  for (const name of names) {
    const list = buckets[name]; if (!list.length) continue
    const geo = KINDS[name].geo(), bloom = new Float32Array(list.length)
    const mesh = new THREE.InstancedMesh(geo, bloomMaterial(), list.length)
    list.forEach(([x, z], i) => {
      e.set((R() - 0.5) * 0.25, R() * Math.PI * 2, (R() - 0.5) * 0.25); q.setFromEuler(e)
      const k = 0.75 + R() * 0.7; m.compose(p.set(x, 0, z), q, s.set(k, k, k)); mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c.set(KINDS[name].colors[(R() * KINDS[name].colors.length) | 0]).offsetHSL((R() - 0.5) * 0.02, 0, (R() - 0.5) * 0.08))
      bloom[i] = bloomAt(x, z, R())
    })
    geo.setAttribute('aBloom', new THREE.InstancedBufferAttribute(bloom, 1))
    mesh.frustumCulled = false; group.add(mesh)
  }
  return { group, count: made }
}
