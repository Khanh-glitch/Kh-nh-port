# HEX sweep + cinema follow-up (2026-12-10)

## HEX: old island disappearing on the first beat

History identifies `813945b` (`The campus screens show the footage, and the
island stays behind`). It wrapped all exhibits in `visible={!campusUp}`, with
`campusUp` true from the first `sweep` frame. This bypassed the per-fragment HEX
mask: the entire subtree disappeared before the front could reach it.

The exhibit parent now stays mounted/renderable throughout sweep and retract.
Original material clipping and conservative fully-swept object bounds remain
the visibility authority. This also avoids rebuilding exhibits on return.
Transparent MeshBasic/ShaderMaterial photographs still receive the original
old-world mask; the parent is no longer a substitute for clipping.

For CPU overhead, old-world center/fully-swept thresholds are cached within the
existing cooperative snapshot instead of recomputing thousands of distances on
every sweep frame. The threshold formula is unchanged. Light/sprite updates
still run every frame so other scene animations cannot relight the old world.

## Cinema: playback, truthful content and programme design

- The projector's click action is now explicitly separated by state. In the
  chooser it selects the aimed card. With ANY selected/buffering film, it only
  resumes/unmutes that same film; there is no implicit next-channel action.
- All six existing native clips request autoplay, with the existing muted
  fallback when browser policy denies audible autoplay. A policy denial retains
  the selected film for a subsequent resume gesture. Stale/aborted playback
  promises cannot send the newly selected film back to the list.
- Added a physical **DANH SÁCH PHIM** control under the projector; choosing another
  film is an explicit action. Existing embedded-player Back/Original controls
  remain usable outside pointer lock.
- Removed the generated `ambientFilm` and procedural score from the live cinema
  path. Buffering shows a truthful programme/loading card, never a synthetic
  movie. The legacy ambientFilm source/module is unreachable from live cinema,
  not used as a fallback.
- Redesigned the actual projector programme: eight original image posters in a
  4×2 grid, warm editorial typography/selection border, two-line titles, keyboard
  numbers and a visible play cue. Drawing and ray picking share `tileRect`.
  This uses the same 1024×450 native screen texture instead of spawning dozens
  of independent text/box draw calls. Cinema architecture, seats, lights and
  actual movie pixels/resolution are unchanged.

### External-player limitation (not represented as a solved native clip)

HEROES ASSEMBLE and SCAMMAZE currently have **no public native video source** in
`editing-program.ts`: public builds use the original Drive player. The iframe
now requests `autoplay=1` and grants `autoplay; fullscreen`, but Drive and browser
policy ultimately decide whether playback needs a tap. Those controls no longer
change the channel. Guaranteed native autoplay for these two needs an admitted,
publicly hostable native master/stream; no private master was copied into Git,
no footage was re-encoded and no substitute/demo video was invented.

## Work avoided, without visual concessions

- No procedural reel painted 26 times a second while facing the cinema.
- An unchanged programme uploads no new canvas pixels; repaint only on actual
  mode, poster-load, locale or aimed-card changes.
- Distance wins even when facing the cinema from across the island.
- Original marquee animation buffers are updated only while the cinema is
  readable and HEX is idle; visible animation timing remains wall-clock based.
- Six native clips are lazy and mutually exclusive. Selection changes/HEX exit
  pause the previous decoder, abort unfinished split-film fetches and revoke
  object URLs. No eager parallel decoding of all eight films.

These are work-scheduling/CPU improvements, not a promise of specific hardware
FPS. No quality tier, model/foliage count, render scale, source film bytes, shadow
resolution, Bloom or other artistic effect was reduced.

## Tests

- `node scripts/check-space-entry-types.mjs`: zero TypeScript errors.
- `node tests/hex-cinema-regressions.mjs`: all 96 selected-film input states
  resolve to resume, not next; chooser behavior, distant repaint suppression,
  cached bound equivalence and old-parent visibility contracts.
- `tools/browser/hex-cinema.cjs`: real WebGL compiles the reviewed HEX materials.
  For front radii `[0,40,80,140,330]`, old-surface covered pixels are
  `[8192,6936,4476,704,0]`; new-surface pixels are
  `[0,1256,3716,7488,8192]`. The old surface is fully present at front zero,
  disappears progressively, and complements the new surface. Also loads all
  eight actual poster images and checks every tile's hit location.
- `tools/browser/cinema-native-playback.cjs`: mounts the **delivered**
  LocalCinemaFilm component using its import map, real React/R3F, original local
  MP4s and real Chromium/MSE. All six native films begin playing without a
  manual Play action; resume retains selection; only one decoder plays; closing
  clears all sources. Two Drive originals are not falsely included in that pass.
- Updated intentional changed-behavior assertions in cinema seat/screen,
  spatial-UX and visual-preservation tests. Existing shader/postprocessing,
  original room/seat geometry and source footage checks remain.
- Full Node suite: 55/61 pass; six pre-existing unrelated failures remain
  (`hx9-exit-rules`, `hx9-panel-keys`, `hx9-pointer-contract`, `hx9-screen-only`,
  `product-live-previews`, `quick-portfolio`). No test was marked known/skipped.

Browser tests use external QA `playwright-core` / `@sparticuz/chromium` via
`NODE_PATH`, and a Pages preview at `ORBITA_TEST_URL` (default port 4182).
SwiftShader verifies rendering behavior here, not full-world hardware frame
pacing. A real-GPU interactive HEX/cinema soak is still recommended.
