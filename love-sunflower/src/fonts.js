// UI fonts (the reel look) + one Noto font per script, all from npm (@fontsource).
// Each CSS file only declares @font-face rules with unicode-range, so the browser
// downloads just the pieces it needs.
import '@fontsource/space-grotesk/600.css'
import '@fontsource/jetbrains-mono/400.css'

import '@fontsource/noto-serif/600.css'
import '@fontsource/noto-naskh-arabic/600.css'
import '@fontsource/noto-serif-armenian/600.css'
import '@fontsource/noto-serif-bengali/600.css'
import '@fontsource/noto-serif-devanagari/600.css'
import '@fontsource/noto-serif-ethiopic/600.css'
import '@fontsource/noto-serif-georgian/600.css'
import '@fontsource/noto-serif-gujarati/600.css'
import '@fontsource/noto-serif-gurmukhi/600.css'
import '@fontsource/noto-serif-hebrew/600.css'
import '@fontsource/noto-serif-jp/600.css'
import '@fontsource/noto-serif-kannada/600.css'
import '@fontsource/noto-serif-khmer/600.css'
import '@fontsource/noto-serif-kr/600.css'
import '@fontsource/noto-serif-lao/600.css'
import '@fontsource/noto-serif-malayalam/600.css'
import '@fontsource/noto-serif-myanmar/600.css'
import '@fontsource/noto-serif-oriya/600.css'
import '@fontsource/noto-serif-sc/600.css'
import '@fontsource/noto-serif-sinhala/600.css'
import '@fontsource/noto-serif-tamil/600.css'
import '@fontsource/noto-serif-tc/600.css'
import '@fontsource/noto-serif-telugu/600.css'
import '@fontsource/noto-serif-thai/600.css'

// script name in phrases.json -> font family
export const FAMILY = {
  latin: 'Noto Serif', greek: 'Noto Serif', devanagari: 'Noto Serif Devanagari', arabic: 'Noto Naskh Arabic', urdu: 'Noto Naskh Arabic',
  bengali: 'Noto Serif Bengali', kr: 'Noto Serif KR', jp: 'Noto Serif JP', sc: 'Noto Serif SC', tc: 'Noto Serif TC', hebrew: 'Noto Serif Hebrew',
  thai: 'Noto Serif Thai', tamil: 'Noto Serif Tamil', telugu: 'Noto Serif Telugu', gujarati: 'Noto Serif Gujarati', kannada: 'Noto Serif Kannada',
  malayalam: 'Noto Serif Malayalam', gurmukhi: 'Noto Serif Gurmukhi', oriya: 'Noto Serif Oriya', sinhala: 'Noto Serif Sinhala', khmer: 'Noto Serif Khmer',
  armenian: 'Noto Serif Armenian', georgian: 'Noto Serif Georgian', ethiopic: 'Noto Serif Ethiopic', lao: 'Noto Serif Lao', myanmar: 'Noto Serif Myanmar',
}
export const fontStack = (script) => `'${FAMILY[script] || 'Noto Serif'}', 'Noto Serif', serif`
