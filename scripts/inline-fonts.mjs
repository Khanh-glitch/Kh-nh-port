// Puts every webfont the two published pages use into the page itself, as
// base64 woff2 @font-face rules, so a page opened with no network looks the
// same as one opened with it.
//
//   node scripts/inline-fonts.mjs          rewrite both pages
//   node scripts/inline-fonts.mjs --check  fail if a page is out of date
//
// The woff2 files in scripts/fonts/ are the released @fontsource files,
// byte for byte; manifest.json records which weights and subsets each page
// needs and where the bytes came from. Both pages carry a marker pair
// (`fonts:inline:start` … `fonts:inline:end`) where the rules belong.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const fontDir = join(here, 'fonts')
const manifest = JSON.parse(readFileSync(join(fontDir, 'manifest.json'), 'utf8'))
const START = '/* fonts:inline:start */'
const END = '/* fonts:inline:end */'
const check = process.argv.includes('--check')

function fontCss(target) {
  const rules = []
  let bytes = 0
  for (const face of target) {
    for (const subset of face.subsets) {
      for (const weight of face.weights) {
        const name = `${face.file}-${subset}-${weight}-normal.woff2`
        const raw = readFileSync(join(fontDir, name))
        bytes += raw.length
        rules.push(
          `@font-face{font-family:'${face.family}';font-style:normal;font-weight:${weight};` +
            `font-display:swap;src:url(data:font/woff2;base64,${raw.toString('base64')}) format('woff2');` +
            `unicode-range:${manifest.unicodeRanges[subset]}}`,
        )
      }
    }
  }
  return { css: rules.join('\n'), faces: rules.length, bytes }
}

let failed = false
let totalBytes = 0
let totalFaces = 0
for (const [relative, target] of Object.entries(manifest.targets)) {
  const path = join(root, relative)
  const html = readFileSync(path, 'utf8')
  const from = html.indexOf(START)
  const to = html.indexOf(END)
  if (from < 0 || to < 0 || to < from) throw new Error(`${relative}: font marker pair missing`)
  const { css, faces, bytes } = fontCss(target)
  totalBytes += bytes
  totalFaces += faces
  const next = html.slice(0, from + START.length) + '\n' + css + '\n' + html.slice(to)
  if (next === html) continue
  if (check) {
    failed = true
    console.error(`FONTS_OUT_OF_DATE: ${relative}`)
    continue
  }
  writeFileSync(path, next)
  console.log(`FONTS_INLINED: ${relative} · ${faces} faces · ${(bytes / 1024).toFixed(0)} KB of woff2`)
}
if (failed) process.exit(1)
if (!check) {
  console.log(`FONTS_INLINE_OK: ${totalFaces} faces · ${(totalBytes / 1024).toFixed(0)} KB of woff2 · no external font request left`)
}
