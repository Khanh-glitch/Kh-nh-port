// Build a reviewable ORBITA from the edited source without changing the production build contract.
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const run = (executable, args) => execFileSync(executable, args, { cwd: root, stdio: 'inherit' })
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

if (!existsSync(resolve(root, 'source/node_modules/typescript'))) {
  console.log('[ORBITA cleanup] Installing source compiler from lockfile...')
  run(npm, ['ci', '--prefix', 'source', '--no-audit', '--no-fund'])
}
run(process.execPath, ['scripts/sync-portfolio-standalone.mjs'])
run(process.execPath, ['scripts/sync-hx9-runtime.mjs'])

const html = readFileSync(resolve(root, 'index.html'), 'utf8')
const marker = '<script id="orbita-embedded-map" type="application/json">'
const start = html.indexOf(marker)
const end = html.indexOf('</script>', start + marker.length)
if (start < 0 || end < 0) throw new Error('Root ORBITA embedded map is missing')
const map = JSON.parse(html.slice(start + marker.length, end))
for (const id of ['orbita/content','orbita/scene/Products','orbita/scene/Cinema','orbita/scene/FohStation','orbita/vng/types']) {
  const code = map[id]
  if (!code || !code.startsWith('data:text/javascript;base64,')) throw new Error('Unsynced island module: ' + id)
}
for (const id of ['orbita/content','orbita/scene/Products']) {
  const js = Buffer.from(map[id].split(',')[1], 'base64').toString('utf8')
  for (const bad of ['Lâm Anh Khoa','ORBITA Studio','TicketFlow','Wayfinder AR','Pulse Poll']) {
    if (js.includes(bad)) throw new Error('Fictional portfolio content still embedded: ' + bad + ' in ' + id)
  }
}


for (const id of ['orbita/scene/Orb','orbita/scene/Piano','orbita/scene/Label','orbita/reality/Sheets','orbita/ui/RealityHud']) {
  const code = map[id]
  if (!code?.startsWith('data:text/javascript;base64,')) throw new Error('Unsynced spatial module: ' + id)
}
const orbCode = Buffer.from(map['orbita/scene/Orb'].split(',')[1], 'base64').toString('utf8')
if (!orbCode.includes('performance-photo-') || !orbCode.includes('stage-01.jpg') || !orbCode.includes('stage-07.jpg')) {
  throw new Error('Performance Gallery photo installation was not included in the standalone build')
}
for (let i = 1; i <= 7; i++) {
  const name = 'stage-' + String(i).padStart(2,'0') + '.jpg'
  if (!existsSync(resolve(root,'source/public/portfolio/performance',name))) {
    throw new Error('Missing performance photo: '+name)
  }
}

const shipHtml = readFileSync(resolve(root,'assets/immersive/index.html'),'utf8')
const match = shipHtml.match(/<script type="importmap">([\s\S]*?)<\/script>/)
if (!match) throw new Error('HX-9 import map missing')
const ship = JSON.parse(match[1]).imports
for (const id of ['ship/content','ship/portfolioData','ship/exhibition']) {
  if (!ship[id]?.startsWith('data:text/javascript;base64,')) throw new Error('Unsynced HX-9 module: '+id)
}
for (const model of ['seat','dashboard','controls','structure','shell','glass']) {
  if (!existsSync(resolve(root,'assets/immersive/model',model+'.glb'))) throw new Error('Missing original HX-9 model: '+model+'.glb')
}
run(process.execPath, ['scripts/build-pages.mjs'])
console.log('[ORBITA cleanup] Ready to preview: dist-pages (no production merge)')
