import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const music=readFileSync('portfolio-lite/src/components/Music.tsx','utf8')
const hero=readFileSync('portfolio-lite/src/components/Hero.tsx','utf8')
const games=readFileSync('portfolio-lite/src/components/Games.tsx','utf8')
const film=readFileSync('portfolio-lite/src/components/HeroesVideo.tsx','utf8')
const data=readFileSync('portfolio-lite/src/data.ts','utf8')
assert.match(music,/aria-label=\{`Phát từ đoạn \$\{index \+ 1\} trên 64/)
assert.match(music,/onKeyDown=\{e => seekKey\(e, index\)\}/)
assert.match(music,/<button type="button" disabled=\{!track.recording\}/)
assert.match(hero,/<h1 className="sr-only">/)
assert.match(hero,/aria-label=\{`Fader \$\{FADER_INFO\[i\]\}`\} type="range"/)
assert.match(film,/<video controls playsInline/);assert.match(film,/aria-label="Video gameplay Heroes Assemble/);
assert.doesNotMatch(games,/addEventListener\("keydown", kd\)/)
assert.match(data,/xoa-diu-noi-dau-tai-nan-giao-thong-post832615/)
console.log('LITE_ACCESSIBLE_CONTROLS_PASS')
