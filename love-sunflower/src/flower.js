import * as THREE from 'three'
import { STEM_H, GOLDEN, ss, growTime } from './timeline.js'
import { wordVertex, wordFragment } from './shaders.js'

// Lays every sentence onto an invisible sunflower (stem, leaves, bracts, two rings of petals,
// a phyllotaxis seed disc) and packs it all into one instanced geometry: one draw call.
export function buildFlower({ tex, entries }, R) {
  const NL = entries.length
  const order = [...Array(NL).keys()].sort(() => R() - 0.5) // neighbours are always different languages
  let wi = 0
  const word = () => entries[order[wi % NL]]
  const col = (h) => new THREE.Color(h)
  const jitter = (c, k = 0.08) => c.clone().offsetHSL((R() - 0.5) * k * 0.3, (R() - 0.5) * k, (R() - 0.5) * k)

  const A = { part: [], q: [], p: [], tex: [], col: [], tm: [] }
  const push = (part, q, p, e, c, tm) => {
    A.part.push(part); A.q.push(...q); A.p.push(...p); A.tex.push(e.u0, e.v0, e.u1, e.v1)
    A.col.push(c.r, c.g, c.b, R()); A.tm.push(...tm, e.lang)
  }

  // words end to end in rows across a surface whose half width is hw(u)
  function rows(len, hw, h, gap, step, place) {
    let maxHW = 0; for (let u = 0; u <= 1; u += 0.01) maxHW = Math.max(maxHW, hw(u))
    for (let s = -maxHW + h / 2; s <= maxHW - h / 2 + 1e-6; s += step) {
      let u = R() * 0.05, tries = 0
      while (u < 1) {
        const e = word(), du = e.asp * h / len
        if (u + du > 0.995) { if (++tries < 6) { wi++; continue } break }
        if ([u, u + du * 0.5, u + du].every((x) => Math.abs(s) + h / 2 <= hw(x))) { place(u + du / 2, s, du / 2, h / 2, e); wi++; u += du + gap / len }
        else u += 0.015
      }
    }
  }

  // stem: columns of words running up a tapered tube; each lands as the tip passes it
  { const NCOL = 10, h = 0.052, r = 0.08, L = STEM_H * 1.02
    for (let k = 0; k < NCOL; k++) {
      const a = k / NCOL * Math.PI * 2 + R() * 0.2; let u = R() * 0.04
      while (true) {
        const e = word(), du = e.asp * h / L; if (u + du > 0.985) break
        const uc = u + du / 2
        push(0, [uc, a, du / 2, h / 2 / r], [0, 0, 0, 0], e, jitter(col('#3f8a2c').lerp(col('#6fb43f'), R())), [Math.max(R() * 0.3, growTime(uc) - 1.0), 0, 1])
        wi++; u += du + 0.02 / L
      }
    } }

  // leaves: [stem t, angle, length, width]
  for (const [ts, ang, Ll, Wl] of [[0.26, -0.5, 1.45, 0.62], [0.42, 2.5, 1.3, 0.56], [0.6, 0.95, 1.05, 0.46]]) {
    const tg = growTime(ts)
    rows(Ll, (u) => Wl / 2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.85), 0.045, 0.02, 0.052, (uc, s, hu, hs, e) => {
      const mid = 1 - Math.abs(s) / (Wl / 2)
      push(1, [uc, s, hu, hs], [ts, ang, Ll, 0], e, jitter(col('#2f6e22').lerp(col('#7cc24a'), mid * 0.6 + R() * 0.2)), [tg - 0.6 + uc * 1.1 + R() * 0.3, tg + 0.4, tg + 3.4])
    })
  }

  // words on the left half are turned 180° (negative half sizes) so the front view reads left to right
const flip = (a) => (Math.cos(a) < 0 ? -1 : 1)

  // bracts: green sepals behind the head, they hold the bud closed
  for (let k = 0, NB = 24; k < NB; k++) {
    const phi = k / NB * Math.PI * 2 + R() * 0.1, Lb = 0.42 + R() * 0.12, o0 = 7.9 + R() * 0.8
    rows(Lb, (u) => 0.085 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 0.8), 0.034, 0.015, 0.04, (uc, s, hu, hs, e) =>
      push(2, [uc, s, hu * flip(phi), hs * flip(phi)], [phi, 2.05 + R() * 0.2, Lb, -0.09], e, jitter(col('#3d7d27').lerp(col('#8cc24c'), uc * 0.7)), [3.0 + R() * 2.2, o0, o0 + 2.6]))
  }

  // petals: two rings of 21 golden rays, the outer ring opens first
  for (let ring = 0; ring < 2; ring++) for (let k = 0, NR = 21; k < NR; k++) {
    const phi = (k + ring * 0.5) / NR * Math.PI * 2 + (R() - 0.5) * 0.06
    const Lp = (ring ? 1.25 : 1.45) + (R() - 0.5) * 0.14, tilt = (ring ? 1.42 : 1.6) + (R() - 0.5) * 0.12, o0 = 8.6 + ring * 1.3 + R() * 1.3
    rows(Lp, (u) => 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.75), 0.062, 0.02, 0.066, (uc, s, hu, hs, e) => {
      const c = col('#d4560a').lerp(col('#ffa412'), ss(0, 0.35, uc)).lerp(col('#ffd84a'), ss(0.55, 1, uc))
      push(3, [uc, s, hu * flip(phi), hs * flip(phi)], [phi, tilt, Lp, ring ? 0.015 : -0.025], e, jitter(c, 0.1), [4.0 + ring * 0.6 + R() * 2.6, o0, o0 + 2.8])
    })
  }

  // seeds: golden-angle spiral, every seed is one sentence pointing outwards
  const NSEED = 1500, seedStart = A.part.length
  for (let i = 0; i < NSEED; i++) {
    const r = Math.sqrt((i + 0.5) / NSEED), th = i * GOLDEN, e = word(); wi++
    const h = 0.026 + 0.022 * r, w = e.asp * h
    const c = r < 0.22 ? col('#9aae36').lerp(col('#7a5418'), r / 0.22) : r < 0.8 ? col('#7a3a10').lerp(col('#a65a1c'), R()) : col('#e08a1c').lerp(col('#ffb43a'), ss(0.8, 1, r))
    push(4, [0, 0, w / 2 * flip(th), h / 2 * flip(th)], [Math.cos(th) * r, Math.sin(th) * r, th, 0], e, jitter(c, 0.12), [9.3 + r * 4.2 + R() * 0.3, 0, 1])
  }

  const count = A.part.length
  const base = new THREE.PlaneGeometry(1, 1, 6, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv)
  geo.setAttribute('aPart', new THREE.InstancedBufferAttribute(new Float32Array(A.part), 1))
  for (const [k, n] of [['q', 'aQ'], ['p', 'aP'], ['tex', 'aTex'], ['col', 'aCol'], ['tm', 'aTm']]) geo.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(A[k]), 4))
  geo.instanceCount = count

  const uniforms = {
    uTime: { value: 0 }, uDisk: { value: 0.3 }, uSway: { value: new THREE.Vector3() }, uHead: { value: new THREE.Matrix4() },
    uAtlas: { value: tex }, uHi: { value: -1 }, uHiK: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: wordVertex, fragmentShader: wordFragment, side: THREE.DoubleSide, alphaToCoverage: true })
  const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false

  const assemble = new Float32Array(count), langCount = new Array(NL).fill(0)
  for (let i = 0; i < count; i++) { assemble[i] = A.tm[i * 4]; langCount[A.tm[i * 4 + 3]]++ }
  return { mesh, uniforms, count, seedStart, seeds: NSEED, assemble, langCount }
}
