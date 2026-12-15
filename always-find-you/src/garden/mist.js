import * as THREE from 'three'
import { MOON_DIR, FOG_COLOR } from '../util.js'

// Low mist lying in the garden: soft billboards, thickest just above the grass,
// silver where the moon shines through it, drifting very slowly.
export function makeMist({ R, uTime, count = 50, radius = 11 }) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')
  for (let i = 0; i < 40; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 70, px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r * 0.6, s = 30 + R() * 50
    const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.beginPath(); x.arc(px, py, s, 0, Math.PI * 2); x.fill()
  }
  const tex = new THREE.CanvasTexture(c)

  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1))
  const m = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) { const r = radius * Math.sqrt(R()), a = R() * Math.PI * 2; m.set([Math.cos(a) * r, 0.18 + R() * 0.25, Math.sin(a) * r, 2.5 + R() * 3], i * 4) }
  geo.setAttribute('aM', new THREE.InstancedBufferAttribute(m, 4)); geo.instanceCount = count

  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uTime, uTex: { value: tex }, uMoon: { value: MOON_DIR }, uFog: { value: FOG_COLOR } },
    vertexShader: /* glsl */ `uniform float uTime; attribute vec4 aM; varying vec2 vUv; varying vec3 vW; varying float vD;
      void main(){
        vec3 c = aM.xyz + vec3(sin(uTime*0.04 + aM.x*1.7)*0.8, 0.0, sin(uTime*0.03 + aM.z*1.3)*0.8);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vW = c + right*position.x*aM.w + up*position.y*aM.w*0.45;
        vec4 mv = viewMatrix*vec4(vW, 1.0); vD = -mv.z; vUv = uv;
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uTex; uniform vec3 uMoon, uFog; varying vec2 vUv; varying vec3 vW; varying float vD;
      void main(){
        float a = texture2D(uTex, vUv).a;
        a *= smoothstep(0.0, 0.22, vW.y)*(1.0 - smoothstep(0.45, 1.3, vW.y));   // lies on the ground, fades upward
        a *= smoothstep(0.5, 2.2, vD);                                           // never a wall in front of the lens
        float fwd = pow(max(dot(normalize(vW - cameraPosition), uMoon), 0.0), 4.0);
        vec3 col = mix(vec3(0.07, 0.09, 0.15), vec3(0.32, 0.37, 0.52), fwd);
        gl_FragColor = vec4(col, a*0.16); }` })
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 2
  return { mesh }
}
