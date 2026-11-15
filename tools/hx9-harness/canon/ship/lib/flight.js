import { useEffect, useRef } from 'react';
/** Vertical position (0..1) of the flight vector / vanishing point on screen. */
export const VIEW_CENTER_Y = 0.385;
export const flight = {
    pointerX: 0,
    pointerY: 0,
    lookX: 0,
    lookY: 0,
    lookVX: 0,
    lookVY: 0,
    yaw: 0,
    pitch: 0,
    bank: 0,
    throttle: 0.5,
    boost: false,
    warp: false,
    speed: 0,
    travel: 0,
    time: 0,
    targetX: -999,
    targetY: -999,
    targetR: 0,
    targetVisible: false,
    rem: 16,
    reduced: false,
    /**
     * Crossing choreography, driven by the entry state machine in App.
     *
     * `approach`  — the ship has reached its crossing point and the world is
     *               still finishing. The approach must stay alive: the camera
     *               keeps closing, the destination keeps growing, the starfield
     *               keeps streaming. It is a hold, not a pause.
     * `rampBoost` — the island became renderable early; shorten the spool-up
     *               so a fast machine crosses fast.
     * `dock`      — 0..1 cinematic commit at the reveal point.
     */
    approach: false,
    rampBoost: false,
    /** Wall-clock step of the last frame, for warp-only integration. */
    elapsedStep: 0.016,
    /** Wall-clock seconds since the warp was committed. */
    warpElapsed: 0,
    /** Uncapped wall clock of the last frame, for the commitment only. */
    rawStep: 0.016,
    /** Seconds of real time the acceleration is allowed to take. */
    rampSeconds: 2.2,
    approachTime: 0,
    dock: 0,
};
const listeners = new Set();
let running = false;
let last = 0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function step(dt) {
    const f = flight;
    f.time += dt;
    // steering — eased toward the pointer
    const k = 1 - Math.exp(-dt * 4.2);
    const px = f.reduced ? 0 : f.pointerX;
    const py = f.reduced ? 0 : f.pointerY;
    const lx = f.lookX + (px - f.lookX) * k;
    const ly = f.lookY + (py - f.lookY) * k;
    const kv = 1 - Math.exp(-dt * 10);
    f.lookVX += ((lx - f.lookX) / dt - f.lookVX) * kv;
    f.lookVY += ((ly - f.lookY) / dt - f.lookVY) * kv;
    f.lookX = lx;
    f.lookY = ly;
    const drift = f.reduced ? 0 : 1;
    f.yaw = f.lookX * 0.16 + Math.sin(f.time * 0.05) * 0.035 * drift;
    f.pitch = f.lookY * 0.07 + Math.sin(f.time * 0.037 + 1.3) * 0.016 * drift;
    f.bank = f.lookX * 0.06 + clamp(f.lookVX, -3, 3) * 0.012;
    // propulsion
    //
    // `rampDt` is the WALL-CLOCK time since the last frame, capped far higher
    // than `dt`. Cruising feel must use the small capped step so a hitch does
    // not teleport the camera, but the warp ramp is a commitment: it has to
    // finish in about two seconds of real time whether the machine renders 60
    // frames a second or one every three seconds. Using the frame-capped step
    // here made the acceleration frame-count-bound — at 8 s per frame the ship
    // needed ~31 frames, roughly four minutes, to reach its crossing point. The
    // ship looked frozen at full throttle, which is exactly the "frozen screen"
    // this whole rewrite exists to remove.
    const rampDt = Math.max(dt, f.elapsedStep);
    // Wall-clock age of the warp commitment. The crossing is decided by this,
    // not by sampling an integrated speed: a renderer that presents one frame
    // every eight seconds can only *observe* a speed value eight seconds
    // apart, so a speed threshold silently becomes a frame-count threshold
    // again. A clock keeps the same promise at 120 fps and at 0.1 fps.
    // Uncapped on purpose. The previous frame may have taken eight seconds
    // because a GLB was decoding or a shader was compiling; that time has
    // already passed for the visitor, so it counts toward the commitment.
    // Capping it here is what turned a two-second promise into seven frames.
    if (f.warp) f.warpElapsed += f.rawStep;
    else f.warpElapsed = 0;
    let target = f.warp ? 10 : (0.3 + f.throttle * 1.3) * (f.boost ? 2.5 : 1);
    if (f.reduced)
        target = f.warp ? 1.2 : Math.min(target, 0.45);
    const rate = f.warp ? (f.rampBoost ? 4.2 : 1.5) : target < f.speed ? 1.4 : 2.6;
    f.speed += (target - f.speed) * (1 - Math.exp(-rampDt * rate));
    f.travel += f.speed * 55 * dt;
    // The approach hold: the ship keeps closing on the island, with the
    // destination growing and the starfield streaming. Speed is already
    // pinned at warp; what advances is the *proximity* clock, so the sea of
    // stars and the planet feel continuous rather than frozen on a still.
    f.approachTime = f.approach ? f.approachTime + dt : 0;
    if (f.approach) f.travel += dt * 260;
    f.dock = f.approach ? Math.min(1, f.approachTime / 2.5) : 0;
}
function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000;
    const dt = clamp(raw, 0.001, 0.05);
    // Wall clock for the warp commitment only; capped so a tab that was
    // backgrounded for a minute does not slam speed from 0 to 10 in one step.
    flight.elapsedStep = clamp(raw, 0.001, 0.5);
    flight.rawStep = clamp(raw, 0.001, 30);
    last = now;
    step(dt);
    listeners.forEach((l) => l(flight, dt));
}
const isControl = (t) => t instanceof HTMLElement && !!t.closest('input, textarea, select, button, a, [contenteditable]');
function bindInputs() {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    flight.reduced = mq.matches;
    mq.addEventListener?.('change', (e) => (flight.reduced = e.matches));
    window.addEventListener('pointermove', (e) => {
        flight.pointerX = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
        flight.pointerY = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
    }, { passive: true });
    window.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey)
            return;
        const onControl = isControl(e.target);
        switch (e.code) {
            case 'KeyW':
                flight.throttle = clamp(flight.throttle + 0.06, 0, 1);
                break;
            case 'KeyS':
                flight.throttle = clamp(flight.throttle - 0.06, 0, 1);
                break;
            case 'ArrowUp':
                if (!onControl) {
                    flight.throttle = clamp(flight.throttle + 0.06, 0, 1);
                    e.preventDefault();
                }
                break;
            case 'ArrowDown':
                if (!onControl) {
                    flight.throttle = clamp(flight.throttle - 0.06, 0, 1);
                    e.preventDefault();
                }
                break;
            case 'Space':
                if (!onControl) {
                    flight.boost = true;
                    e.preventDefault();
                }
                break;
            case 'ShiftLeft':
            case 'ShiftRight':
                flight.boost = true;
                break;
        }
    });
    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')
            flight.boost = false;
    });
    window.addEventListener('blur', () => (flight.boost = false));
}
/** Subscribe to the shared animation loop. Returns an unsubscribe function. */
export function onFrame(fn) {
    listeners.add(fn);
    if (!running && typeof window !== 'undefined') {
        running = true;
        last = performance.now();
        bindInputs();
        requestAnimationFrame(loop);
    }
    return () => {
        listeners.delete(fn);
    };
}
/** React hook: run a callback on every frame without re-rendering. */
export function useFrame(fn) {
    const ref = useRef(fn);
    ref.current = fn;
    useEffect(() => onFrame((f, dt) => ref.current(f, dt)), []);
}
export { clamp };
