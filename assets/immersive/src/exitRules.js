// Leaving the three displays is one gesture, decided in one place.
//
// It lives in its own module for a plain reason: a browser is not always
// available to the person checking the build, and a rule that can only be
// judged by moving a mouse is a rule nobody can hold to. Here it is a function
// of three numbers, so a test can sweep every case in a millisecond.
//
// The gesture is upward, never sideways. Sweeping across the cockpit used to
// snap the eye back to the three screens mid-sweep, which read as a stutter.

/** How far above the top edge of the displays counts as "out of them". */
export const LIFT_ABOVE_PX = 24;

/**
 * Did the pointer leave the screens by climbing out of them?
 *
 * @param {number} pointerY  where the pointer is now, in client pixels
 * @param {number} unionTop  the highest edge of the displays
 * @param {number} anchorY   where it last touched a display
 *
 * Both clauses are required. Above the glass alone is not enough — a sideways
 * sweep can cross that line at a corner — and neither is having climbed from
 * somewhere far below: the pointer has to end up above the glass *and* higher
 * than the touch that brought it there.
 */
export function exitByLift(pointerY, unionTop, anchorY) {
    if (!Number.isFinite(pointerY) || !Number.isFinite(unionTop) || !Number.isFinite(anchorY)) return false;
    if (pointerY >= unionTop - LIFT_ABOVE_PX) return false;
    return anchorY - pointerY >= LIFT_ABOVE_PX;
}

/** Below the top edge of the displays: the pointer is over the glass, not out of it. */
export function overGlass(pointerY, unionTop) {
    if (!Number.isFinite(pointerY) || !Number.isFinite(unionTop)) return false;
    return pointerY >= unionTop - LIFT_ABOVE_PX;
}
