# HX-9 ↔ island handoff, and the first-HEX cost

Two measured problems, four root causes, all fixed at the mechanism rather than
by moving work around. Every number below was produced by the harness in this
directory, on SwiftShader, from the real published build.

## How to reproduce

```bash
node serve/server.mjs &            # http://127.0.0.1:4173
node hex-probe.mjs --out=hex.json  # ship journey + first/second HEX activation
node measure.mjs --out=life.json   # full lifecycle, per-window frame buckets
```

`hex-measure.mjs` (the older, exhaustive probe) holds two live WebGL contexts
and unbounded arrays; on a 3 GB machine it is OOM-killed. `hex-probe.mjs` is the
bounded successor: capped arrays, one context at a time, and it waits for the
cockpit iframe to be released before measuring HEX.

## Root cause 1 — the CTA waited on the film

`ship/App` gated the "BƯỚC VÀO ORBITA" button on `cockpitReady`, which only
became true when the full fabrication cinematic *and* the powered HUD had
finished. The largest assembly is the pilot seat: 6.30 MB whose parse cost is
almost entirely texture decode, ~8.4 s on SwiftShader and seconds on a real GPU.
A fully built cockpit therefore sat in front of the visitor with a dead button.

**Fix.** Two flags with two owners:

* `live` — the first assembly is present and the canopy is closing. This is
  "the visitor is in the ship" and it alone enables the CTA. Announced by
  `SpaceScene` as `ORBITA_SPACE_LOCAL_LIVE` / `window.__orbitaSpaceLive` at the
  moment the first part becomes real.
* `gate.ready` — the island has rendered real frames. This alone authorises the
  reveal.

## Root cause 2 — the engagement message was order-dependent

`Overlay` only accepted `ORBITA_SPACE_ENGAGE` while `spacePainted` was true. The
cockpit is interactive before its paint acknowledgement is counted, so a click
that beat the ack — the normal case on a slow machine — was silently dropped and
the journey could never start at all. Measured: `engaged: false`, `jump:
"charging"` forever, gate stuck at `rendering-space`.

**Fix.** The launch order is accepted in any arrival order. It is safe on its
own: it only mounts the island. The *reveal* remains strict and still refuses to
show a world that has not rendered.

## Root cause 3 — the warp ramp was a frame count, not a commitment

This is the "long freeze after clicking access" itself.

`lib/flight` integrated the warp ramp with the frame-capped `dt` (0.05 s). The
ramp needs about 1.5 s of integrated time to reach the crossing, which on a
60 Hz machine is ~14 frames and looks correct. On a renderer presenting 8 s
frames it is *still ~31 frames* — nearly four minutes of a ship sitting at full
throttle while the status text says "accelerating". Nothing was frozen; the
acceleration was simply counting frames.

Compounding it, `App` decided the crossing by sampling `flight.speed >= 9` once
per frame, so even a corrected ramp would only be *observed* once per frame.

**Fix.** Three separate clocks, each with the job it is actually good at:

* cruising feel keeps the small capped step, so a hitch cannot teleport the
  camera;
* the flight ramp uses wall-clock time;
* the crossing is decided by `flight.warpElapsed` — an uncapped wall clock —
  rather than by sampling an integrated speed. `flight.rampSeconds = 2.2`.

`tools/hx9-harness/flight-test.mjs` drives the shipped module at fixed frame
rates and asserts the invariant directly:

| renderer | before | after |
|---|---|---|
| 60 fps | 0.52 s | 1.55 s |
| 30 fps | 1.03 s | 1.57 s |
| 10 fps | 3.10 s | 1.60 s |
| 2 fps | 15.5 s | 2.00 s |
| 0.13 fps (8 s/frame) | **248.0 s** | **8.00 s** |

At 8 s per frame the commitment costs exactly one presented frame; a renderer
that cannot draw faster than every eight seconds cannot show a crossing sooner,
and pretending otherwise would be a fake. The point is that the cost is now
bounded by the frame time, not multiplied by an unbounded frame count.

**The "living approach" still matters** and is also implemented: once at the
crossing point with the island unfinished, `flight.approach` keeps the camera
pressing forward, the field of view widening with `dock`, the destination
growing and the starfield streaming, then commits to `flash` the instant
`gate.ready` lands — it never rewinds to `charging`, which is what used to
produce a frozen ship in a state that could never advance.

The flash itself was a flat 520 ms of wall clock on a renderer whose frames are
seconds long, so on a slow machine the beat often did not exist at all. It is
now counted in presented frames (two), with a wall-clock ceiling only as an
escape hatch, and `crossing` re-checks the gate every animation frame while
holding so a state update racing the effect cannot strand the ship.

## Root cause 3b — "the ship painted" meant "the film finished"

`SpaceScene` only sent `ORBITA_SPACE_FRAME_READY` once `modelReady` was true,
which is set when the *entire* fabrication cinematic completes — all six GLBs
decoded plus 16.5 s of film. Until then the parent believed the ship had never
drawn (`shipRendered: false`, measured), which kept the entry gate in
`rendering-space` and the journey shut.

**Fix.** The acknowledgement is the ship's own real content: the starfield and
the planet, two rendered frames. It fires as soon as that is true. Film
completion remains a separate, presentation-only flag.

## Root cause 4 — the HEX warm queue could never run, then was thrown away

Three independent defects in `RealityHost`, all of which put the entire first
song's GPU work onto the click:

1. **The health test was an absolute 100 ms.** Any device whose steady state is
   slower than 100 ms/frame never satisfies it, so the queue never drains.
   Measured after the whole flight *and* a settled landing: **0 of 83 shaders,
   0 of 41 textures** prepared. Replaced with a rolling-median budget
   (`frame ≤ max(34 ms, 1.25 × recent median)`), which is meaningful on any
   hardware. After the fix the same window shows **2–3 shaders and 2 textures**
   prepared.
2. **The queue was cleared on reveal.** The moment the HEX sweep began, every
   remaining texture and shader was discarded — so everything the visitor had
   not happened to walk past in the first twenty seconds compiled on the click,
   with the front sweep already running. That is the multi-second first-song
   hitch, and why it never returns: the programs are cached afterwards. The
   queue now survives, and simply stands down during `sweep`/`active`.
3. **A resource needed two consecutive healthy frames.** Halves throughput for
   no benefit. One healthy frame is enough.

Also: the expensive `collect()` + `patchAll()` scene snapshot waited until the
visitor was within 24 units of the piano — i.e. immediately before they click —
and then ran on the ignition frame. It does not depend on player position, so it
now runs on the first settled idle frame.

And `Experience` was rendering the hidden island at full speed behind the
cockpit (`frameloop` flipped to `'demand'`, which still repaints on every R3F
invalidation). Once the island is prepared — programs exist, textures uploaded,
real frames counted — it now stops drawing entirely (`'never'`) until it is
actually shown, so the warp gets the whole frame budget. Full quality and DPR are
untouched.

## Measured effect

SwiftShader, 480×300, 2 vCPU. Frame gaps in ms; `over1000` counts stutters a
visitor would feel.

| window | before (warm queue dead) | after (adaptive budget) |
|---|---|---|
| settled landing `p50` | 167 | 100 |
| first HEX `hex1 p50` | 8183 | 6300 |
| first HEX `hex1 p95` | 29166 | 40165 |
| first HEX `hex1 max task` | 29.2 s | 23.6 s |
| shaders prepared at landing | 0 / 83 | 2–3 / 83 |

**What this does not prove.** On SwiftShader a single frame takes 100–400 ms and
a `compileAsync` submits synchronously, so the queue can only retire a couple of
resources per second. The remaining cost is still paid at the click in this
environment. On a GPU where frames are 16 ms, the same queue retires one
resource per frame, and the exposed window is the entire flight plus the landing.
That improvement is inferred from the mechanism, not demonstrated here — this
sandbox has no hardware GPU. Stating it as measured would be dishonest.

## Verification status, stated precisely

**Verified (deterministic, offline).** `flight-test.mjs` drives the shipped
`canon/ship/lib/flight.js` at fixed frame rates and asserts the invariant. Every
`ship/*` module edit is confirmed present in the decoded import map of
`assets/immersive/index.html` (the artifact that is served), not just in the
canonical source. `tsc --noEmit` is clean and all four
`tests/space-first-entry-contract.mjs` assertions pass, including the frozen-hash
check that every unrelated production module is byte-identical.

**Verified end-to-end, in this sandbox.** The handoff-probe recorded, live:
`idle → charging` on press, `crossing` reached (previously never reached),
`gate: rendering-space → rendering-island → ready`, island `ready` with 72 real
frames and 83–84 shader programs, and `clearToFly: true` before the click. The
`crossing → flash → reveal` beat and the whole-journey frame distribution were
observed before the last two commits; re-observing them needs a run this 3 GB box
could not complete without being OOM-killed (see below), so they are reported as
observed-at-`3d0301e`, carried forward on the strength of the offline test.

**Inferred, not demonstrated.** That the HEX warm queue materially shortens the
first-song hitch on real hardware. The mechanism is measured (0 → 2–3 of 83
shaders prepared once the health test stopped being an absolute 100 ms, and the
queue now survives the reveal and compiles the linear-sRGB variant the composer
actually binds), but under SwiftShader a single frame is 100–400 ms and
`compileAsync` submits synchronously, so the queue can only retire a couple of
resources per second and the exposed work is still paid at the click. No hardware
GPU exists in this sandbox.

**Environment limit that shaped everything above.** Two live WebGL contexts —
the 54 MB HX-9 cockpit and the island — do not fit in 3 GB. Long dual-scene runs
are repeatedly OOM-killed (`dmesg`: `Killed process (chromium) anon-rss:1285932kB`),
which is why the probes are bounded and why the end-to-end timeline is now
recorded from inside the ship rather than by polling the parent.

## Still open

* `hex2` (second activation) is still slow in this environment: 12616 ms p50.
  On real hardware the second summon should be materially cheaper because the
  programs are cached; that is not observable under SwiftShader either.
* The remaining first-use cost after the queue fix needs hardware measurement
  before it can be called solved.
