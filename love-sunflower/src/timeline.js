// Shared constants and the 20 s growth story. Everything is a pure function of time t,
// so any moment can be shown exactly (scrubber, ?t=12).
export const DUR = 20
export const FPS = 30
export const STEM_H = 4.2
export const GOLDEN = Math.PI * (3 - Math.sqrt(5)) // 137.5°

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }

// the stem grows between GROW0 and GROW1; growTime(u) = when the tip reaches u
const GROW0 = 0.3, GROW1 = 6.5
export const growAt = (t) => ss(GROW0, GROW1, t)
export function growTime(u) {
  let lo = 0, hi = GROW1
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (growAt(m) < u) lo = m; else hi = m }
  return hi
}

// stage tabs: name, start time
export const STAGES = [['Stem', 0], ['Bud', 4], ['Petals', 8.4], ['Seeds', 12.5]]
export const stageAt = (t) => STAGES.reduce((s, [, t0], i) => (t >= t0 ? i : s), 0)

// scripted camera: [time, azimuth°, elevation°, distance, look-at y]
export const KEYS = [[0, -35, 14, 5.2, 0.9], [3, -22, 12, 6.2, 2.0], [6, -6, 10, 7.2, 3.4], [8.5, 8, 6, 6.4, 4.0],
  [12, 16, 4, 8.6, 4.1], [15.5, 4, 3, 7.4, 4.1], [20, -12, 10, 12.5, 3.1]]
