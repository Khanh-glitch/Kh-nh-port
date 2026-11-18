import { EXHIBITS } from '../../layout'
import { SEAT_COLUMNS, SEAT_ROWS, SEAT_TIERS } from './seatLayout'

// Every seat in the bank, not just one. The layout comes from the room itself
// (`cinema/Architecture`), so the eye lands on a real cushion instead of a
// remembered coordinate that can drift away from the chairs.
export const SEAT_EYE_ABOVE_TIER = 1.13
/** The picture, in the room's own coordinates. */
export const SCREEN_LOCAL: [number, number, number] = [0, 2.95, -5.8]
/** The screen panel is 8.4 × 3.8 m; the chooser is laid out inside it. */
export const SCREEN_HALF_W = 4.2
export const SCREEN_HALF_H = 1.9

export type Seat = {
  id: number
  side: number
  row: number
  column: number
  /** Eye position while sitting, in the room's own coordinates. */
  local: [number, number, number]
  /** Heading that puts the picture dead ahead. */
  yaw: number
  /** Pitch that does the same vertically. */
  pitch: number
  /** Where the feet land when standing up: the aisle, level with this row. */
  aisle: [number, number, number]
}

export const SEATS: Seat[] = (() => {
  const out: Seat[] = []
  const c = Math.cos(EXHIBITS.cinema.rotY)
  const s = Math.sin(EXHIBITS.cinema.rotY)
  let id = 0
  for (const side of [-1, 1]) {
    for (let row = 0; row < SEAT_ROWS.length; row += 1) {
      for (const column of SEAT_COLUMNS) {
        const x = side * column
        const y = SEAT_TIERS[row] + SEAT_EYE_ABOVE_TIER
        const z = SEAT_ROWS[row]
        const dx = SCREEN_LOCAL[0] - x
        const dz = SCREEN_LOCAL[2] - z
        const len = Math.hypot(dx, dz)
        const lx = dx / len
        const lz = dz / len
        const wx = lx * c + lz * s
        const wz = -lx * s + lz * c
        out.push({
          id,
          side,
          row,
          column,
          local: [x, y, z],
          yaw: Math.atan2(-wx, -wz),
          pitch: Math.atan2(SCREEN_LOCAL[1] - y, len),
          aisle: [side * 1.05, 1.7, z],
        })
        id += 1
      }
    }
  }
  return out
})()

/** Right bank, inner column, middle row — the seat this used to be nailed to. */
export const DEFAULT_SEAT = Math.max(0, SEATS.findIndex(
  (seat) => seat.side === 1 && seat.row === 1 && seat.column === SEAT_COLUMNS[0],
))

