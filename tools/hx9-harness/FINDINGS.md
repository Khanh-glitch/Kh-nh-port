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

## Root cause 3 — the "living approach" did not exist

`flight` had no sustained state between "accelerating" and "arrived". When the
island was not ready, the machine rewound to `charging`, so a fully accelerated
ship could sit in a state that never advanced — the frozen screen at the moment
of the jump.

**Fix.** `flight.approach` / `dock` / `approachTime`, and a committed state
machine: `charging → crossing → flash`. `crossing` holds a *living* approach
(destination keeps growing, starfield keeps streaming, camera keeps pressing
forward, field of view widens with `dock`) for as long as the island needs, then
commits to `flash` the instant `gate.ready` lands — never rewinds. If the island
is ready during spool-up, `rampBoost` shortens the acceleration instead.

Measured on SwiftShader: crossing → flash completes in ~28 s where it previously
never completed; the approach is continuous, not a freeze.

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

## Still open

* `hex2` (second activation) is still slow in this environment: 12616 ms p50.
  On real hardware the second summon should be materially cheaper because the
  programs are cached; that is not observable under SwiftShader either.
* The remaining first-use cost after the queue fix needs hardware measurement
  before it can be called solved.
