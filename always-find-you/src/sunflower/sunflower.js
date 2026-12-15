import * as THREE from 'three'
import { GOLDEN, ss, lerp, V, fogUniforms } from '../util.js'
import { STEM_H, nameVertex, nameFragment } from './shaders.js'

// Her: a sunflower written only with her name (the technique from love-words-flower / love-sunflower).
// Stem, leaves, bracts, two rings of petals and a golden-angle seed spiral: one draw call.
// Its own clock: 0–8 grows to a closed bud, ~9–14 blooms, then it sways.
export const BUD_REST = 8.6

const GROW0 = 0.3, GROW1 = 6.5
const growAt = (t) => ss(GROW0, GROW1, t)
function growTime(u) { let lo = 0, hi = GROW1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (growAt(m) < u) lo = m; else hi = m } return hi }

export function createSunflower({ tex, entries }, R, { position, scale }) {
  const word = () => entries[(R() * entries.length) | 0]
  const col = (h) => new THREE.Color(h)
  const jitter = (c, k = 0.08) => c.clone().offsetHSL((R() - 0.5) * k * 0.3, (R() - 0.5) * k, (R() - 0.5) * k)
  const flip = (a) => (Math.cos(a) < 0 ? -1 : 1) // left half turned 180° so the front view reads left to right

  const A = { part: [], q: [], p: [], tex: [], col: [], tm: [] }
  const push = (part, q, p, e, c, tm) => {
    A.part.push(part); A.q.push(...q); A.p.push(...p); A.tex.push(e.u0, e.v0, e.u1, e.v1); A.col.push(c.r, c.g, c.b, R()); A.tm.push(...tm, 0)
  }
  function rows(len, hw, h, gap, step, place) {
    let maxHW = 0; for (let u = 0; u <= 1; u += 0.01) maxHW = Math.max(maxHW, hw(u))
    for (let s = -maxHW + h / 2; s <= maxHW - h / 2 + 1e-6; s += step) {
      let u = R() * 0.05, e = word(), tries = 0
      while (u < 1) {
        const du = e.asp * h / len
        if (u + du > 0.995) { if (++tries < 6) { e = word(); continue } break }
        if ([u, u + du * 0.5, u + du].every((x) => Math.abs(s) + h / 2 <= hw(x))) { place(u + du / 2, s, du / 2, h / 2, e); e = word(); u += du + gap / len }
        else u += 0.015
      }
    }
  }

  // stem
  { const NCOL = 10, h = 0.052, r = 0.08, L = STEM_H * 1.02
    for (let k = 0; k < NCOL; k++) {
      const a = k / NCOL * Math.PI * 2 + R() * 0.2; let u = R() * 0.04
      while (true) {
        const e = word(), du = e.asp * h / L; if (u + du > 0.985) break
        const uc = u + du / 2
        push(0, [uc, a, du / 2, h / 2 / r], [0, 0, 0, 0], e, jitter(col('#3f8a2c').lerp(col('#6fb43f'), R())), [Math.max(R() * 0.3, growTime(uc) - 1.0), 0, 1])
        u += du + 0.02 / L
      }
    } }
  // leaves
  for (const [ts, ang, Ll, Wl] of [[0.26, -0.5, 1.45, 0.62], [0.42, 2.5, 1.3, 0.56], [0.6, 0.95, 1.05, 0.46]]) {
    const tg = growTime(ts)
    rows(Ll, (u) => Wl / 2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.85), 0.045, 0.02, 0.052, (uc, s, hu, hs, e) =>
      push(1, [uc, s, hu, hs], [ts, ang, Ll, 0], e, jitter(col('#2f6e22').lerp(col('#7cc24a'), (1 - Math.abs(s) / (Wl / 2)) * 0.6 + R() * 0.2)), [tg - 0.6 + uc * 1.1 + R() * 0.3, tg + 0.4, tg + 3.4]))
  }
  // bracts (hold the bud closed until she is found)
  for (let k = 0, NB = 24; k < NB; k++) {
    const phi = k / NB * Math.PI * 2 + R() * 0.1, Lb = 0.42 + R() * 0.12, o0 = 8.8 + R() * 0.6
    rows(Lb, (u) => 0.085 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 0.8), 0.034, 0.015, 0.04, (uc, s, hu, hs, e) =>
      push(2, [uc, s, hu * flip(phi), hs * flip(phi)], [phi, 2.05 + R() * 0.2, Lb, -0.09], e, jitter(col('#3d7d27').lerp(col('#8cc24c'), uc * 0.7)), [3.0 + R() * 2.2, o0, o0 + 2.6]))
  }
  // petals
  for (let ring = 0; ring < 2; ring++) for (let k = 0, NR = 21; k < NR; k++) {
    const phi = (k + ring * 0.5) / NR * Math.PI * 2 + (R() - 0.5) * 0.06
    const Lp = (ring ? 1.25 : 1.45) + (R() - 0.5) * 0.14, tilt = (ring ? 1.42 : 1.6) + (R() - 0.5) * 0.12, o0 = 9.0 + ring * 1.3 + R() * 1.3
    rows(Lp, (u) => 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.75), 0.062, 0.02, 0.066, (uc, s, hu, hs, e) => {
      const c = col('#d4560a').lerp(col('#ffa412'), ss(0, 0.35, uc)).lerp(col('#ffd84a'), ss(0.55, 1, uc))
      push(3, [uc, s, hu * flip(phi), hs * flip(phi)], [phi, tilt, Lp, ring ? 0.015 : -0.025], e, jitter(c, 0.1), [3.5 + ring * 0.5 + R() * 2.4, o0, o0 + 2.8])
    })
  }
  // seeds: they drift in as the flower opens
  for (let i = 0, NS = 1500; i < NS; i++) {
    const r = Math.sqrt((i + 0.5) / NS), th = i * GOLDEN, e = word()
    const h = 0.026 + 0.022 * r, w = e.asp * h
    const c = r < 0.22 ? col('#9aae36').lerp(col('#7a5418'), r / 0.22) : r < 0.8 ? col('#7a3a10').lerp(col('#a65a1c'), R()) : col('#e08a1c').lerp(col('#ffb43a'), ss(0.8, 1, r))
    push(4, [0, 0, w / 2 * flip(th), h / 2 * flip(th)], [Math.cos(th) * r, Math.sin(th) * r, th, 0], e, jitter(c, 0.12), [9.5 + r * 4.2 + R() * 0.3, 0, 1])
  }

  const base = new THREE.PlaneGeometry(1, 1, 6, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv)
  geo.setAttribute('aPart', new THREE.InstancedBufferAttribute(new Float32Array(A.part), 1))
  for (const [k, n] of [['q', 'aQ'], ['p', 'aP'], ['tex', 'aTex'], ['col', 'aCol'], ['tm', 'aTm']]) geo.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(A[k]), 4))
  geo.instanceCount = A.part.length

  const U = { uTime: { value: 0 }, uDisk: { value: 0.3 }, uGlow: { value: 0 }, uSway: { value: V(0, 0, 0) }, uHead: { value: new THREE.Matrix4() }, uAtlas: { value: tex }, ...fogUniforms }
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: nameVertex, fragmentShader: nameFragment, side: THREE.DoubleSide, alphaToCoverage: true }))
  mesh.frustumCulled = false; mesh.position.copy(position); mesh.scale.setScalar(scale)

  // head pose (must match stemC / stemT in the shader)
  const stemC = (t, sw) => V(0.10 * Math.sin(t * 3), STEM_H * t, 0.30 * t * t).addScaledVector(sw, t * t)
  const stemT = (t, sw) => V(0.30 * Math.cos(t * 3), STEM_H, 0.6 * t).addScaledVector(sw, 2 * t).normalize()
  const FACE = V(0, -0.12, 1).normalize(), sway = V(0, 0, 0), headWorld = V(0, 0, 0)

  // a dark receptacle behind the seeds, so the stem never shows through her face
  const disc = (() => {
    const g = new THREE.RingGeometry(0.0005, 0.76, 48, 6), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)) / 0.75; p.setZ(i, 0.16 * (1 - r * r) + 0.004) }
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0c0603', side: THREE.DoubleSide })); m.matrixAutoUpdate = false; return m
  })()
  const tmp = new THREE.Matrix4(), dark = new THREE.Color('#0c0603'), lit = new THREE.Color('#2a1306')

  return {
    mesh, disc, uniforms: U, headWorld, count: A.part.length,
    // lt = the flower's own clock, glow = 0 moonlit … 1 glowing
    update(lt, glow) {
      U.uTime.value = lt; U.uGlow.value = glow
      const amp = 0.15 + 0.85 * ss(11, 15, lt)
      sway.set(0.16 * Math.sin(lt * 0.8) * amp, 0, 0.08 * Math.sin(lt * 0.6 + 1) * amp); U.uSway.value.copy(sway)
      U.uDisk.value = lerp(0.28, 0.75, ss(8.2, 12.8, lt))
      const grow = Math.max(growAt(lt), 0.02), face = ss(7.4, 11, lt), s = lerp(0.45, 1, ss(4, 12.5, lt))
      const F = stemT(grow, sway).lerp(FACE, face).normalize()
      const X = V(F.z, 0, -F.x); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize()
      const Y = new THREE.Vector3().crossVectors(F, X)
      const hp = stemC(grow, sway).addScaledVector(F, (0.05 + 0.32 * face) * s)
      U.uHead.value.makeBasis(X, Y, F).scale(V(s, s, s)).setPosition(hp)
      mesh.updateMatrixWorld(); headWorld.copy(hp).applyMatrix4(mesh.matrixWorld)
      const k = U.uDisk.value / 0.75
      disc.matrix.copy(mesh.matrixWorld).multiply(U.uHead.value).multiply(tmp.makeScale(k, k, k))
      disc.material.color.copy(dark).lerp(lit, glow)
    },
  }
}
