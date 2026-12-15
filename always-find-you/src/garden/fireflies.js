import * as THREE from 'three'

// Fireflies drifting over the field (the ambient points of love-heart-td). When she is found,
// some of them come to her and draw a slow heart around her face.
export function makeFireflies({ count = 420, radius = 9, R, uTime, pxU }) {
  const p = new Float32Array(count * 3), a = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const r = radius * Math.sqrt(R()), th = R() * Math.PI * 2
    p.set([Math.cos(th) * r, 0.15 + R() * 1.8, Math.sin(th) * r], i * 3)
    a.set([R(), R() < 0.35 ? 1 : 0, i / count, R()], i * 4) // random, chosen-for-heart, heart position, size
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4))
  const U = { uTime, uPx: pxU, uGather: { value: 0 }, uHead: { value: new THREE.Vector3() }, uOp: { value: 1 } }
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uPx, uGather, uOp; uniform vec3 uHead; attribute vec4 aR; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uTime*0.35 + aR.x*40.0)*0.6, sin(uTime*0.5 + aR.x*23.0)*0.25, cos(uTime*0.3 + aR.x*17.0)*0.6);
        // heart curve in the plane facing the camera path, breathing slowly
        float t = aR.z*6.2831 + uTime*0.15;
        vec2 h = vec2(16.0*pow(sin(t), 3.0), 13.0*cos(t) - 5.0*cos(2.0*t) - 2.0*cos(3.0*t) - cos(4.0*t))/17.0;
        vec3 hp = uHead + vec3(h*1.15*(1.0 + 0.03*sin(uTime*1.2)), 0.18) + vec3(sin(uTime + aR.x*9.0), cos(uTime*1.3 + aR.x*7.0), 0.0)*0.025;
        float g = uGather*aR.y*smoothstep(0.0, 1.0, clamp(uGather*1.6 - aR.x*0.6, 0.0, 1.0));
        p = mix(p, hp, g);
        vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv;
        float blink = 0.35 + 0.65*pow(0.5 + 0.5*sin(uTime*(1.5 + aR.x*2.5) + aR.x*60.0), 3.0);
        vA = mix(blink, 0.9, g)*uOp;
        gl_PointSize = clamp((2.0 + 3.0*aR.w)*(uPx/900.0)*6.0/-mv.z, 1.5, 18.0); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
      gl_FragColor = vec4(vec3(1.0, 0.82, 0.42)*pow(smoothstep(0.5, 0.0, d), 1.6)*vA*1.4, 1.); }` }))
  pts.frustumCulled = false
  return { points: pts, uniforms: U }
}
