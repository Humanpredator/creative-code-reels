import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, lerp, V, fogUniforms, fogFrag } from '../util.js'

// The cherry tree from code-sakura, in full bloom: recursive branches, bark tubes,
// ~30k blossom sprites and petals drifting down. One function call per tree.
const flowerTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32)
  for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * Math.PI * 2 / 5); const g = x.createLinearGradient(0, 0, 0, -28); g.addColorStop(0, '#c8c8c8'); g.addColorStop(0.45, '#f2f2f2'); g.addColorStop(1, '#ffffff')
    x.fillStyle = g; x.beginPath(); x.moveTo(0, -2); x.bezierCurveTo(-13, -10, -11, -27, -3, -29); x.lineTo(0, -25); x.lineTo(3, -29); x.bezierCurveTo(11, -27, 13, -10, 0, -2); x.fill(); x.restore() }
  x.fillStyle = '#8a8a8a'; x.beginPath(); x.arc(0, 0, 4, 0, 7); x.fill()
  x.fillStyle = '#ffe08a'; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; x.beginPath(); x.arc(Math.cos(a) * 7, Math.sin(a) * 7, 1.2, 0, 7); x.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })()
const petalTex = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 48; const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 48, 0, 0); g.addColorStop(0, '#d8d8d8'); g.addColorStop(1, '#ffffff'); x.fillStyle = g
  x.beginPath(); x.moveTo(16, 46); x.bezierCurveTo(-4, 30, 2, 4, 12, 2); x.lineTo(16, 7); x.lineTo(20, 2); x.bezierCurveTo(30, 4, 36, 30, 16, 46); x.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })()
const barkTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(3)
  x.fillStyle = '#3b2a22'; x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 700; i++) { x.strokeStyle = `rgba(${r() < 0.5 ? '20,12,10' : '95,70,58'},${0.25 + r() * 0.4})`; x.lineWidth = 1 + r() * 2.5
    const xx = r() * 256; x.beginPath(); x.moveTo(xx, r() * 256); x.lineTo(xx + (r() - 0.5) * 8, r() * 256); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.colorSpace = THREE.SRGBColorSpace; return t })()
const PINKS = ['#e8407e', '#ff4f8b', '#ff6f9f', '#ff8fb5', '#ffa6c4', '#ffbcd3', '#ffd2e1', '#ffe4ee', '#f26fa0', '#d9467f'].map((h) => new THREE.Color(h))

export function makeSakura({ seed, scale, position, rotY = 0, pxU, brightness = 0.6 }) {
  const R = rng(seed), group = new THREE.Group()
  group.position.copy(position); group.scale.setScalar(scale); group.rotation.y = rotY

  // ---- grow: each branch splits into 2–3 bent branches until depth 9; the tips become blossoms
  const BR = [], TIPS = []
  function grow(p, d, len, rad, depth) {
    const steps = depth < 2 ? 10 : depth < 5 ? 6 : 3, pts = [p.clone()]
    let cur = p.clone(); const dir = d.clone()
    for (let i = 1; i <= steps; i++) {
      const wig = depth < 2 ? 0.16 : 0.32
      dir.add(V((R() - 0.5) * wig, (R() - 0.5) * wig, (R() - 0.5) * wig))
      if (depth < 2) dir.add(V(Math.sin(i * 0.8 + depth) * 0.17, 0.04, Math.cos(i * 0.6) * 0.1))
      else if (depth < 6) dir.add(V(dir.x, 0, dir.z).normalize().multiplyScalar(0.06)).add(V(0, 0.03, 0))
      else dir.add(V(0, -0.035, 0))
      dir.normalize(); cur = cur.clone().add(dir.clone().multiplyScalar(len / steps)); pts.push(cur)
    }
    BR.push({ pts, r0: rad, r1: rad * 0.68, depth })
    if (depth >= 9 || rad < 0.006) { TIPS.push({ p: cur, depth }); return }
    const n = depth === 0 ? 3 : depth < 3 ? 3 : R() < 0.38 ? 3 : 2
    for (let i = 0; i < n; i++) {
      const axis = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(dir).normalize()
      const nd = dir.clone().applyAxisAngle(axis, (depth === 0 ? 0.55 : 0.42) + R() * 0.45).applyAxisAngle(dir, i * 2.1 + R())
      if (depth < 4) nd.y = Math.max(nd.y, 0.12)
      grow(cur, nd.normalize(), len * (0.7 + R() * 0.12), rad * (0.6 + R() * 0.08), depth + 1)
    }
    if (depth >= 4 && depth < 8 && R() < 0.7) {
      const k = 1 + ((R() * (pts.length - 2)) | 0)
      grow(pts[k], dir.clone().applyAxisAngle(V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), 0.9).normalize(), len * 0.55, rad * 0.45, depth + 2)
    }
  }
  grow(V(0, -0.05, 0), V(0.12, 1, 0.05).normalize(), 1.55, 0.34, 0)

  // ---- wood: thick limbs as merged tubes (one draw call), twigs as lines
  const tubes = BR.filter((b) => b.depth <= 5).map((b) => {
    const curve = new THREE.CatmullRomCurve3(b.pts), seg = b.pts.length * 3, rs = b.depth < 2 ? 10 : 6
    const g = new THREE.TubeGeometry(curve, seg, 1, rs, false), p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i <= seg; i++) { const u = i / seg, r = lerp(b.r0, b.r1, u), c = curve.getPointAt(u)
      for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; p.setXYZ(k, c.x + n.getX(k) * r, c.y + n.getY(k) * r, c.z + n.getZ(k) * r) } }
    g.computeVertexNormals(); return g
  })
  group.add(new THREE.Mesh(mergeGeometries(tubes), new THREE.MeshStandardMaterial({ map: barkTex, color: 0x9a8478, roughness: 0.92 })))
  { const v = []
    for (const b of BR) if (b.depth > 5) for (let i = 1; i < b.pts.length; i++) v.push(b.pts[i - 1].x, b.pts[i - 1].y, b.pts[i - 1].z, b.pts[i].x, b.pts[i].y, b.pts[i].z)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2a1d18, transparent: true, opacity: 0.8 }))) }

  // ---- blossoms
  const BLOS = []
  for (const tp of TIPS) for (let i = 0, n = tp.depth >= 8 ? 3 : 2; i < n; i++) BLOS.push([tp.p.x + (R() - 0.5) * 0.32, tp.p.y + (R() - 0.35) * 0.24, tp.p.z + (R() - 0.5) * 0.32, R()])
  for (const b of BR) if (b.depth >= 6) for (let i = 1; i < b.pts.length; i++) if (R() < 0.3) { const p = b.pts[i]; BLOS.push([p.x + (R() - 0.5) * 0.2, p.y + (R() - 0.5) * 0.16, p.z + (R() - 0.5) * 0.2, R()]) }
  const blosU = { uTime: { value: 0 }, uTex: { value: flowerTex }, uPx: pxU, uScale: { value: scale }, uBright: { value: brightness }, ...fogUniforms }
  { const n = BLOS.length, pos = new Float32Array(n * 3), aR = new Float32Array(n), aC = new Float32Array(n * 3)
    BLOS.forEach((b, i) => { pos.set([b[0], b[1], b[2]], i * 3); aR[i] = b[3]
      const k = ((Math.floor(b[0] * 1.6) * 7 + Math.floor(b[1] * 1.6) * 13 + Math.floor(b[2] * 1.6) * 5 + (R() < 0.35 ? (R() * 4) | 0 : 0)) % PINKS.length + PINKS.length) % PINKS.length
      aC.set([PINKS[k].r, PINKS[k].g, PINKS[k].b], i * 3) })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(aR, 1)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 3))
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: blosU, transparent: true, depthWrite: false,
      vertexShader: `attribute float aR; attribute vec3 aC; uniform float uTime, uPx, uScale; varying vec3 vC; varying float vRot, vFogDepth;
        void main(){ vC = aC; vec3 p = position + vec3(sin(uTime*1.3 + aR*30.)*0.025, 0., cos(uTime*1.1 + aR*20.)*0.025);
          vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv; vFogDepth = -mv.z;
          gl_PointSize = min((0.12 + aR*0.07)*uScale*uPx*0.55/-mv.z, 40.0); vRot = aR*6.283 + uTime*0.2; }`,
      fragmentShader: `uniform sampler2D uTex; uniform float uBright; varying vec3 vC; varying float vRot; ${fogFrag}
        void main(){ vec2 c = gl_PointCoord - 0.5; float s = sin(vRot), co = cos(vRot); c = mat2(co, -s, s, co)*c;
          vec4 t = texture2D(uTex, c + 0.5); if (t.a < 0.05) discard;
          gl_FragColor = vec4(applyFog(t.rgb*vC*uBright), t.a); }` }))
    pts.frustumCulled = false; group.add(pts) }

  // ---- petals falling, and a carpet of fallen ones around the trunk
  const NP = 700, petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.13),
    new THREE.MeshLambertMaterial({ map: petalTex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, depthWrite: false }), NP)
  petals.frustumCulled = false; group.add(petals)
  for (let i = 0; i < NP; i++) petals.setColorAt(i, PINKS[(R() * PINKS.length) | 0].clone().lerp(new THREE.Color(1, 1, 1), 0.25))
  const PD = [...Array(NP)].map(() => { const b = BLOS[(R() * BLOS.length) | 0]; return { x: b[0], y: b[1], z: b[2], o: R() * 7, sp: 0.35 + R() * 0.45, sw: 0.3 + R() * 0.5, ph: R() * 6.28, rx: R() * 3, ry: R() * 3 } })
  { const n = 2400, p = new Float32Array(n * 3), a = new Float32Array(n)
    for (let i = 0; i < n; i++) { const r = Math.sqrt(R()) * 4.8, th = R() * 6.283; p.set([Math.cos(th) * r + 0.6, 0.03, Math.sin(th) * r], i * 3); a[i] = R() }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 1))
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTex: { value: petalTex }, uPx: pxU, uScale: { value: scale }, ...fogUniforms }, transparent: true, depthWrite: false,
      vertexShader: `attribute float aR; uniform float uPx, uScale; varying float vK, vFogDepth;
        void main(){ vK = fract(aR*37.); vec4 mv = modelViewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*mv; vFogDepth = -mv.z; gl_PointSize = min(0.09*uScale*uPx*0.55/-mv.z, 30.0); }`,
      fragmentShader: `uniform sampler2D uTex; varying float vK; ${fogFrag}
        void main(){ vec4 t = texture2D(uTex, gl_PointCoord); if (t.a < 0.1) discard; vec3 pk = mix(vec3(1., .42, .62), vec3(1., .82, .9), vK);
          gl_FragColor = vec4(applyFog(t.rgb*pk*0.3), t.a*0.85); }` }))
    pts.frustumCulled = false; group.add(pts) }

  const dummy = new THREE.Object3D()
  return {
    group, blossoms: BLOS.length,
    update(t) {
      blosU.uTime.value = t
      for (let i = 0; i < NP; i++) { const p = PD[i], fall = (t * p.sp + p.o) % 7, y = p.y - fall
        dummy.position.set(p.x + Math.sin(t * 0.9 + p.ph) * p.sw + fall * 0.55, Math.max(0.05, y), p.z + Math.cos(t * 0.7 + p.ph) * p.sw * 0.6)
        dummy.rotation.set(p.rx + t * 2.1 * p.sp, p.ry + t * 1.4, t * 1.7 + p.ph); dummy.scale.setScalar(y > 0.05 ? 1 : 0)
        dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix) }
      petals.instanceMatrix.needsUpdate = true
    },
  }
}
