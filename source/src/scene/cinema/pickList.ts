import { FONT } from '../../gfx'
import { SCREEN_HALF_H, SCREEN_HALF_W, SCREEN_LOCAL } from './seats'

/** The picture's own pixel space. The grid is painted here, so the card the eye
 *  reads and the card the crosshair picks share one coordinate system. */
export const PICK_W = 1024
export const PICK_H = 450
export const GRID_LEFT = 56
export const GRID_RIGHT = PICK_W - 56
export const GRID_TOP = 112
export const GRID_BOTTOM = PICK_H - 42
export const GRID_GAP_X = 18
export const GRID_GAP_Y = 14

export function gridLayout(count: number): { cols: number; rows: number } {
  if (count <= 1) return { cols: 1, rows: 1 }
  if (count <= 3) return { cols: count, rows: 1 }
  if (count === 4) return { cols: 2, rows: 2 }
  if (count <= 6) return { cols: 3, rows: 2 }
  if (count <= 8) return { cols: 4, rows: 2 }
  const cols = 3
  return { cols, rows: Math.ceil(count / cols) }
}

export function tileRect(index: number, count: number): { x: number; y: number; w: number; h: number; col: number; row: number } {
  const { cols, rows } = gridLayout(count)
  const col = index % cols
  const row = Math.floor(index / cols)
  const w = (GRID_RIGHT - GRID_LEFT - (cols - 1) * GRID_GAP_X) / cols
  const h = (GRID_BOTTOM - GRID_TOP - (rows - 1) * GRID_GAP_Y) / rows
  return {
    x: GRID_LEFT + col * (w + GRID_GAP_X),
    y: GRID_TOP + row * (h + GRID_GAP_Y),
    w,
    h,
    col,
    row,
  }
}

/** Which listed card sits at `(u, v)` (`0..1` from top-left), or −1. */
export function pickTileAt(u: number, v: number, count: number): number {
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1) || count <= 0) return -1
  const px = u * PICK_W
  const py = v * PICK_H
  for (let i = 0; i < count; i++) {
    const r = tileRect(i, count)
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i
  }
  return -1
}

/** Where the crosshair lands on the picture, in the picture's own space. */
export function aimOnPicture(
  eye: readonly [number, number, number],
  dir: readonly [number, number, number],
  count: number,
): { row: number; u: number; v: number } {
  const miss = { row: -1, u: -1, v: -1 }
  if (!(dir[2] < -0.05)) return miss
  const distance = (SCREEN_LOCAL[2] - eye[2]) / dir[2]
  if (!(distance > 0.4 && distance < 40)) return miss
  const x = eye[0] + dir[0] * distance
  const y = eye[1] + dir[1] * distance
  const u = (x + SCREEN_HALF_W) / (2 * SCREEN_HALF_W)
  const v = 1 - (y - (SCREEN_LOCAL[1] - SCREEN_HALF_H)) / (2 * SCREEN_HALF_H)
  if (!(u >= 0 && u <= 1)) return { row: -1, u, v }
  return { row: pickTileAt(u, v, count), u, v }
}

export type PickListFrame = {
  /** Seconds, retained for callers; the programme itself is static until changed. */
  t: number
  /** Card under the crosshair, or −1. */
  aimRow: number
  rows: string[]
  /** Optional preview thumbnails aligned with `rows`. */
  thumbs?: (HTMLImageElement | null)[]
  /** Heading over the grid. */
  headline?: string
  /** One line along the bottom, under the grid. */
  footer?: string
}

/** Paint the physical projector screening programme in the warm obsidian and
 *  champagne-brass Cinémathèque palette — architectural film plates melting
 *  smoothly into typography, zero thick neon boxes. */
export function drawPickList(ctx: CanvasRenderingContext2D, frame: PickListFrame) {
  const {
    aimRow,
    rows,
    thumbs,
    headline = 'CHỌN PHIM',
    footer = 'NGẮM THẺ PHIM RỒI BẤM · HOẶC PHÍM 1–8 · E / ESC ĐỨNG DẬY',
  } = frame
  const w = PICK_W
  const h = PICK_H

  // Warm obsidian atmospheric velvet projection backdrop.
  const scrim = ctx.createRadialGradient(w * 0.24, 0, 20, w * 0.5, h * 0.55, w * 0.78)
  scrim.addColorStop(0, '#191412')
  scrim.addColorStop(0.5, '#0b0c12')
  scrim.addColorStop(1, '#040508')
  ctx.fillStyle = scrim
  ctx.fillRect(0, 0, w, h)

  // Hairline header datum fading gently across the screen width.
  const topRule = ctx.createLinearGradient(GRID_LEFT, 0, GRID_RIGHT, 0)
  topRule.addColorStop(0, 'rgba(229,198,141,0.88)')
  topRule.addColorStop(0.45, 'rgba(229,198,141,0.28)')
  topRule.addColorStop(1, 'rgba(229,198,141,0.0)')
  ctx.fillStyle = topRule
  ctx.fillRect(GRID_LEFT, 102, GRID_RIGHT - GRID_LEFT, 1.5)

  // Header editorial typography.
  ctx.textAlign = 'left'
  ctx.fillStyle = '#e5c68d'
  ctx.fillRect(GRID_LEFT, 42, 3, 52)
  ctx.font = `600 13px ${FONT}`
  ctx.fillStyle = 'rgba(229,198,141,0.86)'
  ctx.fillText('MENNIVERSE   /   CINÉMATHÈQUE', GRID_LEFT + 20, 56)
  ctx.font = `700 32px ${FONT}`
  ctx.fillStyle = '#f8f4ec'
  ctx.fillText(headline, 76, 94)

  // Subtle right-aligned programme count.
  ctx.textAlign = 'right'
  ctx.font = `600 13px ${FONT}`
  ctx.fillStyle = 'rgba(248,244,236,0.48)'
  ctx.fillText(
    aimRow >= 0
      ? `${String(aimRow + 1).padStart(2, '0')} / ${String(rows.length).padStart(2, '0')}`
      : `${String(rows.length).padStart(2, '0')} TÁC PHẨM`,
    GRID_RIGHT,
    92,
  )

  rows.forEach((label, i) => {
    const { x, y, w: cw, h: ch } = tileRect(i, rows.length)
    const on = aimRow === i
    const anyAim = aimRow >= 0
    const titleH = 44

    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, cw, ch)
    ctx.clip()

    // Full-bleed film still framed edge-to-edge with cinematic depth veil.
    const img = thumbs?.[i]
    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const zoom = on ? 1.055 : 1.0
      const scale = Math.max(cw / iw, ch / ih) * zoom
      const dw = iw * scale
      const dh = ih * scale
      ctx.drawImage(img, x + (cw - dw) / 2, y + (ch - dh) / 2, dw, dh)
      // Calm selective dimming on non-aimed plates directs attention cleanly.
      const veilAlpha = on ? 0.04 : anyAim ? 0.44 : 0.24
      ctx.fillStyle = `rgba(5,6,10,${veilAlpha})`
      ctx.fillRect(x, y, cw, ch)
    } else {
      const fallback = ctx.createLinearGradient(x, y, x + cw, y + ch)
      fallback.addColorStop(0, on ? '#221c18' : '#11131a')
      fallback.addColorStop(1, '#06070b')
      ctx.fillStyle = fallback
      ctx.fillRect(x, y, cw, ch)
    }

    // Feathered bottom gradient melding still seamlessly into title typography.
    const fade = ctx.createLinearGradient(0, y + ch - titleH - 36, 0, y + ch)
    fade.addColorStop(0, 'rgba(5,6,10,0)')
    fade.addColorStop(0.55, on ? 'rgba(18,14,10,0.82)' : 'rgba(6,7,11,0.82)')
    fade.addColorStop(1, on ? 'rgba(20,15,10,0.97)' : 'rgba(5,6,10,0.96)')
    ctx.fillStyle = fade
    ctx.fillRect(x, y + ch - titleH - 36, cw, titleH + 36)

    // Subtle top gradient anchoring reel index numeral without a chunky badge pill.
    const topFade = ctx.createLinearGradient(0, y, 0, y + 34)
    topFade.addColorStop(0, 'rgba(4,5,8,0.68)')
    topFade.addColorStop(1, 'rgba(4,5,8,0)')
    ctx.fillStyle = topFade
    ctx.fillRect(x, y, cw, 34)

    // Quiet monospaced reel number (top-left).
    ctx.textAlign = 'left'
    ctx.font = `700 12px ${FONT}`
    ctx.fillStyle = on ? '#f2d6a0' : 'rgba(248,244,236,0.68)'
    ctx.fillText(String(i + 1).padStart(2, '0'), x + 10, y + 20)

    // Restrained play cue when aimed (top-right).
    if (on) {
      ctx.textAlign = 'right'
      ctx.font = `700 11.5px ${FONT}`
      ctx.fillStyle = '#f2d6a0'
      ctx.fillText('▶  CHIẾU', x + cw - 10, y + 20)
    }

    // Editorial film title.
    ctx.textAlign = 'left'
    ctx.font = `${on ? '700' : '600'} 14px ${FONT}`
    ctx.fillStyle = on ? '#fffcf5' : 'rgba(244,240,234,0.86)'
    const words = label.split(' ')
    const lines: string[] = []
    let line = ''
    for (const word of words) {
      if (line && ctx.measureText(line + ' ' + word).width > cw - 20) {
        lines.push(line)
        line = word
      } else line += (line ? ' ' : '') + word
    }
    if (line) lines.push(line)
    const shown = lines.slice(0, 2)
    const baseY = y + ch - (shown.length === 2 ? 25 : 14)
    shown.forEach((text, j) => {
      let fitted = text
      if (j === 1 && lines.length > 2) fitted += '…'
      while (fitted.length > 2 && ctx.measureText(fitted).width > cw - 20) fitted = fitted.slice(0, -2) + '…'
      ctx.fillText(fitted, x + 10, baseY + j * 16)
    })

    // Illuminated champagne-brass bottom datum rule on aimed plate; subtle hairline otherwise.
    ctx.fillStyle = on ? '#efd199' : 'rgba(255,255,255,0.14)'
    ctx.fillRect(x, y + ch - (on ? 3 : 1), cw, on ? 3 : 1)
    if (on) {
      ctx.fillStyle = 'rgba(239,209,153,0.45)'
      ctx.fillRect(x, y, cw, 1)
    }

    ctx.restore()
  })

  // Quiet bottom hairline & foot colophon.
  const footRule = ctx.createLinearGradient(GRID_LEFT, 0, GRID_RIGHT, 0)
  footRule.addColorStop(0, 'rgba(255,255,255,0.14)')
  footRule.addColorStop(0.75, 'rgba(255,255,255,0.08)')
  footRule.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = footRule
  ctx.fillRect(GRID_LEFT, h - 34, GRID_RIGHT - GRID_LEFT, 1)

  ctx.textAlign = 'left'
  ctx.font = `600 12px ${FONT}`
  ctx.fillStyle = 'rgba(236,230,220,0.48)'
  ctx.fillText(footer, GRID_LEFT, h - 14)
}
