# Boot Conductor — root-cause redesign of the whole loading timeline

Date: 2026-11-14 · Branch: `arena/2d365882-kh-nh-port`
Status: implemented, published into `index.html` + `assets/immersive/index.html`,
verified by every Node-runnable gate in this repository.

Constraint honoured throughout: **no visual trade-off.** Not one shader, mesh,
material, texture, light, shadow-map size, Bloom/AA/tonemapping parameter or
quality preset was changed, weakened or made conditional. Everything below only
changes **when** existing work happens, and **what the loading UI is allowed to
claim**.

---

## 1. The two reported symptoms

1. **Entering the portfolio.** The cockpit parts assemble and appear unevenly,
   with a few unexplained stutters, and pressing “TRUY CẬP PORTFOLIO” freezes
   the page for a long time before the island appears. The expectation is a fast
   acceleration whose distance-to-target shrinks in step with island loading, and
   a flash only when loading has actually completed.
2. **First song + HEX space.** Triggering the Reality Rewrite for the first time
   stalls for several seconds before the music and the sweep continue.

## 2. Root causes found in the code (not guesses)

### 2.1 The entry gate was fake

`source/src/audio.ts` → `loadPiano()` iterated `import.meta.glob('./assets/piano/*.mp3')`.
`source/src/assets/piano/` does not exist, so the published module contains
`const pianoFiles = {}`, `Promise.all([])` resolved immediately and the function
ended with:

```ts
useStore.getState().setReady()   // ← removed by this redesign
```

`ui/Overlay.tsx` derived the cockpit gate from exactly that flag, and reported
`progress = ready ? 100 : 0`. So the island was declared 100 % ready **before the
island Canvas had rendered a single frame**, the CTA unlocked instantly, and the
visitor was dropped into the middle of island construction.

### 2.2 The warp was a pair of fixed timers

`source/immersive/src/App.tsx` → `engage()`:

```ts
const lead = flight.reduced ? 250 : 1900
setTimeout(() => { setJump('flash'); setTimeout(() => postMessage(WARP_COMPLETE), 520) }, lead)
```

Nothing in that chain consulted real loading. `ORBITA_SPACE_WARP_COMPLETE` →
`startGame()` → `phase = 'playing'` happened 2.42 s after the click whether or
not the island existed.

### 2.3 The island was built in ONE synchronous React commit

`scene/Experience.tsx` mounted `Sky`, `Lights`, `Phenomena`, `Platform`,
`Exhibits` (nine exhibits), `Player`, `RealityHost` — and `RealityHost` mounts
`HexLattice`, `StaffWall`, `Ignition`, `Sheets` plus the whole `UEHWorld`
(courtyard, campus B, campus A, smart library, campus stage, student corner,
campus gate, foliage, three weather systems) — in a single commit, on the same
main thread the cockpit animates on.

That commit contains, among others:

| work | size |
|---|---|
| `scene/Platform.tsx` `makeTopTextures()` | two **2048²** canvases (radial albedo, emissive with 8 rings, a 360-iteration tick loop, per-character `measureText` ring text) |
| `scene/Platform.tsx` `makeDetail()` | 512² with 9000 `fillRect` calls |
| `reality/worlds/UEH.tsx` `CourtyardGround` | 2048² albedo (~4800 speckles), 512² roughness, 512² bump, six more sign/façade canvases |
| `reality/pbr.ts` | five generators × three canvases (512²/256²), 400-3500 drawing ops each |
| `reality/Front.tsx` `HexLattice` | thousands of instanced prisms on an `InstancedBufferGeometry` |
| `reality/kit.tsx` `Underside` | 96-segment `LatheGeometry` + vertex colours + 130 instanced roots |
| `reality/foliage.tsx` | multi-subdivision branch/leaflet geometry in nested loops |

**This is the “parts assemble unevenly / inexplicable stutters” symptom**: the
cockpit HUD is fading in and animating while one ~1 s blocking commit runs.

### 2.4 The reveal frame was a resize *and* a first-use compile

`scene/Experience.tsx` used `dpr={phase === 'intro' ? 0.5 : low ? 1 : [1, 1.6]}`.
The hidden island therefore only ever rendered at 0.5 DPR; the frame the visitor
first saw was the frame that reallocated the drawing buffer, the whole
`postprocessing` target chain and the shadow-map pass at 1.0-1.6 DPR, and linked
every program for the close-up view for the first time.

The subsystem meant to prevent that, `LandingGpuPreflight`, rendered into a
**private 320×180 `WebGLRenderTarget`** and gated itself behind “two consecutive
healthy frames” with a 3.5 s budget. Two problems:

* it almost always aborted as `skipped-busy-or-entered` (measured in
  `docs/hex/HEX_FIRST_DRAW_EVIDENCE_20261111.md`), and
* three.js derives a program's output colour space from the render target bound
  at compile time (`getUnlitUniformColorSpace`, `three.core.js:38434`;
  `colorspace_fragment` → `getTexelEncodingFunction('linearToOutputTexel',
  parameters.outputColorSpace)`, `three.module.js:355/6718`). A private target
  links **Linear-output** variants that never match the on-screen sRGB programs.
  The evidence file measured exactly that: 22/25 first-use programs differed by
  `sRGB` → `Linear`, 32 extra variants prelinked, and still 4.1-4.8 s of stall.

### 2.5 Five independent “warm up while idle” schedulers

`LandingGpuPreflight` (Experience), `ShowcaseWarmup` (Colossus), the HEX warm
queue, the HEX instance-buffer warm and the HEX real-scene compile each had their
own private definition of a healthy frame, none knew about the others, and none
of them owned the moment the visitor was allowed to enter. They could stack an
unbounded burst on top of each other on any given frame.

### 2.6 The first HEX trigger did everything at once

`reality/RealityHost.tsx`, on the `phase === 'ignite'` frame, inside one
`useFrame`:

```ts
audio.prepare(); collect(); patchAll(); reel.use(st.track!)
```

* `collect()` — full `scene.traverse`, `updateMatrixWorld(true)`, and an
  unconditional `computeBoundingSphere()` per `InstancedMesh` (walks every
  instance matrix).
* `patchAll()` — a second full traversal, `mat.clone()` per shared material, and
  `patchMaterial()` which ends with `m.needsUpdate = true` on every material →
  the whole island re-links on the next frame.
* and the biggest part, which no measurement had named: **`ueh.current.visible`
  is `false` until the sweep**. The renderer skips invisible objects, so at the
  trigger frame the UEH campus had *never* been submitted — every vertex and
  instance buffer upload and every patched-program link happened on that one
  frame.
* `audio.prepare()` was still generating the reverb impulse response
  (2 × 3.8 s) and the 2 s noise bed inline: ~1.1 M samples of
  `Math.random()`/`Math.pow()`.

**This is symptom 2.**

## 3. The redesign

### 3.1 `source/src/boot/conductor.ts` — one owner of the timeline

One priority queue, one rAF pump, one per-frame millisecond budget
(6 ms idle, 9 ms while the visitor is waiting on the warp, 2.5 ms inside a
protected window). Tasks are slices: `run()` returns `true` when finished. A task
that throws is recorded and skipped, never fatal.

* `priority 0` — reveal-critical, runs even inside a protected window.
* `priority 1` — boot work (assembly, audio forge, HEX pre-arm, residency).
* `priority 2` — opportunistic, dropped the moment the island goes live.

**Protected windows** (`protect`/`release`): `warp` (cockpit jump), `descent`
(the authored 3.2 s camera move in `scene/Player.tsx`), `hex` (2.6 s ignition +
13 s sweep). Inside one, only reveal-critical work runs — unless the visitor is
already waiting, in which case the reveal path keeps sprinting.

**Honest progress.** Stage weights (`boot/stages.ts`) plus *reserved* task
weights, all declared up front, so the denominator never changes and the ring can
never jump backwards. The last per-mille is only ever published by the measured
present, never by arithmetic.

**Two verdicts, because they are two different facts:**

| verdict | meaning | who consumes it |
|---|---|---|
| `enterable` | assembly sealed + HEX pre-armed + shader programs resident + real frames presented | the cockpit CTA |
| `ready` | `enterable` **and** the drawing buffer is already at the exact ratio the visitor will see, with two real frames presented there | the flash, and `store.setReady()` |

**Watchdog.** If 20 s pass without the paced boot finishing, every remaining
loader task is dropped, the plan is sealed so the rest of the island commits in
one block (exactly the pre-redesign behaviour), and the reveal tail runs at once.
A slow machine is never locked out of the portfolio.

### 3.2 `source/src/boot/stages.ts` — 18 stages, one commit each

`CORE → PLATFORM → PHENOMENA → EXHIBITS_EAST → EXHIBITS_WEST → SHOWTIME →
HEX_SHELL → UEH_SKY → UEH_COURTYARD → UEH_CAMPUS_B → UEH_CAMPUS_A →
UEH_LIBRARY → UEH_STAGE → UEH_CORNER → UEH_GATE → UEH_FOLIAGE → UEH_WEATHER →
SEAL`

`boot/stageGate.tsx` renders a stage's children only once it is unlocked and
confirms the commit from the island's own frame loop; `confirmStage()` unlocks the
next slice immediately, so the cadence is **one commit per rendered frame** and
two heavy commits can never land in the same frame.

*Why the exhibits are grouped in three instead of nine:* three.js includes the
scene's light counts in the program cache key and re-links every lit material
when `lights.state.version` changes. Nine separate commits would re-link the
whole island nine times — more total work than the single commit being replaced.
The heavy **light-free** construction (platform textures, phenomena, hex shell,
the entire UEH campus, foliage, weather) is split finely; the light-bearing
exhibits are grouped, so the whole boot causes a handful of invisible re-link
waves, and the definitive variants are linked once afterwards by residency.

### 3.3 Residency against the **default framebuffer**

`gpu.residency` compiles one representative object per program identity
(deduplicated by material UUID + instancing) with `gl.compileAsync(object,
camera, scene)` while explicitly asserting that nothing is bound:

```ts
const bound = gl.getRenderTarget()
if (bound) gl.setRenderTarget(null)   // and restored afterwards
```

That is the correction of §2.4: the variants linked here are the on-screen sRGB
ones. `compile()` is CPU/driver-side only — it never rasterizes and never touches
a visible pixel. A software renderer (`SwiftShader|Software|llvmpipe`) keeps the
original documented exemption and is given no extra first-visit work.

### 3.4 The reveal is no longer a resize

`pre-reveal.drawing-buffer` walks the hidden island's drawing buffer
`0.5 → 0.75 → target`, waiting for two real presented frames at each step, where
`target` is computed from the *same* expression the Canvas falls back to
(`quality === 'high' ? [1, 1.6] : 1`, clamped by `devicePixelRatio`). It runs as
`priority 0` **during the warp**, so the cockpit's authored animation covers it.
`markLive()` then releases the override and the original reviewed expression
takes over with an identical value — no reallocation at the switch.

### 3.5 HEX pre-arm (`hex.arm`) — the fix for symptom 2

Three slices, run while the spacecraft still covers the island, gated on the
seal:

1. `audio.prepare()` + `patchAll()` (idempotent — `patchMaterial` keeps a
   `patched` set, so the trigger-frame call becomes a cheap traversal);
2. `collect()` — with an instance-matrix-version cache so
   `computeBoundingSphere()` is paid once instead of on the first click;
3. a **two-frame upload window**: `ueh.current.visible` (and the far-sky meshes)
   are forced on for two frames.

Step 3 is the part that actually removes the multi-second stall, and it is
visually a no-op *by construction*: every UEH material is patched in `new` mode,
whose fragment shader begins with

```glsl
float rwE; float rwx = rwX(vRWp, rwE); if (uRW.z < 0.5 || rwx < 0.0) discard;
```

and `uRW.z` stays `0` until the sweep. The campus is submitted, its buffers are
uploaded and its programs are linked while rasterizing **zero pixels** — and the
island is behind an opaque cockpit anyway.

The ignition and the sweep now also run inside a protected window, and
`music.start()` no longer has anything left to build on the trigger frame.

### 3.6 Sliced audio forge

`audio.prepare()` keeps the cheap part (context + node graph) and the ~1.1 M
sample reverb IR / noise bed moved to `audio.forgeStep(deadlineMs)`, posted as a
**required** boot task at 4 ms per slice. `audio.ensureBuffers()` preserves the
synchronous guarantee for any caller that needs the buffers immediately
(`noiseBurst`, `start`, and the ignite frame). The samples are produced by the
same arithmetic in the same order, so the reverb tail is unchanged.

### 3.7 The cockpit now flies the real loading curve

`lib/flight.ts` gained `loadTarget`/`load`/`revealReady`/`warpT`/`approach`.
92 % of the distance to PORTFOLIO PRIME closes in lockstep with measured island
loading while the visitor reads the cockpit; the final 8 % belongs to the warp
and asymptotes to 0.985 until the island reports `ready`, then closes.
`components/Cockpit.tsx` `TargetMarker` reads `2.4 * (1 - f.approach)` instead of
an accumulator that needed ~218 s of warp to close 2.4 AU.

`App.tsx` `engage()` no longer contains a lead timer. The flash fires on the
first frame where the authored minimum acceleration has been visible (900 ms,
250 ms with `prefers-reduced-motion`) **and** `flight.revealReady` is true.
`components/Panels.tsx` shows the real percentage while preparing.

Opening `assets/immersive/index.html` directly (no parent to report loading)
falls back to the cockpit's own real first space frame, so the standalone ship is
never left with a permanently disabled CTA.

## 4. What deliberately did **not** change

* `scene/ApexShowcase.tsx` and `scene/ShowcaseWarmup.tsx` still contain two
  source-only experiments (`mergeTaggedArmorSiblings`, and the native preflight
  default flip + `waitForLandingPreflight`) that are **not** in the published
  artifact. This redesign does not publish them: their own evidence is a HOLD,
  and shipping them silently as a side effect of a loading fix would be exactly
  the kind of unreviewed change the frozen-hash gate exists to prevent. Their
  frozen hashes are untouched.
* `reality/RealityHost.tsx`'s existing warm queue, its `?hex*` / `?colossus*`
  diagnostics, `__orbitaHexCullStats`, `__orbitaHexShaderPrep` and the
  `__orbitaLandingPrewarm` surface are all preserved. `LandingGpuPreflight` keeps
  its name and its diagnostic fields; only the private-target renders (rejected
  by the evidence file) were removed, and the fields now mirror the conductor.
* Every quality preset, shadow-map size, Bloom/AA/tonemapping parameter, DPR
  range and the `Q` High-Guard path are byte-identical in behaviour.

## 5. Publishing and verification

`scripts/sync-space-first-standalone.mjs` was extended (it previously could only
recompile three island modules and asserted an unchanged key set) with three
explicit, hash-recorded lists: `islandModules` (8), `islandNewModules` (3:
`boot/stages`, `boot/conductor`, `boot/stageGate`) and `shipModules` (5, now
including `components/Cockpit` and `lib/flight`). It compiles `.ts` as well as
`.tsx`, replaces the Vite-only `import.meta.glob` with the `{}` that Vite itself
emits for the missing piano folder, refuses any other `import.meta`, stays
idempotent, and still fails if any unreviewed module changes by a single byte.
`tests/integration-original-modules.json` was regenerated for exactly the
reviewed modules.

Gates run for this change (all pass):

```
node scripts/check-space-entry-types.mjs        # 4 whitelisted legacy errors, 0 new
npx tsc --noEmit -p source/immersive/tsconfig.entry.json
node scripts/sync-space-first-standalone.mjs    # 65 island modules, ship 10/10
node --test tests/space-first-entry-contract.mjs
node tests/integration-regression.mjs
node tests/boot-conductor.mjs                   # new, see below
node scripts/build-pages.mjs && cmp …           # published bytes == repo bytes
```

`tests/boot-conductor.mjs` is new and is wired into
`.github/workflows/space-first-real-entry.yml`. It transpiles the **real**
conductor source, stubs only `zustand` and the island store, and drives it with a
fake clock, fake rAF and a fake renderer to prove the timeline cannot deadlock:
stages commit strictly in plan order; progress is monotonic and stops at 0.952
before the visitor engages; `enterable` needs the seal + pre-arm + residency;
`ready` needs engagement and walks the drawing buffer `0.5 → 0.75 → 1`; the
legacy store is published exactly once, at the reveal; a stuck machine is still
enterable via the 20 s watchdog; a software renderer gets no residency work; and
the fake renderer *throws* if residency ever binds a private target.

**Known limitation of this environment:** no browser could be installed
(`playwright install chromium` fails here), so
`scripts/space-first-browser-test.mjs` and
`scripts/space-first-recovery-browser-test.mjs` were **not** executed. Both were
updated to the new two-verdict protocol (`enterable` pre-click, `ready` +
`progress === 100` during the warp, `__orbitaBoot.stageConfirmed ===
stagesTotal`) with raised timeouts, because SwiftShader now has to render ~20
paced frames plus the reveal ladder instead of 2. They must pass in CI before
this is considered browser-verified.

## 6. Diagnostics

```js
__orbitaBoot              // live timeline: stage, stageConfirmed, progress, status, ticks, longestSliceMs, task errors
__orbitaBootSnapshot()    // + queued/finished task timings, protections, residency progress, current budget
__orbitaEntryGate         // { ready, enterable, progress, status, shipRendered, islandReady, islandBuilt, stage, stageConfirmed, bootStatus }
__orbitaIslandFirstPaint  // { status, frames, goodFrames, shaderPrograms, stage, stageConfirmed, progress, bootReady }
__orbitaLandingPrewarm    // same fields as before, now mirroring conductor residency
```
