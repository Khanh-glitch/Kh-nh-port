/**
 * The two keys that open and close a dossier, decided once.
 *
 * The owner's report: "bấm E thì con trỏ quay lại và không thấy đường đóng bảng".
 * `E` opened a panel and then did nothing at all while one was open, and the
 * only way out was `Esc` or a pointer far in the corner. So the rule is now the
 * one a visitor already expects from any drawer: the key that opens it closes
 * it, and `Esc` closes anything that is open.
 *
 * Kept as a pure function so the matrix can be walked without a browser — see
 * `tests/hx9-panel-keys.mjs`, which also checks that `Player.tsx` routes both
 * keys through here instead of keeping its own copy of the rule.
 */

export type PanelKeyState = {
  /** Id of the open panel, or null. */
  panel: string | null
  /** Paused or not — a paused session takes `Esc` as "resume" elsewhere. */
  paused: boolean
  /** Sitting in the cinema: `Esc` is "stand up", handled before this. */
  seated: boolean
  /** Typing into a field inside the panel: never steal those keys. */
  typed: boolean
}

export type PanelKeyAction = 'open' | 'close' | 'none'

export function panelKeyAction(code: string, state: PanelKeyState): PanelKeyAction {
  if (state.typed) return 'none'
  if (code === 'Escape') return state.panel ? 'close' : 'none'
  if (code !== 'KeyE') return 'none'
  // Sitting in the cinema, both `Esc` and `E` stand the visitor up before
  // anything else; never open a stray dossier while seated.
  if (state.panel) return 'close'
  if (state.paused || state.seated) return 'none'
  return 'open'
}
