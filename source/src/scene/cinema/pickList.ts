import { FONT } from '../../gfx'
import { film } from './ambientFilm'
import { SCREEN_HALF_H, SCREEN_HALF_W, SCREEN_LOCAL } from './seats'

/** The picture's own pixel space. The list is painted here, so the row the eye
 *  reads and the row the crosshair picks share one coordinate system. */
export const PICK_W = 1024
export const PICK_H = 450
export const PICK_ROW_TOP = 138
export const PICK_ROW_H = 44

/** Which listed row sits at `v` (0 = top of the picture, 1 = bottom), or −1. */
export function pickRowAt(v: number, count: number): number {
  if (!(v >= 0 && v <= 1)) return -1
  const row = Math.floor((v * PICK_H - PICK_ROW_TOP) / PICK_ROW_H)
  return row >= 0 && row < count ? row : -1
}

/** Where the crosshair lands on the picture, in the picture's own space.
 *
 *  `eye` and `dir` are the sitting visitor's eye and heading in the room's
 *  coordinates; the screen is a plane at `SCREEN_LOCAL`. Returns the row under
 *  the crosshair (−1 when the aim misses the picture), plus the `u`/`v` it hit,
 *  so a caller can tell "off the side" from "above the list". */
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
  return { row: pickRowAt(v, count), u, v }
}

export type PickListFrame = {
  /** Seconds, used by the ambient reel that sits behind the scrim. */
  t: number
  /** Row under the crosshair, or −1. */
  aimRow: number
  rows: string[]
  /** Heading over the list. The chooser says CHỌN PHIM; the lobby, which is
   *  seen from anywhere in the room before anybody has sat down, says what the
   *  screen is for. */
  headline?: string
  /** One line along the bottom, under the list. */
  footer?: string
}

/** Paint the choosing screen: a dimmed still of the room's own reel, then the
 *  six films, with the aimed row lit the way a cursor row would be. */
export function drawPickList(ctx: CanvasRenderingContext2D, frame: PickListFrame) {
  const {
    t,
    aimRow,
    rows,
    headline = 'CHỌN PHIM',
    footer = 'NGẮM MỘT DÒNG RỒI BẤM · HOẶC PHÍM 1–6 · ESC ĐỨNG DẬY',
  } = frame
  const w = PICK_W
  const h = PICK_H

  ctx.save()
  film(ctx, w, h, t, 0, t)
  ctx.restore()
  const scrim = ctx.createLinearGradient(0, 0, 0, h)
  scrim.addColorStop(0, 'rgba(4,7,13,0.93)')
  scrim.addColorStop(0.55, 'rgba(4,7,13,0.86)')
  scrim.addColorStop(1, 'rgba(4,7,13,0.96)')
  ctx.fillStyle = scrim
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#ff4d4d'
  ctx.fillRect(56, 44, 5, 58)
  ctx.font = `700 18px ${FONT}`
  ctx.fillStyle = '#ff9090'
  ctx.fillText('HX—9 / RẠP PHIM', 78, 60)
  ctx.font = `800 44px ${FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.fillText(headline, 76, 102)

  rows.forEach((label, i) => {
    const top = PICK_ROW_TOP + i * PICK_ROW_H
    const on = aimRow === i
    if (on) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)'
      ctx.fillRect(56, top, w - 112, PICK_ROW_H - 4)
      ctx.fillStyle = '#ffb377'
      ctx.fillRect(56, top, 4, PICK_ROW_H - 4)
    }
    ctx.strokeStyle = on ? 'rgba(255,179,119,0.45)' : 'rgba(255,255,255,0.11)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(56, top + PICK_ROW_H - 4)
    ctx.lineTo(w - 56, top + PICK_ROW_H - 4)
    ctx.stroke()

    ctx.font = `800 17px ${FONT}`
    ctx.fillStyle = on ? '#ffb377' : 'rgba(255,255,255,0.4)'
    ctx.fillText(String(i + 1).padStart(2, '0'), 66, top + 27)

    // Leave room for the play tag on the aimed row so a long title never runs
    // under it.
    const room = on ? 152 : 0
    ctx.font = `600 23px ${FONT}`
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.82)'
    let text = label
    while (text.length > 8 && ctx.measureText(text).width > w - 112 - 46 - room) {
      text = text.slice(0, -1)
    }
    if (text !== label) text = text.replace(/[\s·,.-]+$/, '') + '…'
    ctx.fillText(text, 108, top + 28)

    if (on) {
      ctx.font = `800 15px ${FONT}`
      ctx.fillStyle = '#ffb377'
      ctx.textAlign = 'right'
      ctx.fillText('▶ CHIẾU', w - 72, top + 27)
      ctx.textAlign = 'left'
    }
  })

  // The reel's own footer (reel name, timecode) must not sit under the keys.
  ctx.fillStyle = 'rgba(4,7,13,0.98)'
  ctx.fillRect(0, h - 42, w, 42)
  ctx.strokeStyle = 'rgba(255,255,255,0.09)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(56, h - 42)
  ctx.lineTo(w - 56, h - 42)
  ctx.stroke()

  ctx.font = `600 15px ${FONT}`
  ctx.fillStyle = 'rgba(255,255,255,0.46)'
  ctx.fillText(footer, 56, h - 22)
}
