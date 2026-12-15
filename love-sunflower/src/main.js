import './fonts.js'
import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import phrases from './phrases.json'
import { DUR, STEM_H, KEYS, ss, lerp, rng, growAt } from './timeline.js'
import { buildAtlas } from './atlas.js'
import { buildFlower } from './flower.js'
import { createUI } from './ui.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const R = rng(2026)

// ------------------------------------------------------------------ renderer, scene, camera
const canvas = document.getElementById('gl')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000)
const camera = new THREE.PerspectiveCamera(36, 1, 0.03, 200)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true; controls.dampingFactor = 0.08
controls.minDistance = 0.6; controls.maxDistance = 30; controls.maxPolarAngle = Math.PI * 0.56
controls.zoomSpeed = 1.2; controls.target.set(0, 3, 0)

// ------------------------------------------------------------------ the flower (all text)
const atlas = await buildAtlas(phrases, renderer)
const flower = buildFlower(atlas, R)
scene.add(flower.mesh)
const U = flower.uniforms

// ------------------------------------------------------------------ the "scene" look: floor grid, code ring, pollen
{ const g = new THREE.BufferGeometry(), v = []
  for (let i = -24; i <= 24; i++) v.push(i * 0.5, 0, -12, i * 0.5, 0, 12, -12, 0, i * 0.5, 12, 0, i * 0.5)
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  scene.add(new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; void main(){ gl_FragColor = vec4(vec3(1.), 0.045*smoothstep(11.0, 2.0, length(vW.xz))); }` }))) }
const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.23, 128), new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: 0, side: THREE.DoubleSide }))
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; scene.add(ring)
const pollenU = { uTime: U.uTime, uOp: { value: 0 }, uPx: { value: renderer.getPixelRatio() } }
{ const n = 900, p = new Float32Array(n * 3), s = new Float32Array(n)
  for (let i = 0; i < n; i++) { const r = 1 + R() * 4.5, a = R() * 6.283; p.set([Math.cos(a) * r, R() * 6, Math.sin(a) * r], i * 3); s[i] = R() }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: pollenU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uPx; attribute float aS; varying float vS;
      void main(){ vec3 p = position + vec3(sin(uTime*0.4 + aS*40.0)*0.4, mod(uTime*0.12*(0.5+aS), 1.5), cos(uTime*0.3 + aS*23.0)*0.4);
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; vS = aS; gl_PointSize = min((1.5 + 2.5*aS)*uPx*4.0/-mv.z, 12.0*uPx); }`,
    fragmentShader: `uniform float uOp; varying float vS; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
      gl_FragColor = vec4(vec3(1.0, 0.75, 0.3)*smoothstep(0.5, 0.0, d)*uOp*(0.3 + 0.7*vS), 1.); }` }))
  pts.frustumCulled = false; scene.add(pts) }

// ------------------------------------------------------------------ post: MSAA (text edges via alpha-to-coverage), bloom, lens
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 0.62); composer.addPass(bloom)
const lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uCA: { value: 0.006 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uCA; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec3 c = vec3(texture2D(tDiffuse, vUv + d*uCA*r2*2.0).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d*uCA*r2*2.0).b);
      c *= 1.0 - smoothstep(0.1, 0.5, r2)*0.6;                               // vignette
      c += (h(gl_FragCoord.xy + fract(uTime*7.31)*91.0) - 0.5)*0.012;         // film grain
      gl_FragColor = vec4(c, 1.); }` })
composer.addPass(lens); composer.addPass(new OutputPass())

// the flower is centred in the space the languages panel leaves free
function resize() {
  const w = innerWidth, h = innerHeight
  const pw = document.body.classList.contains('panel') && w > 760 ? 300 : 0
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h)
  camera.aspect = (w - pw) / h; camera.setViewOffset(w - pw, h, 0, 0, w, h); camera.updateProjectionMatrix()
}
addEventListener('resize', resize)

// ------------------------------------------------------------------ head pose (must match stemC/stemT in the shader)
const stemC = (t, sw) => V(0.10 * Math.sin(t * 3), STEM_H * t, 0.30 * t * t).addScaledVector(sw, t * t)
const stemT = (t, sw) => V(0.30 * Math.cos(t * 3), STEM_H, 0.6 * t).addScaledVector(sw, 2 * t).normalize()
const FACE = V(0, -0.12, 1).normalize()
function headMatrix(m, grow, face, scale, sw) {
  const F = stemT(grow, sw).lerp(FACE, face).normalize()
  const X = V(F.z, 0, -F.x); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize()
  const Y = new THREE.Vector3().crossVectors(F, X)
  m.makeBasis(X, Y, F).scale(V(scale, scale, scale)).setPosition(stemC(grow, sw).addScaledVector(F, (0.05 + 0.32 * face) * scale))
}

// scripted camera; on narrow (portrait) screens it steps back so the whole flower fits
const look = new THREE.Vector3()
function cameraAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++
  const a = KEYS[i], b = KEYS[i + 1], u = ss(a[0], b[0], t)
  const az = lerp(a[1], b[1], u) * Math.PI / 180, el = lerp(a[2], b[2], u) * Math.PI / 180
  const d = lerp(a[3], b[3], u) * 1.12 * Math.max(1, 1.15 / camera.aspect), ty = lerp(a[4], b[4], u)
  look.set(0, ty, 0)
  camera.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); camera.lookAt(look)
}

// ------------------------------------------------------------------ state + UI
const q = new URLSearchParams(location.search)
const S = { t: q.has('t') ? Number(q.get('t')) : 0, paused: q.has('t'), auto: true, hover: null, picked: null }
const sway = new THREE.Vector3()

const ui = createUI({
  entries: atlas.entries, langCount: flower.langCount,
  onSeek: (t) => { S.t = t },
  onHover: (i) => { S.hover = i },
  onPick: (i) => { S.picked = S.picked === i ? null : i; ui.setPicked(S.picked) },
  onPlay: () => { S.paused = !S.paused; sync() },
  onReplay: () => replay(),
  onCam: () => { S.auto = !S.auto; if (!S.auto) controls.target.copy(look); sync() },
  onPanel: () => resize(),
})
resize()
const sync = () => ui.setButtons(S)
function replay() { S.t = 0; S.paused = false; S.auto = true; sync() }
// deep links: ?lang=Hindi lights a language, ?view=radius,azimuth,elevation,targetY sets a free camera
if (q.has('lang')) { const e = atlas.entries.find((x) => x.name.toLowerCase() === q.get('lang').toLowerCase()); if (e) { S.picked = e.lang; ui.setPicked(e.lang); U.uHiK.value = 1 } }
if (q.has('view')) {
  const [r, az, el, ty] = q.get('view').split(',').map(Number), A = az * Math.PI / 180, E = el * Math.PI / 180
  S.auto = false; controls.target.set(0, ty, 0); camera.position.set(Math.sin(A) * Math.cos(E) * r, ty + Math.sin(E) * r, Math.cos(A) * Math.cos(E) * r); controls.update()
}
sync()

// grabbing the view hands the camera to you; the story keeps playing
controls.addEventListener('start', () => { if (S.auto) { S.auto = false; controls.target.copy(look); sync() } ui.hideHint() })
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'search') return
  if (e.code === 'Space') { e.preventDefault(); S.paused = !S.paused; sync() }
  else if (e.key === 'r' || e.key === 'R') replay()
  else if (e.key === 'c' || e.key === 'C') { S.auto = !S.auto; if (!S.auto) controls.target.copy(look); sync() }
  else if (e.key === 'l' || e.key === 'L') ui.togglePanel()
  else if (e.key === 'Escape') { S.picked = null; ui.setPicked(null) }
})

// ------------------------------------------------------------------ one frame of the story at time t (beyond 20 s it just sways)
function setTime(t) {
  U.uTime.value = t; lens.uniforms.uTime.value = t
  const grow = growAt(t), bloomK = ss(8.6, 13.5, t), amp = 0.15 + 0.85 * ss(11, 15, t)
  sway.set(0.16 * Math.sin(t * 0.8) * amp, 0, 0.08 * Math.sin(t * 0.6 + 1) * amp); U.uSway.value.copy(sway)
  U.uDisk.value = lerp(0.28, 0.75, ss(8.2, 12.8, t))
  headMatrix(U.uHead.value, Math.max(grow, 0.02), ss(7.4, 11, t), lerp(0.45, 1, ss(4, 12.5, t)), sway)
  ring.material.opacity = ss(0, 0.6, t) * (1 - ss(3.5, 5.5, t)) * 0.7; ring.scale.setScalar(1 + t * 0.15)
  pollenU.uOp.value = ss(11.5, 14, t)
  bloom.strength = 0.45 + 0.25 * bloomK
  return bloomK
}
window.setTime = (t) => { S.t = t; S.paused = true }

// ------------------------------------------------------------------ loop
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!S.paused) S.t += dt
  const bloomK = setTime(S.t)
  if (S.auto) { cameraAt(Math.min(S.t, DUR)); controls.target.copy(look) } else controls.update()

  // language highlight eases in and out
  const lang = S.hover ?? S.picked
  if (lang != null) U.uHi.value = lang
  U.uHiK.value += ((lang != null ? 1 : 0) - U.uHiK.value) * Math.min(1, dt * 8)

  composer.render()
  let live = 0, seeds = 0
  for (let i = 0; i < flower.count; i++) if (S.t > flower.assemble[i] + 0.7) { live++; if (i >= flower.seedStart) seeds++ }
  ui.update(S.t, { live, seeds, bloom: bloomK, lang })
  requestAnimationFrame(frame)
}
await document.fonts.ready
ui.loaded()
requestAnimationFrame(frame)
