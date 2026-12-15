# 🌻 Among a thousand, always you

*A thousand people are there, and still I always find you.*

A 34-second cinematic night garden under a low moon, with no narration. The camera starts low in the grass and rises over a garden of a thousand flowers under cherry trees; each flower opens from a bud as the camera passes, so the garden blooms in a wave around the lens. It drifts across the field, searching, and stops at the one bud still closed. It sinks to her roots and cranes slowly up her stem, as in love-words-flower, while she opens into a sunflower written entirely with her name, the moon right behind her face. She glows gold against moonbeams and mist, fireflies come to her and draw a heart, and the camera rises to show her among all the others. Then the film hands you the camera: drag to look around, scroll to come close and read her name in the petals and seeds.

Every folder of this repo is in it:
| From | In the garden |
|---|---|
| `code-sakura` | the cherry trees: recursive branches, ~30k blossoms, falling petals |
| `love-words-flower`, `love-sunflower` | her: a flower made only of text, one draw call |
| `particle-rose-bouquet` | the roses' burgundy-to-scarlet reds |
| `love-heart-td` | fireflies (ambient points) that gather into a heart; grain and lens fringing |

## Change the name
Open `src/config.js`:
```js
export const NAME = 'kalai'
```
The whole sunflower and the closing title rewrite themselves with the new name.

## Run
```bash
npm install
npm run dev
```
Then open the link it prints. `npm run build` makes a static site in `dist/`.

Hidden keys: `Space` pause · `R` replay. `?t=20` opens paused at 20 s.

## Files
| File | What it does |
|---|---|
| `src/main.js` | scene, lights, film look (bloom, grade, grain, vignette, fade), moonbeams, letterbox, the story, and when each flower blooms |
| `src/camera.js` | the camera path (time, position, look-at keys), including the crane up her stem |
| `src/sunflower/` | the sunflower written with the name: layout, shaders, name atlas |
| `src/garden/sakura.js` | the cherry trees |
| `src/garden/flowers.js` | the thousand flowers (roses, cosmos, bells, daisies): curved petals that open from buds in the shader |
| `src/garden/grass.js`, `sky.js`, `mist.js`, `fireflies.js` | grass, night sky and moon, ground mist, fireflies |
| `src/config.js` | the name, the title line |
