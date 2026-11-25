import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const data=readFileSync('portfolio-lite/src/data.ts','utf8')
const music=readFileSync('portfolio-lite/src/components/Music.tsx','utf8')
const audio=readFileSync('portfolio-lite/src/lib/audio.ts','utf8')
const texture=readFileSync('portfolio-lite/src/lib/portfolioSurface.ts','utf8')
for(const path of ['portfolio/films/ngay-mai.mp4','reality/mua-ha-thu-18.mp3']) {
 assert.ok(existsSync('source/public/'+path),path)
 assert.ok(existsSync('dist-pages/'+path),'published media missing: '+path)
 assert.ok(data.includes('recording: "'+path+'"'),path)
}
assert.match(music,/onClick=\{toggleRecording\}/)
assert.match(music,/disabled=\{!track.recording\}/)
assert.match(music,/recordingPlayer\.seek\(track\.recording, index \/ 64\)/)
assert.doesNotMatch(music,/loop synth giả lập/)
assert.match(texture,/recordingPlayer\.play\(tr\.recording\)/)
assert.match(audio,/const a = new Audio\(\)/)
assert.match(audio,/recordingPlayer\.pause\(\);\s*const ctx = this\.ensure\(\)/)
console.log('LITE_REAL_RECORDINGS_AND_SEEK_PASS')
