import * as THREE from 'three'
import { FOG_COLOR, MOON_DIR } from '../util.js'
export { MOON_DIR }

// Night sky: a gradient dome that melts into the fog at the horizon, twinkling stars and a haloed moon.
export function makeSky({ R, uTime }) {
  const group = new THREE.Group()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uHorizon: { value: FOG_COLOR }, uMoon: { value: MOON_DIR } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uHorizon, uMoon; varying vec3 vD;
      void main(){ float h = clamp(vD.y, 0.0, 1.0);
        vec3 c = mix(uHorizon*1.15, vec3(0.012, 0.016, 0.05), smoothstep(0.0, 0.55, h));
        float m = max(dot(vD, uMoon), 0.0);
        c += vec3(0.25, 0.3, 0.5)*(pow(m, 5.0)*0.1 + pow(m, 40.0)*0.35);   // moonlit haze, wide and close
        gl_FragColor = vec4(c, 1.); }` }))
  group.add(dome)

  { const n = 1800, p = new Float32Array(n * 3), a = new Float32Array(n)
    for (let i = 0; i < n; i++) { const th = R() * Math.PI * 2, y = 0.12 + R() * 0.88, r = Math.sqrt(1 - y * y); p.set([Math.cos(th) * r * 85, y * 85, Math.sin(th) * r * 85], i * 3); a[i] = R() }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 1))
    group.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `uniform float uTime; attribute float aR; varying float vA;
        void main(){ vA = (0.25 + 0.75*aR*aR)*(0.6 + 0.4*sin(uTime*(0.5 + aR*2.0) + aR*50.0))*smoothstep(8.0, 30.0, position.y);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); gl_PointSize = 1.0 + 1.6*aR; }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(0.8, 0.85, 1.0)*vA, 1.); }` }))) }

  // the moon: a mottled disc (maria, a soft limb) inside a wide cold halo
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), M = 256, D = 50
  let g = x.createRadialGradient(M, M, D * 0.9, M, M, M)
  g.addColorStop(0, 'rgba(190,205,255,0.55)'); g.addColorStop(0.12, 'rgba(150,170,240,0.2)'); g.addColorStop(0.4, 'rgba(110,130,210,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  x.fillStyle = g; x.fillRect(0, 0, 512, 512)
  x.save(); x.beginPath(); x.arc(M, M, D, 0, Math.PI * 2); x.clip()
  g = x.createRadialGradient(M - 12, M - 10, 4, M, M, D); g.addColorStop(0, '#fffdf4'); g.addColorStop(0.75, '#f3efe2'); g.addColorStop(1, '#cfcab8')
  x.fillStyle = g; x.fillRect(M - D, M - D, D * 2, D * 2)
  for (let i = 0; i < 26; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * D * 0.8, s = 5 + R() * 16, px = M + Math.cos(a) * r, py = M + Math.sin(a) * r
    g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(120,120,135,0.32)'); g.addColorStop(1, 'rgba(120,120,135,0)')
    x.fillStyle = g; x.beginPath(); x.arc(px, py, s, 0, Math.PI * 2); x.fill()
  }
  x.restore()
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))
  moon.material.color.setScalar(1.15) // brighter than white, so the light shafts and bloom catch it
  moon.position.copy(MOON_DIR).multiplyScalar(80); moon.scale.setScalar(44); group.add(moon)
  return { group }
}
