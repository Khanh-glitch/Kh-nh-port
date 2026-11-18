#!/usr/bin/env node
/**
 * Draws the picture that appears when the portfolio link is pasted somewhere.
 *
 *   node scripts/build-og-card.mjs
 *
 * Writes source/public/og-card.png (1200×630), which build-pages copies to the
 * site root. Same canvas library as the panel check, no extra dependency.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let createCanvas
let GlobalFonts
try {
  ({ createCanvas, GlobalFonts } = await import('@napi-rs/canvas'))
} catch {
  for (const base of [process.cwd(), root]) {
    try {
      ({ createCanvas, GlobalFonts } = createRequire(resolve(base, 'package.json'))('@napi-rs/canvas'))
      break
    } catch { /* try the next base */ }
  }
}
if (!createCanvas) {
  console.error('Missing @napi-rs/canvas. Run: npm i --no-save @napi-rs/canvas')
  process.exit(1)
}

const W = 1200
const H = 630
// The card is drawn in the same face the page sets its own text in, from the
// very woff2 files the page embeds — so a link preview and the site it opens
// are one document, not two house styles.
const fontDir = resolve(dirname(fileURLToPath(import.meta.url)), 'fonts')
for (const file of [
  'be-vietnam-pro-vietnamese-400-normal.woff2', 'be-vietnam-pro-latin-400-normal.woff2',
  'be-vietnam-pro-vietnamese-600-normal.woff2', 'be-vietnam-pro-latin-600-normal.woff2',
  'be-vietnam-pro-vietnamese-700-normal.woff2', 'be-vietnam-pro-latin-700-normal.woff2',
  'be-vietnam-pro-vietnamese-800-normal.woff2', 'be-vietnam-pro-latin-800-normal.woff2',
  'space-grotesk-vietnamese-700-normal.woff2', 'space-grotesk-latin-700-normal.woff2',
]) {
  GlobalFonts.registerFromPath(resolve(fontDir, file), 'ORBITA Text')
}
const FONT = '"Be Vietnam Pro", "ORBITA Text", system-ui, sans-serif'
const canvas = createCanvas(W, H)
const c = canvas.getContext('2d')

// Background: the same near-black the site opens on, with one soft cyan bloom.
c.fillStyle = '#050916'
c.fillRect(0, 0, W, H)
const bloom = c.createRadialGradient(W * 0.78, H * 0.18, 0, W * 0.78, H * 0.18, W * 0.62)
bloom.addColorStop(0, 'rgba(127,220,255,0.20)')
bloom.addColorStop(1, 'rgba(127,220,255,0)')
c.fillStyle = bloom
c.fillRect(0, 0, W, H)

// Accent bar + kicker, matching the panel cards.
c.fillStyle = '#7fdcff'
c.fillRect(80, 96, 6, 54)
c.font = `700 22px ${FONT}`
c.fillStyle = '#7fdcff'
c.fillText('HỒ SƠ TƯƠNG TÁC', 110, 120)

c.fillStyle = '#ffffff'
c.font = `800 86px ${FONT}`
c.fillText('LÊ QUỐC KHÁNH', 80, 258)

c.fillStyle = 'rgba(255,255,255,0.78)'
c.font = `500 30px ${FONT}`
c.fillText('Sản xuất nội dung · tổ chức sự kiện · thiết kế trải nghiệm số.', 80, 322)

// The three numbers the profile leads with.
const stats = [
  ['1,1M', 'lượt xem một video'],
  ['4.000+', 'người theo dõi'],
  ['19', 'hồ sơ đã làm'],
]
// Three fixed columns: the labels are longer than the numbers, so the spacing
// is set by the widest label, not by 250 px that only suited the digits.
const columns = [80, 460, 840]
stats.forEach(([value, label], i) => {
  const x = columns[i]
  c.textAlign = 'left'
  c.fillStyle = '#7fdcff'
  c.font = `800 52px ${FONT}`
  c.fillText(value, x, 452)
  c.fillStyle = 'rgba(255,255,255,0.68)'
  c.font = `600 18px ${FONT}`
  c.fillText(label.toUpperCase(), x, 486)
})

c.fillStyle = 'rgba(255,255,255,0.62)'
c.font = `500 22px ${FONT}`
c.fillText('Buồng lái HX—9 rồi một hòn đảo 3D.', 80, 566)

mkdirSync(resolve(root, 'source/public'), { recursive: true })
const out = resolve(root, 'source/public/og-card.png')
writeFileSync(out, canvas.toBuffer('image/png'))
console.log('OG_CARD_WRITTEN', out, `${W}×${H}`)
