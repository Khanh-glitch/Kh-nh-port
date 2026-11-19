import { cpSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { oversizedPagesAssets, PAGES_MAX_ASSET_BYTES } from './pages-asset-limit.mjs'

// ORBITA Cloudflare Pages: publish the integrated standalone root HTML, NOT
// a fresh Vite build from the older source/ workspace.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'dist-pages')
const html = readFileSync(join(root, 'index.html'), 'utf8')

if (!/<html\b/i.test(html) || !/<\/html>/i.test(html) || !html.includes('orbita-embedded-map') || !html.includes('orbita/main')) {
  throw new Error('Root index.html is not an ORBITA standalone build; refusing to deploy the wrong scene.')
}
if (/import\.meta\.glob\s*\(/.test(html)) {
  throw new Error('Untransformed Vite import.meta.glob in standalone HTML; aborting deployment.')
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'index.html'), html)

// Keep public art, project media and optional future MP3/MP4 files available.
// Never publish source/, large reference ZIPs, or superseded robot builds.
if (existsSync(join(root, 'assets'))) {
  cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true })
}
// The 3D stack ships with the page: without this the importmap points at files
// that are not deployed and the island falls back to the CDN.
if (existsSync(join(root, 'vendor'))) {
  // Replace, never merge: entry names carry a content hash, so a stale copy
  // would only sit there unused and count against the Pages asset budget.
  rmSync(join(out, 'vendor'), { recursive: true, force: true })
  cpSync(join(root, 'vendor'), join(out, 'vendor'), { recursive: true })
}
if (existsSync(join(root, 'source', 'public'))) {
  cpSync(join(root, 'source', 'public'), out, {
    recursive: true,
    filter: (path) => path !== join(root, 'source', 'public', 'index.html'),
  })
}
for (const name of readdirSync(root)) {
  const path = join(root, name)
  if (!statSync(path).isFile()) continue
  if (!['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.ico', '.mp3', '.mp4', '.webm', '.pdf', '.glb', '.gltf'].includes(extname(name).toLowerCase())) continue
  cpSync(path, join(out, name))
}

// The six source GLBs remain byte-for-byte intact. Publish optional gzip
// sidecars only if they save at least 8% on that particular model. This is
// transfer compression, not decimation, quantization or material simplification.
const modelDir = join(out, 'assets', 'immersive', 'model')
const compressedModels = []
let originalModelBytes = 0
let transmittedModelBytes = 0
if (existsSync(modelDir)) {
  for (const name of ['seat', 'dashboard', 'controls', 'structure', 'shell', 'glass']) {
    const rawPath = join(modelDir, name + '.glb')
    if (!existsSync(rawPath)) continue
    const rawBytes = statSync(rawPath).size
    originalModelBytes += rawBytes
    const gzipPath = rawPath + '.gz'
    try {
      await pipeline(createReadStream(rawPath), createGzip({level:9}), createWriteStream(gzipPath))
      const zippedBytes = statSync(gzipPath).size
      if (zippedBytes <= rawBytes * .92) {
        compressedModels.push(name)
        transmittedModelBytes += zippedBytes
      } else {
        transmittedModelBytes += rawBytes
        rmSync(gzipPath,{force:true})
      }
    } catch(error) {
      transmittedModelBytes += rawBytes
      rmSync(gzipPath,{force:true})
      console.warn('[ORBITA Pages] gzip unavailable for',name,error)
    }
  }
  // Local standalone remains raw-only; ONLY this deployed copy opts in.
  if(compressedModels.length) {
    const file = join(out,'assets','immersive','index.html')
    if(existsSync(file)){
      const original = readFileSync(file,'utf8')
      const meta = '<meta name="orbita-glb-gzip" content="' + compressedModels.join(',') + '">'
      if(!original.includes('name="orbita-glb-gzip"')){
        if(!/<head[^>]*>/i.test(original))throw Error('HX-9 HTML head unavailable')
        writeFileSync(file,original.replace(/<head[^>]*>/i,tag=>tag+meta))
      }
    }
  }
}

const oversized = oversizedPagesAssets(out)
if (oversized.length) {
  const files = oversized.map(({ path, bytes }) => `  ${path}: ${(bytes / 1024 / 1024).toFixed(2)} MiB`).join('\n')
  throw new Error(`Cloudflare Pages rejects assets over ${PAGES_MAX_ASSET_BYTES / 1024 / 1024} MiB. Reduce these files before deploying:\n${files}`)
}

// Cloudflare Pages headers. The document is the whole site and it changes on
// every deploy, so it always revalidates. Everything else here is media: the
// models are 69 MiB and the films and photographs 170 MiB, and a visitor who
// comes back twice should not pay for them twice. No wildcard over /assets —
// the cockpit's own index.html lives in there and must stay fresh.
const headerRules = [
  '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n',
  '/\n  Cache-Control: no-cache, must-revalidate\n',
  '/index.html\n  Cache-Control: no-cache, must-revalidate\n',
  '/assets/immersive/index.html\n  Cache-Control: no-cache, must-revalidate\n',
  '/assets/immersive/src/*\n  Cache-Control: public, max-age=86400\n',
  '/assets/immersive/fonts/*\n  Cache-Control: public, max-age=2592000\n',
  '/assets/immersive/model/*.glb\n  Cache-Control: public, max-age=2592000\n',
  compressedModels.length
    ? '/assets/immersive/model/*.glb.gz\n  Content-Type: application/gzip\n  Cache-Control: public, max-age=2592000\n'
    : '',
  '/assets/immersive/portfolio/*\n  Cache-Control: public, max-age=2592000\n',
  '/vendor/*\n  Cache-Control: public, max-age=2592000\n',
  '/portfolio/*\n  Cache-Control: public, max-age=2592000\n',
  '/reality/*\n  Cache-Control: public, max-age=2592000\n',
  '/og-card.png\n  Cache-Control: public, max-age=604800\n',
  '/favicon.svg\n  Cache-Control: public, max-age=604800\n',
]
writeFileSync(join(out, '_headers'), headerRules.filter(Boolean).join('\n'))
if (compressedModels.length)
  console.log('[ORBITA Pages] Original HX-9', (originalModelBytes / 1048576).toFixed(2), 'MiB | lossless wire',
    (transmittedModelBytes / 1048576).toFixed(2), 'MiB | sidecars', compressedModels.join(','))
console.log(`[ORBITA Pages] Ready: ${out} — standalone HTML ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MiB`)
console.log('[ORBITA Pages] Build output: dist-pages | Production branch: main')
