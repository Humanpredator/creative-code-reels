import { DUR, FPS, STAGES, stageAt } from './timeline.js'
import { fontStack } from './fonts.js'

const $ = (id) => document.getElementById(id)
const pad = (n, k) => String(n).padStart(k, '0')
const fmt = (n) => n.toLocaleString('en-US')

// All the DOM: HUD readouts, stage tabs, scrubber, buttons and the languages panel.
export function createUI({ entries, langCount, onSeek, onHover, onPick, onPlay, onReplay, onCam, onPanel }) {
  // stage tabs jump to the start of their stage
  $('tabs').innerHTML = STAGES.map(([name]) => `<b>${name}</b>`).join('')
  const tabs = [...$('tabs').children]
  tabs.forEach((b, i) => b.addEventListener('click', () => onSeek(STAGES[i][1])))

  $('scrub').max = DUR
  $('scrub').addEventListener('input', (e) => onSeek(Number(e.target.value)))
  $('play').addEventListener('click', onPlay)
  $('replay').addEventListener('click', onReplay)
  $('cam').addEventListener('click', onCam)
  $('lbtn').addEventListener('click', () => togglePanel())

  // languages, most-used first
  $('nl').textContent = entries.length
  const order = entries.map((e) => e.lang).sort((a, b) => langCount[b] - langCount[a] || entries[a].name.localeCompare(entries[b].name))
  $('list').innerHTML = order.map((i) => { const e = entries[i]
    return `<li data-i="${i}"><span class="nm">${e.name}</span><em>${langCount[i]} words</em><span class="tx" style="font-family:${fontStack(e.script).replace(/"/g, '&quot;')}" dir="auto">${e.text}</span></li>` }).join('')
  const items = [...$('list').children]
  items.forEach((li) => {
    const i = Number(li.dataset.i)
    li.addEventListener('mouseenter', () => onHover(i))
    li.addEventListener('click', () => onPick(i))
  })
  $('list').addEventListener('mouseleave', () => onHover(null))
  $('find').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase()
    items.forEach((li) => { const en = entries[li.dataset.i]; li.classList.toggle('hide', !!q && !en.name.toLowerCase().includes(q) && !en.text.toLowerCase().includes(q)) })
  })

  function togglePanel(force) { document.body.classList.toggle('panel', force); onPanel?.() }
  if (innerWidth > 1100) togglePanel(true)

  let hintGone = false
  return {
    togglePanel,
    hideHint() { if (!hintGone) { hintGone = true; $('hint').classList.add('gone') } },
    loaded() { $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 700) },
    setPicked(i) {
      items.forEach((li) => li.classList.toggle('on', Number(li.dataset.i) === i))
      if (i != null) items.find((li) => Number(li.dataset.i) === i)?.scrollIntoView({ block: 'nearest' })
    },
    setButtons({ paused, auto }) {
      $('play').textContent = paused ? 'play' : 'pause'
      $('cam').classList.toggle('on', auto)
      $('cam').textContent = auto ? 'auto camera' : 'free camera'
    },
    update(t, { live, seeds, bloom, lang }) {
      const st = stageAt(t), story = Math.min(t, DUR)
      $('tl').innerHTML = `SUNFLOWER_v1.toe\nframe   ${pad(Math.round(story * FPS), 4)} / ${pad(DUR * FPS, 4)}\nstate   <b>${['STEM', 'BUD', 'BLOOM', 'SEEDS'][st]}</b>`
      $('tr').innerHTML = `words   <i>${fmt(live)}</i>\nlangs   ${entries.length}\ngolden  137.508°`
      $('bl').innerHTML = `bloom   ${bloom.toFixed(2)}\nseeds   ${fmt(seeds)}` + (lang != null ? `\nlight   <b>${entries[lang].name}</b> · ${langCount[lang]}` : '')
      tabs.forEach((b, i) => (b.className = i < st ? 'done' : i === st ? 'on' : ''))
      $('prog').style.width = (story / DUR * 100) + '%'
      if (document.activeElement !== $('scrub')) $('scrub').value = story
      $('clock').textContent = '00:' + pad(Math.floor(story), 2)
    },
  }
}
