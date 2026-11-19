#!/usr/bin/env node
/**
 * Panel-sized copies of the owner's performance photographs.
 *
 * The eight originals are 1800×1200 up to 1299×2309 and total 3.9 MB. Two of
 * them are over a megabyte, and the corridor asks for all eight the moment a
 * visitor walks into it. A 3D panel is 4.35 × 2.75 units on screen; it cannot
 * use that resolution, and the visitor does not need to download it to look at
 * a thumbnail.
 *
 * So each photo keeps its original as `url` — that is what a click opens, byte
 * for byte as the owner sent it — and gets a `texture` derivative here: long
 * edge 1600 px, JPEG quality 82, metadata stripped. Nothing is cropped, nothing
 * is retouched, and the original is never overwritten.
 *
 *   node scripts/build-photo-panels.mjs
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const showsPath = resolve(root, 'source/src/stage/shows.ts')
const source = readFileSync(showsPath, 'utf8')

const block = /export const PERFORMANCE_PHOTOS: Photo\[\] = \[([\s\S]*?)\n\]/.exec(source)
if (!block) throw new Error('shows.ts has no PERFORMANCE_PHOTOS')

const urls = [...block[1].matchAll(/\{ url: '([^']+)'/g)].map((m) => m[1])
if (urls.length !== 28) throw new Error(`expected 28 performance photographs, found ${urls.length}`)

/** './portfolio/…' is served from source/public; './assets/…' lives at the repo root. */
const onDisk = (url) =>
  url.startsWith('./portfolio/') ? resolve(root, 'source/public', url.slice(2)) : resolve(root, url.slice(2))

/** Below this, a derivative would save nothing worth the extra request. */
const WORTH_IT = 300 * 1024

const derivativeOf = (from) => resolve(dirname(from), basename(from, extname(from)) + '-panel.jpg')

let made = 0
let saved = 0
const small = []
for (const url of urls) {
  const from = onDisk(url)
  if (!existsSync(from)) throw new Error(`missing photograph: ${url} (${from})`)
  const before = statSync(from).size
  if (before <= WORTH_IT) {
    small.push(url)
    continue
  }
  const to = derivativeOf(from)
  const attempts = [
    ['1600x1600>', '82'],
    ['1200x1200>', '78'],
    ['1000x1000>', '74'],
  ]
  const fresh = existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs && statSync(to).size < before
  if (!fresh) {
    for (const [size, quality] of attempts) {
      execFileSync('convert', [from, '-resize', size, '-quality', quality, '-strip', to])
      if (statSync(to).size < before) break
    }
    made += 1
  }
  const after = statSync(to).size
  if (after >= before) throw new Error(`derivative is not smaller than the original: ${to}`)
  saved += before - after
}

console.log(
  `HX9_PHOTO_PANELS_READY: ${urls.length} ảnh, ${made} dựng mới, ${small.length} ảnh nhỏ dùng thẳng tệp gốc, tiết kiệm ${(saved / 1048576).toFixed(2)} MiB khi vào hành lang`,
)
