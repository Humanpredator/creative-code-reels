import './fonts.js'
import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { NAME, TITLE_AT, TITLE_SUB } from './config.js'
import { rng, ss, V, FOG_COLOR, FOG_DENSITY, MOON_DIR, shared } from './util.js'
import { buildNameAtlas } from './sunflower/nameAtlas.js'
import { createSunflower, BUD_REST } from './sunflower/sunflower.js'
import { makeSakura } from './garden/sakura.js'
import { makeFlowers } from './garden/flowers.js'
import { makeGrass } from './garden/grass.js'
import { makeSky } from './garden/sky.js'
import { makeMist } from './garden/mist.js'
import { makeFireflies } from './garden/fireflies.js'
import { filmCamera, cameraAt, DUR } from './camera.js'

const R = rng(1717)
const $ = (id) => document.getElementById(id)

// ------------------------------------------------------------------ renderer
const canvas = $('gl')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3
const scene = new THREE.Scene()
scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY)
const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 200)
const pxU = { value: 900 } // pixel height, for point sprite sizes

// ------------------------------------------------------------------ light: a cold moon behind, and later, her warmth
scene.add(new THREE.HemisphereLight('#4a5f9a', '#0a0c08', 1.4))
const moon = new THREE.DirectionalLight('#b8c8ff', 2.0); moon.position.copy(MOON_DIR).multiplyScalar(20); scene.add(moon)
const fill = new THREE.DirectionalLight('#5a6aa0', 0.7); fill.position.set(4, 3, 8); scene.add(fill)
const warm = new THREE.PointLight('#ffb048', 0, 6, 2); scene.add(warm)

// ------------------------------------------------------------------ the garden (every folder of the repo is in here)
const SF = V(0.8, 0, -0.6) // where she stands
scene.add(makeSky({ R, uTime: shared.uTime }).group)

const trees = [
  makeSakura({ seed: 1717, scale: 1.0, position: V(-4.6, 0, -4.2), rotY: 0.4, pxU }),
  makeSakura({ seed: 9091, scale: 0.68, position: V(5.8, 0, -7.2), rotY: 2.2, pxU }),
]
trees.forEach((t) => scene.add(t.group))
// every flower opens when the camera comes near: a wave of blooming that follows the lens.
// (sampled from the film's own camera path, so it is the same on every play and at any ?t=)
const path = []
{ const p = V(0, 0, 0), l = V(0, 0, 0); for (let t = 0; t <= DUR; t += 0.1) { cameraAt(t, p, l); path.push([t, (p.x + l.x) / 2, (p.z + l.z) / 2]) } }
const bloomAt = (x, z, r) => {
  let b = 1e9; for (const [t, fx, fz] of path) b = Math.min(b, t + 0.75 * Math.hypot(x - fx, z - fz))
  return Math.min(b - 1.2 + r * 1.0, 21 + r * 2) // a little ahead of the lens, and all open before the last wide shot
}
// keep a clear lane where the camera flies low, so no stem or blade sits right on the lens
const lane = path.filter(([t]) => t > 13 && t < 26).map(([t]) => { const p = V(0, 0, 0), l = V(0, 0, 0); cameraAt(t, p, l); return [p.x, p.z, p.y] }).filter((q) => q[2] < 1.1)
scene.add(makeGrass({ R, clear: (x, z) => lane.some(([lx, lz]) => (x - lx) ** 2 + (z - lz) ** 2 < 0.06) }).group)
const field = makeFlowers({ count: 1000, R, bloomAt, avoid: [[SF.x, SF.z, 0.55], [-4.6, -4.2, 0.9], [5.8, -7.2, 0.7], ...lane.map(([x, z]) => [x, z, 0.42])] })
scene.add(field.group)
const fireflies = makeFireflies({ R, uTime: shared.uTime, pxU })
scene.add(fireflies.points)
scene.add(makeMist({ R, uTime: shared.uTime }).mesh)

const atlas = await buildNameAtlas(NAME, renderer)
const her = createSunflower(atlas, R, { position: SF, scale: 0.32 })
scene.add(her.mesh, her.disc)

// ------------------------------------------------------------------ post: MSAA, bloom, then a film look (grade, grain, vignette, fade)
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
composer.addPass(new RenderPass(scene, camera))
// moonbeams: light from the moon streams out past the branches, petals and her head (screen-space shafts)
const rays = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uLight: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uLight; uniform float uOn, uAspect; varying vec2 vUv;
    void main(){ vec3 base = texture2D(tDiffuse, vUv).rgb;
      if (uOn < 0.002) { gl_FragColor = vec4(base, 1.); return; }
      vec2 st = (vUv - uLight)*(0.95/56.0), p = vUv; float decay = 1.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 56; i++) { p -= st; vec3 s = texture2D(tDiffuse, p).rgb;
        float near = 1.0 - smoothstep(0.0, 0.2, length((p - uLight)*vec2(uAspect, 1.0)));   // only the moon and its halo shine
        acc += s*smoothstep(0.15, 0.8, dot(s, vec3(0.3, 0.5, 0.2)))*near*decay; decay *= 0.968; }
      gl_FragColor = vec4(base + acc*(1.0/56.0)*vec3(0.7, 0.82, 1.15)*uOn*1.1, 1.); }` })
composer.addPass(rays)
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.65, 0.55); composer.addPass(bloom)
const film = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFade: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uFade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec3 c = vec3(texture2D(tDiffuse, vUv + d*r2*0.012).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d*r2*0.012).b);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c*vec3(0.86, 0.97, 1.12), c, smoothstep(0.0, 0.35, l));       // cool, teal shadows
      c *= mix(vec3(1.0), vec3(1.08, 1.0, 0.9), smoothstep(0.25, 1.0, l));    // warm highlights
      c *= 1.0 - smoothstep(0.08, 0.55, r2)*0.7;                               // vignette
      c += (h(gl_FragCoord.xy + fract(uTime*7.31)*91.0) - 0.5)*0.022;          // film grain
      gl_FragColor = vec4(c*uFade, 1.); }` })
composer.addPass(film); composer.addPass(new OutputPass())

// ------------------------------------------------------------------ cinema frame: letterbox 2.39:1 (lighter bars on tall screens)
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h)
  camera.aspect = w / h; camera.updateProjectionMatrix()
  pxU.value = h * renderer.getPixelRatio()
  const bar = Math.max(0, Math.min((h - w / 2.39) / 2, h * 0.11))
  document.documentElement.style.setProperty('--bar', bar + 'px')
  document.body.classList.toggle('thin', bar < 64)
}
addEventListener('resize', resize); resize()

// ------------------------------------------------------------------ after the film: look around her
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true; controls.dampingFactor = 0.06; controls.enablePan = false
controls.minDistance = 0.35; controls.maxDistance = 16; controls.maxPolarAngle = Math.PI * 0.53
controls.autoRotateSpeed = 0.35

const q = new URLSearchParams(location.search)
const S = { t: q.has('t') ? Number(q.get('t')) : 0, paused: q.has('t'), free: false }
const look = V(0, 0, 0)
controls.addEventListener('start', () => {
  if (!S.free) { S.free = true; controls.target.copy(look) }
  controls.autoRotate = false; $('hint').classList.remove('on')
})
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); S.paused = !S.paused }
  else if (e.key === 'r' || e.key === 'R') { S.t = 0; S.paused = false; S.free = false; controls.autoRotate = false }
})
window.setTime = (t) => { S.t = t; S.paused = true }

// ------------------------------------------------------------------ the story at time t
$('name').textContent = NAME.charAt(0).toUpperCase() + NAME.slice(1); $('sub').textContent = TITLE_SUB
function story(t) {
  shared.uTime.value = t; film.uniforms.uTime.value = t
  film.uniforms.uFade.value = ss(0.2, 2.8, t)

  // she waits as a closed bud among them; once found she opens and glows
  // (she starts to open as the camera climbs her stem, and is in full flower when it reaches her face)
  const found = ss(18.6, 22, t)
  her.update(t < 18 ? BUD_REST : BUD_REST + (t - 18) * 1.4, found)
  warm.position.copy(her.headWorld).add(V(0, 0.1, 0.9)); warm.intensity = 3.5 * found
  fireflies.uniforms.uHead.value.copy(her.headWorld); fireflies.uniforms.uGather.value = ss(22.8, 29, t)
  bloom.strength = 0.55 + 0.35 * found
  trees.forEach((tr) => tr.update(t))

  // no narration: only her name at the end
  $('title').classList.toggle('on', t >= TITLE_AT && !S.free)
}

// ------------------------------------------------------------------ moonlight follows the camera: view-space moon for the rims, screen position for the shafts
const mp = V(0, 0, 0), fwd = V(0, 0, 0)
function moonlight() {
  camera.updateMatrixWorld()
  shared.uMoonView.value.copy(MOON_DIR).transformDirection(camera.matrixWorldInverse)
  mp.copy(MOON_DIR).multiplyScalar(80).project(camera)
  camera.getWorldDirection(fwd)
  const edge = Math.max(Math.abs(mp.x), Math.abs(mp.y))
  rays.uniforms.uOn.value = fwd.dot(MOON_DIR) > 0 ? 1 - ss(1.0, 1.5, edge) : 0
  rays.uniforms.uLight.value.set(mp.x * 0.5 + 0.5, mp.y * 0.5 + 0.5); rays.uniforms.uAspect.value = camera.aspect
}

// ------------------------------------------------------------------ loop
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (!S.paused) S.t += dt
  story(S.t)
  if (!S.free && S.t < DUR) filmCamera(camera, S.t, look)
  else {
    if (!S.free) { S.free = true; controls.target.copy(her.headWorld); controls.autoRotate = true; $('hint').classList.add('on') }
    controls.update()
  }
  moonlight()
  composer.render()
  requestAnimationFrame(frame)
}
await document.fonts.ready
$('veil').classList.add('gone')
console.info(`[garden] ${field.count} flowers · ${trees.reduce((s, t) => s + t.blossoms, 0).toLocaleString()} blossoms · ${her.count} × "${NAME}"`)
requestAnimationFrame(frame)
