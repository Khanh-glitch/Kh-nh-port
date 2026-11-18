/**
 * What the cinema projector is showing, decided in one place.
 *
 * The projector used to be painted on one condition only — the visitor had to
 * be facing the room — and only when no film was selected. Everything else was
 * a black rectangle: a selected film whose nine-megabyte teaser had not decoded
 * its first frame yet, an embedded Drive film, a visitor who walked in from the
 * side. The owner's report was exact: "rạp phim không hiện gì".
 *
 * So the choice is a function of six facts and nothing else, which means a test
 * can walk every state here without a GPU:
 *
 *   frozen  — HEX (or any other room) owns the world; do not touch the canvas
 *   film    — a same-origin film is playing on the screen mesh, and it has
 *             painted at least one frame (`filmReady`), so the video texture
 *             owns the pixels
 *   embed   — a Drive film is on the screen; the iframe layer owns it
 *   chooser — the visitor is seated with the list up; rows track the crosshair
 *   reel    — no film on, the visitor is facing the room: the ambient reel
 *   lobby   — no film on, the visitor is anywhere else: a still list and one
 *             line inviting him to sit. Never a blank screen.
 *
 * The important asymmetry: a chosen film only takes the screen once it has a
 * frame. Until then the reel keeps painting, so the slowest case shows something
 * moving instead of black.
 */

export type ScreenMode = 'frozen' | 'film' | 'embed' | 'chooser' | 'reel' | 'lobby'

export type ScreenInput = {
  /** `useReality().phase`; only 'idle' means the cinema is allowed to draw. */
  realityPhase: string
  /** Index of the film on the screen, or null when nothing is on. */
  filmIndex: number | null
  /** Does the chosen film play from this origin in a `<video>`? */
  filmSrc: boolean
  /** Has that `<video>` decoded a first frame? */
  filmReady: boolean
  seated: boolean
  chooser: boolean
  /** Is the visitor looking at the room (`isFacing`)? */
  facing: boolean
  /** Is the visitor close enough for the picture to be readable at all? A list
   *  painted for somebody across the island is six canvas paints a second
   *  nobody can see. */
  near: boolean
  /** Seconds since the canvas was last painted. */
  sincePaint: number
}

export type ScreenDecision = {
  mode: ScreenMode
  /** Should the canvas be repainted this frame? */
  redraw: boolean
}

/** Repaint budgets, in seconds between two paints. */
export const SCREEN_INTERVAL = {
  /** The chooser follows the crosshair; it may not lag behind the eye. */
  chooser: 1 / 24,
  /** The reel is ambient, matched to the room's 26 fps cadence. */
  reel: 1 / 26,
  /** The lobby is a still list: six frames a second is plenty, and it keeps a
   *  canvas repaint off the frame of everybody standing outside. */
  lobby: 1 / 6,
} as const

/** Modes that paint the 2D canvas themselves. `film`, `embed` and `frozen` never do. */
export function paintsScreen(mode: ScreenMode): boolean {
  return mode === 'chooser' || mode === 'reel' || mode === 'lobby'
}

export function screenPlan(input: ScreenInput): ScreenDecision {
  const { realityPhase, filmIndex, filmSrc, filmReady, seated, chooser, facing, near, sincePaint } = input
  const due = (interval: number) => !(sincePaint >= 0) || sincePaint >= interval
  if (realityPhase !== 'idle') return { mode: 'frozen', redraw: false }
  // A film owns the screen when it has pixels. Before its first frame the reel
  // keeps running underneath, which is the difference between "đang tải phim"
  // and "rạp phim không hiện gì".
  if (filmIndex !== null) {
    if (filmSrc && filmReady) return { mode: 'film', redraw: false }
    if (!filmSrc) return { mode: 'embed', redraw: false }
  }
  if (seated && chooser) return { mode: 'chooser', redraw: due(SCREEN_INTERVAL.chooser) }
  if (facing) return { mode: 'reel', redraw: due(SCREEN_INTERVAL.reel) }
  // Out of range the projector's pixels cannot be read from anywhere the
  // visitor can stand, so it keeps whatever it last showed.
  if (!near) return { mode: 'frozen', redraw: false }
  return { mode: 'lobby', redraw: due(SCREEN_INTERVAL.lobby) }
}
