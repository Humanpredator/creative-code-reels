# 🌻 Love Sunflower — interactive

A 3D sunflower drawn only with **"I love you" in 117 languages**, each in its own script. About 2,800 sentences fly in from the dark (glowing code-green), land as a stem and leaves, close into a bud, open into two rings of golden petals, then fill the centre with a golden-angle spiral of 1,500 seeds. No meshes or images: every part is text. three.js + custom GLSL, one draw call.

It is a full web page, not a reel. It uses the same look as the other projects: Code Sakura's window bar and stage tabs, Love Heart's corner HUD, and one palette, code green → love gold.

## Run
1. Install [Node.js](https://nodejs.org) 18 or newer.
2. Open this folder in VS Code, open the terminal (Ctrl + `), and run:
   ```bash
   npm install
   npm run dev
   ```
3. Open the link it prints (usually http://localhost:5173).

`npm run build` makes a static site in `dist/` that you can put on any host.

## Play with it
- **Drag** to orbit. **Scroll** (or pinch) to zoom in until you can read every sentence. Grabbing the view hands the camera to you, and the growth keeps playing.
- **Languages panel:** hover or click a language to light up all its words in the flower. Search by name or by the text itself.
- **Timeline:** drag the thin line above the footer, or click a stage tab (Stem / Bud / Petals / Seeds).
- **Keys:** `Space` pause · `R` replay · `C` auto/free camera · `L` languages panel · `Esc` clear the highlight.
- **URL options:** `?t=12` opens paused at 12 s · `?lang=Hindi` lights a language · `?view=2.4,0,4,4.1` sets the camera (distance, azimuth°, elevation°, target height).

## Files
| File | What it does |
|---|---|
| `src/main.js` | renderer, post effects (bloom, vignette, grain), camera, interaction, the loop |
| `src/flower.js` | lays sentences onto the stem, leaves, bracts, petals and seed spiral, and packs them for the GPU |
| `src/shaders.js` | bends each sentence onto its surface, fly-in, unfolding, lighting, language highlight |
| `src/timeline.js` | the 20 s growth story and the scripted camera |
| `src/atlas.js` | shapes all 117 phrases once into a texture atlas |
| `src/ui.js`, `src/style.css` | HUD, stage tabs, scrubber, buttons, languages panel |
| `src/fonts.js` | Space Grotesk, JetBrains Mono and the Noto fonts for every script, from npm (@fontsource) |
| `src/phrases.json` | "I love you" in 117 languages: `[language, text, script]` |

## Change things
- **Your own words:** edit `src/phrases.json`.
- **Petals:** the `ring` loop in `flower.js` (count, length `Lp`, opening angle `tilt`).
- **Seeds:** `NSEED` in `flower.js`.
- **Timing and camera:** `timeline.js` (`GROW0/GROW1`, `STAGES`, `KEYS`).
- **Colours:** the `col('#…')` values in `flower.js`, and `--code` / `--love` in `style.css`.

Made by **Arpita Tech AI**.
