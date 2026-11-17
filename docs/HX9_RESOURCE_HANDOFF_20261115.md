# HX-9 resource admission and island handoff

Follow-up to `aa233bd`, addressing the reported repeated assembly pauses,
cockpit frame cost and final handoff hitch. No browser or performance test was
run, following the owner's instruction. Findings below distinguish code/asset
facts from unmeasured runtime results.

## Causes present in the previous code

1. `compileAsync` only prepared shader programs. The first visible render still
   uploaded original geometry and most PBR textures. Only display maps had
   explicit upload preparation, so each newly revealed subassembly repeated
   the same first-use work.
2. The six original GLB files contain 914 mesh primitives: seat 79, dashboard
   298, controls 242, structure 246, shell 44, glass 5. Many opaque static
   objects use the same material. They still required individual submissions
   and transform updates while seated. This is an asset inventory, not a
   measurement of visible per-frame draw calls or FPS.
3. The cinematic clock explicitly stopped at the next missing part's cue.
   Since the next scans overlap at 1.1-1.2 second intervals, preparation that
   exceeded that lead caused repeated pauses of already-visible scans.
4. Switching to `playing` immediately unmounted the iframe, destroying the
   ship context while the island began continuous rendering. It also released
   the Hex background upload/compile queue during the 3.2-second camera descent.

## Implementation

- Batch compatible opaque static meshes within each part, material and local
  one-metre cell. Limit batches to 12 meshes, stopping collection at 24,000
  vertices (a single source mesh may exceed that size). Bake original local
  transforms into copied geometry, preserving every triangle, UV and normal.
  Keep screens, transparent/transmissive materials, instanced/skinned meshes,
  special metadata and mirrored transforms separate. Freeze static matrices.
  The original GLB assets are unchanged; no simplification or texture reduction.
- Yield CPU preparation after a 3 ms scheduling budget. Upload all material
  textures before admission. Warm up to six original geometry-buffer views per
  submission with the same renderer, lighting and backbuffer shader variants.
  A zero-area scissor and disabled auto-clear prevent writes to the visible
  framebuffer; both states are restored immediately after each submission.
  Individual driver calls cannot be preempted by the scheduling budget.
- Begin the original 16.5-second cinematic only when all six parts are admitted.
  Remove per-cue clock caps. The initial animated space remains visible during
  preparation. This can increase initial preparation time; it prevents that
  wait from repeatedly interrupting the assembly itself, without skipping cues.
- Once docked, retain the exact final camera/material state instead of
  recalculating fabrication and allocating temporary camera vectors each frame.
- Park ship rendering before sending WARP_COMPLETE. Retain its now-transparent,
  non-interactive iframe during the island camera descent. After the Player
  reports completion, dispose unique resources in scheduling slices and remove
  the iframe on RELEASED acknowledgement (with a crashed-frame fallback).
- Pause Hex GPU preparation throughout the actual Player descent, then resume
  its existing healthy-frame scheduling. No fixed timer pretends landing ended.

## Build and limits

JavaScript syntax and TypeScript compilation succeeded. The root embedded
runtime, current HX-9 import map and Pages output are synchronized. The updated
entry sync includes Player; the ship sync includes the new prepareModel module.

No new measured latency/FPS or visual parity claim is made. Browser decode,
large individual GPU uploads, driver behaviour and scene work outside these
paths can still hitch. The compile/render budgets are scheduling boundaries,
not a guarantee that an individual GL call completes within them.
