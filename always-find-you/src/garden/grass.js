import * as THREE from 'three'
import { addWind } from '../util.js'

// Moonlit grass: one tapered blade, instanced ~30k times, swaying in the same wind as the flowers.
export function makeGrass({ count = 30000, radius = 13, R, clear = () => false }) {
  const g = new THREE.PlaneGeometry(0.035, 1, 1, 4); g.translate(0, 0.5, 0)
  const p = g.attributes.position, col = new Float32Array(p.count * 3), h = new Float32Array(p.count)
  const base = new THREE.Color('#06100a'), tip = new THREE.Color('#2b4a2e'), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y) ** 1.3); p.setZ(i, 0.06 * y * y) // taper, slight curl
    c.copy(base).lerp(tip, y); col.set([c.r, c.g, c.b], i * 3); h[i] = y
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aH', new THREE.BufferAttribute(h, 1)); g.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })
  addWind(mat, 0.08, { rim: 0.12, trans: 0.15 })
  const mesh = new THREE.InstancedMesh(g, mat, count)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    let r = radius * Math.sqrt(R()), a = R() * Math.PI * 2
    for (let k = 0; k < 6 && clear(Math.cos(a) * r, Math.sin(a) * r); k++) { r = radius * Math.sqrt(R()); a = R() * Math.PI * 2 }
    e.set((R() - 0.5) * 0.5, R() * Math.PI * 2, (R() - 0.5) * 0.5); q.setFromEuler(e)
    m.compose(v.set(Math.cos(a) * r, 0, Math.sin(a) * r), q, s.set(0.7 + R() * 0.8, 0.12 + R() * 0.22, 1)); mesh.setMatrixAt(i, m)
  }
  mesh.frustumCulled = false
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: '#070b08', roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  const group = new THREE.Group(); group.add(ground, mesh)
  return { group }
}
