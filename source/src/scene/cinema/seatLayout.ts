/** The seating bank, as numbers only.
 *
 *  Geometry and eye-level logic both read this, so a chair painted in the room
 *  and a chair you can sit in can never drift apart. Nothing here imports a
 *  renderer: the acceptance test loads this module directly. */
export const SEAT_ROWS = [-1.0, 1.3, 3.6]
export const SEAT_TIERS = [0.1, 0.22, 0.34]
export const SEAT_COLUMNS = [2.5, 3.7]
