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
  if (count === 8) return { cols: 4, rows: 2 }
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

/** Where the crosshair lands on the picture, in the picture's own space.
 *
 *  `eye` and `dir` are the sitting visitor's eye and heading in the room's
 *  coordinates; the screen is a plane at `SCREEN_LOCAL`. Returns the card under
 *  the crosshair (−1 when the aim misses the picture), plus the `u`/`v` it hit. */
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
  /** Heading over the grid. The chooser says CHỌN PHIM; the lobby, which is
   *  seen from anywhere in the room before anybody has sat down, says what the
   *  screen is for. */
  headline?: string
  /** One line along the bottom, under the grid. */
  footer?: string
}

function roundClip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Paint the physical projector programme from original film stills, never a
 *  synthetic movie. The aimed card uses the same geometry as pickTileAt. */
export function drawPickList(ctx: CanvasRenderingContext2D, frame: PickListFrame) {
  const {
    aimRow,
    rows,
    thumbs,
    headline = 'CHỌN PHIM',
    footer = 'NGẮM THẺ PHIM RỒI BẤM · HOẶC PHÍM 1–6 · E / ESC ĐỨNG DẬY',
  } = frame
  const w = PICK_W
  const h = PICK_H

  const scrim = ctx.createLinearGradient(0, 0, 0, h)
  scrim.addColorStop(0, '#071019')
  scrim.addColorStop(0.55, '#101d29')
  scrim.addColorStop(1, '#050a11')
  ctx.fillStyle = scrim
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#d7b984'
  ctx.fillRect(56, 44, 5, 58)
  ctx.font = `700 18px ${FONT}`
  ctx.fillStyle = '#d7b984'
  ctx.fillText('MENNIVERSE  /  CINÉMATHÈQUE', 78, 52)
  ctx.font = `700 36px ${FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.fillText(headline, 76, 94)

  rows.forEach((label, i) => {
    const { x, y, w: cw, h: ch } = tileRect(i, rows.length)
    const on = aimRow === i
    const radius = 8
    const titleH = 48
    const thumbH = ch - titleH

    ctx.save()
    roundClip(ctx, x, y, cw, ch, radius)
    ctx.clip()

    // Card base
    ctx.fillStyle = on ? '#1a2335' : '#0b101b'
    ctx.fillRect(x, y, cw, ch)

    // Thumbnail preview area (cover fit)
    const img = thumbs?.[i]
    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const scale = Math.max(cw / iw, thumbH / ih)
      const dw = iw * scale
      const dh = ih * scale
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, cw, thumbH)
      ctx.clip()
      ctx.drawImage(img, x + (cw - dw) / 2, y + (thumbH - dh) / 2, dw, dh)
      if (!on) {
        ctx.fillStyle = 'rgba(4,7,13,0.22)'
        ctx.fillRect(x, y, cw, thumbH)
      }
      ctx.restore()
    } else {
      const fallback = ctx.createLinearGradient(x, y, x + cw, y + thumbH)
      fallback.addColorStop(0, '#141d2e')
      fallback.addColorStop(1, '#090d16')
      ctx.fillStyle = fallback
      ctx.fillRect(x, y, cw, thumbH)
    }

    // Subtle bottom fade into title bar
    const fade = ctx.createLinearGradient(0, y + thumbH - 28, 0, y + thumbH)
    fade.addColorStop(0, 'rgba(8,12,20,0)')
    fade.addColorStop(1, 'rgba(8,12,20,0.92)')
    ctx.fillStyle = fade
    ctx.fillRect(x, y + thumbH - 28, cw, 28)

    // Bottom title bar
    ctx.fillStyle = on ? 'rgba(34,26,20,0.96)' : 'rgba(8,12,20,0.94)'
    ctx.fillRect(x, y + thumbH, cw, titleH)

    // Index badge (top-left)
    const idxText = String(i + 1).padStart(2, '0')
    ctx.fillStyle = on ? '#e6c792' : 'rgba(4,7,13,0.78)'
    ctx.beginPath()
    ctx.roundRect(x + 8, y + 8, 34, 22, 6)
    ctx.fill()
    ctx.font = `800 13px ${FONT}`
    ctx.fillStyle = on ? '#090d16' : 'rgba(255,255,255,0.88)'
    ctx.textAlign = 'center'
    ctx.fillText(idxText, x + 25, y + 23)

    // Play badge when aimed (top-right)
    if (on) {
      ctx.fillStyle = '#e6c792'
      ctx.beginPath()
      ctx.roundRect(x + cw - 86, y + 8, 78, 22, 6)
      ctx.fill()
      ctx.font = `800 12px ${FONT}`
      ctx.fillStyle = '#090d16'
      ctx.fillText('▶ CHIẾU', x + cw - 47, y + 23)
    }

    // Card title
    ctx.textAlign = 'left'
    ctx.font = `700 15px ${FONT}`
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.86)'
    const words = label.split(' ')
    const lines: string[] = []
    let line = ''
    for(const word of words){
      if(line && ctx.measureText(line+' '+word).width>cw-20){lines.push(line);line=word}
      else line+=(line?' ':'')+word
    }
    if(line)lines.push(line)
    lines.slice(0,2).forEach((text,j)=>{
      let fitted=text
      if(j===1 && lines.length>2)fitted+='…'
      while(fitted.length>2 && ctx.measureText(fitted).width>cw-20)fitted=fitted.slice(0,-2)+'…'
      ctx.fillText(fitted,x+10,y+thumbH+19+j*18)
    })

    ctx.restore()

    // Crisp outer border
    ctx.save()
    roundClip(ctx, x, y, cw, ch, radius)
    ctx.strokeStyle = on ? '#e6c792' : 'rgba(255,255,255,0.16)'
    ctx.lineWidth = on ? 3 : 1.5
    ctx.stroke()
    ctx.restore()
  })

  // Footer strip
  ctx.fillStyle = 'rgba(4,7,13,0.98)'
  ctx.fillRect(0, h - 42, w, 42)
  ctx.strokeStyle = 'rgba(255,255,255,0.09)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(56, h - 42)
  ctx.lineTo(w - 56, h - 42)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = `600 15px ${FONT}`
  ctx.fillStyle = 'rgba(255,255,255,0.46)'
  ctx.fillText(footer, 56, h - 22)
}
