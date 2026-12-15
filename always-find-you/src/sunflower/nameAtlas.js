import * as THREE from 'three'

// The name, written a few ways (serif, italic, script, spaced capitals), shaped once into a small texture.
// Every "word" of the sunflower is a quad that samples one of these cells.
const W = 1024, CH = 160, PAD = 20

export async function buildNameAtlas(name, renderer) {
  const cap = name.charAt(0).toUpperCase() + name.slice(1)
  const styles = [
    [name, "600 84px 'Cormorant Garamond'", 0],
    [cap, "italic 600 84px 'Cormorant Garamond'", 0],
    [cap, "96px 'Great Vibes'", 0],
    [name.toUpperCase(), "600 66px 'Cormorant Garamond'", 12],
  ]
  await Promise.all(styles.map(([s, f]) => document.fonts.load(f, s).catch(() => {})))
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const entries = styles.map(([s, font, ls], i) => {
    const y0 = i * CH
    ctx.font = font; ctx.letterSpacing = `${ls}px`
    const w = Math.min(W - 2 * PAD, ctx.measureText(s).width)
    ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
    ctx.fillText(s, PAD, y0 + CH / 2 + 4, W - 2 * PAD)
    ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.strokeText(s, PAD, y0 + CH / 2 + 4, W - 2 * PAD) // a touch bolder for distance
    const pw = w + 2 * PAD
    return { u0: 0, u1: pw / W, v0: 1 - (y0 + CH) / 1024, v1: 1 - y0 / 1024, asp: pw / CH }
  })
  const tex = new THREE.CanvasTexture(canvas)
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  return { tex, entries }
}
