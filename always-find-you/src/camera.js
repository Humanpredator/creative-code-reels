import * as THREE from 'three'
import { V } from './util.js'

// The search: low through the grass, crane up over the garden, drift across a thousand flowers,
// notice one closed bud, sink down to her roots, then rise slowly up her stem (the love-words-flower
// crane) until her face fills the frame, push in on the name, and rise to show her among them all.
// [time, camera position, look-at]
const KEYS = [
  [0, V(-2.6, 0.5, 9.6), V(-2.0, 0.42, 6.4)],
  [4, V(-1.7, 0.6, 7.2), V(-0.9, 0.45, 4.0)],
  [8, V(-0.6, 1.5, 6.6), V(-1.6, 1.4, 0.0)],
  [12, V(3.6, 3.1, 7.6), V(-0.6, 0.6, -1.0)],
  [15, V(3.2, 1.0, 3.4), V(0.8, 0.55, -0.6)], // there: one bud that has not opened
  [17.2, V(1.48, 0.27, 0.85), V(0.81, 0.13, -0.6)], // down among the stems, at her root
  [18.8, V(1.3, 0.48, 0.72), V(0.82, 0.45, -0.58)], // and up her stem, word by word
  [20.4, V(1.22, 0.86, 0.8), V(0.83, 0.88, -0.55)],
  [22, V(1.3, 1.32, 1.15), V(0.8, 1.33, -0.42)], // her face, the moon behind her
  [24.8, V(0.88, 1.36, 0.5), V(0.8, 1.33, -0.39)],
  [28.2, V(0.15, 1.5, 0.8), V(0.8, 1.33, -0.39)],
  [34, V(-3.2, 5.2, 9.2), V(0.6, 1.9, -0.8)],
]
export const DUR = KEYS[KEYS.length - 1][0]

const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => k[1]), false, 'centripetal')
const lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => k[2]), false, 'centripetal')

// time -> key index, as a monotone cubic through (t_i, i): no sudden change of speed at a key, and a soft stop at the end
const T = KEYS.map((k) => k[0]), n = T.length
const d = T.slice(1).map((t, i) => 1 / (t - T[i]))
const m = T.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? 0 : (d[i - 1] + d[i]) / 2))
for (let i = 0; i < n - 1; i++) { const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i] } }
function param(t) {
  t = Math.min(Math.max(t, 0), DUR)
  let i = 0; while (i < n - 2 && t > T[i + 1]) i++
  const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u
  const k = (2 * u3 - 3 * u2 + 1) * i + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * (i + 1) + (u3 - u2) * h * m[i + 1]
  return Math.min(1, Math.max(0, k / (n - 1)))
}
export function cameraAt(t, pos, look) { const p = param(t); posCurve.getPoint(p, pos); lookCurve.getPoint(p, look) }
export function filmCamera(camera, t, look) { cameraAt(t, camera.position, look); camera.lookAt(look) }
