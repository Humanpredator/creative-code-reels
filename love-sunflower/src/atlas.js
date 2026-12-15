import * as THREE from 'three'
import { fontStack } from './fonts.js'

// Every phrase is shaped once by the browser (so Indic, Arabic, CJK... are all correct)
// and drawn into one 4096² texture. Words in the flower are quads that sample their cell.
const ATW = 4096, CW = 1024, CH = 112, COLS = 4, PAD = 16

export async function buildAtlas(phrases, renderer) {
  await Promise.all(phrases.map(([, s, f]) => document.fonts.load(`600 64px ${fontStack(f)}`, s).catch(() => {})))
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = ATW
  const ctx = canvas.getContext('2d')
  const entries = phrases.map(([name, s, f], i) => {
    const cx = (i % COLS) * CW, cy = Math.floor(i / COLS) * CH
    let fs = 70; ctx.font = `600 ${fs}px ${fontStack(f)}`; let w = ctx.measureText(s).width
    if (w > CW - 2 * PAD) { fs = Math.floor(fs * (CW - 2 * PAD) / w); ctx.font = `600 ${fs}px ${fontStack(f)}`; w = ctx.measureText(s).width }
    const rtl = /[֐-ۿ]/.test(s), x = rtl ? cx + PAD + w : cx + PAD, y = cy + CH / 2 + 3
    ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, CW, CH); ctx.clip()
    ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = rtl ? 'right' : 'left'
    ctx.fillText(s, x, y)
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y) // a little bolder, so words still read from far away
    ctx.restore()
    const pw = w + 2 * PAD
    return { lang: i, name, text: s, script: f, u0: cx / ATW, u1: (cx + pw) / ATW, v0: 1 - (cy + CH) / ATW, v1: 1 - cy / ATW, asp: pw / CH }
  })
  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  return { tex, entries }
}
