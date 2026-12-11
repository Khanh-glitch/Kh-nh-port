import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {PAGES_MAX_ASSET_BYTES} from '../scripts/pages-asset-limit.mjs'
const read=p=>readFileSync(p,'utf8'),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const cinema=read('source/src/scene/Cinema.tsx'),arch=read('source/src/scene/cinema/Architecture.tsx'),banner=read('source/src/scene/cinema/ExteriorBanner.tsx')
assert.match(cinema,/teaser=\{<CinemaExteriorBanner \/>\}/,'Keep original splashbass preview')
assert.match(cinema,/leftPreviews=\{\[\s*null,\s*<CinemaExteriorBanner[^>]+ripple-no-splashing-exterior\.mp4[^>]+cinema-ripple-exterior[^>]+\/>[,]?\s*<CinemaExteriorIntro/s,'Only the two previously empty left slots are replaced')
assert.match(arch,/leftPreviews\?\.\[i\] \?\? \(i === 0 \? teaser : null\)/)
assert.match(arch,/position=\{\[x, 2\.3, 6\.5\]\}/,'Original physical screen positions')
assert.match(arch,/const x = s \* \(4\.85 - i \* 1\.2\)/,'Original spacing')
assert.match(cinema,/<CinemaExteriorIntro[^>]+language=\{language\} filmCount=\{PROJECT_FILMS.length\}/)
for(const needle of ['TRAILER GAME','GAME TRAILERS','PHIM NGẮN & ÂM NHẠC','SHORTS & MUSIC','HÀNH TRÌNH & XÃ HỘI','JOURNEYS & SOCIETY'])assert(banner.includes(needle))
for(const needle of ["video.preload = 'none'","video.muted = video.defaultMuted = true",'motion.matches','frustum.intersectsSphere(face)','videoTexture.dispose()'])assert(banner.includes(needle),'Retain ambient media lifecycle: '+needle)
const programme=cinema.slice(cinema.indexOf('export const PROJECT_FILMS'),cinema.indexOf('function cinemaHomography'))
assert.equal(createHash('sha256').update(programme).digest('hex'),'befc4d0988572d0331f847831d3fbaaeecfaa8e2fb8f94666b3261a118b00769','Interior eight-film programme is unchanged')
const media=JSON.parse(read('docs/verification/cinema-left-previews/media.json'))
assert.equal(media.driveId,'1NA6unlqc6eIY0ZEFeFdlE8wpeRWdpjyG')
assert.equal(media.masterMd5,'9d7147dea73f98cfac9d052dd7e00993')
assert.equal(media.published.frames,media.master.frames)
assert.equal(media.published.audioPacketHash,media.master.audioPacketHash)
for(const entry of [media.published,media.poster]){
 assert.equal(sha(entry.path),entry.sha256)
 assert(statSync(entry.path).size<PAGES_MAX_ASSET_BYTES,'Pages individual asset limit')
 const published=entry.path.replace(/^source\/public\//,'dist-pages/')
 assert.equal(sha(published),entry.sha256,'Actual deployment includes the reviewed media')
}
const root=read('dist-pages/index.html'),map=JSON.parse(root.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)[1])
const decode=id=>Buffer.from(map['orbita/'+id].split(',')[1],'base64').toString('utf8')
assert.match(decode('scene/Cinema'),/ripple-no-splashing-exterior.mp4/)
assert.match(decode('scene/cinema/Architecture'),/leftPreviews/)
assert.match(decode('scene/cinema/ExteriorBanner'),/export function CinemaExteriorIntro/)
console.log('CINEMA_LEFT_PREVIEWS_PASS: correct slots, original programme/geometry, bilingual native card, full clip+audio, published assets under Pages limit')
