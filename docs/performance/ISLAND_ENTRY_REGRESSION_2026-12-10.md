# Cockpit → island regression repair (2026-12-10)

## Scope and constraints

Repair the unstyled/flat portfolio flash, lost background island preparation,
and Chrome Out of Memory on island entry. No reduction to visible quality,
textures, models, foliage counts, material shading, shadows or postprocessing.
Changes stay on the session branch. No deployment/push is part of this repair.

## Root causes

1. **Two routes exposed flat content.** `build-fallback.mjs` automatically
   displayed the entire recovery portfolio on a boot failure; that is not a 3D
   entry screen. Separately, the native spatial deck appended stylesheets
   asynchronously but exposed its DOM before the sheets and physical glass
   homographies were ready. On a cold cache this could display an unstyled
   profile. Recovery is now explicit-only (with no-JS accessibility retained),
   and the glass DOM is revealed atomically after both stylesheets load and
   projection is applied. A stylesheet failure is reported, not silently shown.

2. **Background preparation was replaced by navigation.** Main `77a5766`
   (`Isolate cockpit and island document lifetimes…`) deliberately navigated to
   a new island document. It discarded any prepared state and necessarily
   allocated/compiled again after entry. The early shell also advertised ship
   readiness as destination readiness. The preceding `a3015ee` tied visible-DPR
   preparation to cockpit release. These routes could not provide a prepared
   destination before the click. There is now one island Canvas lifetime:
   prepare behind the cockpit, render at actual visible DPR, await a
   nonblocking GPU-completion fence, then reveal the same Canvas. Retirement
   acknowledgement is cleanup, not permission to start destination loading.
   Resize/DPR changes revoke readiness until reconfirmed. Signals are checked
   against both iframe source and same origin.

3. **The OOM was a recursive Troika shader hook, not proof that the art needed
   to be cut.** HEX treated `DerivedMaterial.onBeforeCompile` as an ordinary
   callback slot. Its getter returns Troika's upgrade function; its setter
   actually registers a post-upgrade callback. Wrapping the getter and assigning
   it back creates upgrade → wrapper → upgrade recursion, expanding shader and
   cache strings until V8 exhausts its heap. Preserving live SDF materials
   (history includes `ecc433f`) made this path reachable; cloning text materials
   again would lose glyph/outline state rather than fix the hook contract.
   HEX now patches the real base material, deduplicated across outline/fill
   passes, and leaves Troika's accessor alone.

4. **Unbounded competing GPU work amplified the stalls.** A hidden demand loop
   can be awakened by Troika/Suspense invalidations; bounding only island work
   does not prevent a continuously submitting cockpit from starving its fence.
   Intro rendering now uses R3F `never` mode with explicit, input-aware advances
   and at most one unfinished GPU frame per context. The cockpit likewise
   checks its previous fence without blocking before submitting another frame.
   The playing island returns to its original `always` loop. Shader compilation
   is batched (including GPUs without parallel shader compilation), invisible
   alternate worlds are not compiled as if visible, and unrelated showcase
   warmups wait for the entry owner's completed material/program setup.

## What remains identical

- Original six cockpit GLBs, camera/reading poses and projection, texture sizes,
  light/geometry counts, and visual shaders.
- Original UEH components and their props. Only admission over browser turns
  changed; all components exist before preparation is acknowledged.
- Island material/geometry/foliage assets, 2048 shadow maps, Bloom,
  chromatic aberration, film passes and ACES settings. Existing user-selectable
  quality modes were not redefined or reduced.
- Native projected glass and accessible recovery remain; no flat portfolio is
  substituted for the real island in normal flow.

`Products.tsx` was aligned with the *already deployed* public Ragnarok source
link: the standalone synchronizer otherwise reintroduced a blocked old private
origin. The Products/LiveApp embedded formatting differences come from syncing
existing reviewed sources, not a new eager iframe loading path.

## Validation performed

- Before fix: actual Chromium direct-island run reproduced V8 OOM around 78s,
  approximately 1.97 GB heap / 2.88 GB RSS.
- `node tests/hex-derived-material.mjs`: real Three/Troika fill, outline and new
  material callbacks, stable shader strings/cache keys across 100 repetitions.
  The same test against HEAD's old mask fails early with `Recursive Troika
  shader upgrade` rather than exhausting the test process.
- `node tests/island-background-entry.mjs`: executes the authored early shell
  with authenticated and spoofed messages, cached-frame/bootstrap race,
  single-start semantics, direct links and listener/timer cleanup; verifies
  authored/deployed shell equality and no automatic flat recovery.
- Real Chromium direct-island run reached full visible-DPR readiness at about
  130s, no context loss/OOM at the former crash boundary.
- Real cockpit + real island browser probe with diagnostic assembly speed 30
  and **no click until ready**: destination reached visible readiness at about
  232s, 400×240 / DPR 1, 84 shader programs. Hidden scheduling then suspended.
  After J: URL unchanged, one island Canvas, cockpit removed, context intact.
  Before adding cockpit-side backpressure, the same software-rendered run
  reached only 18 island advances by 296s; the bounded version completed.
- `tools/browser/spatial-first-paint.cjs`: Chromium intentionally delays both
  instrument CSS files; no flat content is exposed, then all three physical
  matrix3d projections work and disposal removes the deck. Passes.
- `tools/browser/island-entry.cjs` with `ENTRY_PROTOCOL_FIXTURE=1`: passes
  against the real island renderer. Asserts automatic full-DPR readiness,
  stopped hidden scheduling, identical Canvas node and document across J,
  reveal before deliberately delayed retirement acknowledgement, no flat
  fallback, no context loss and no page errors. The protocol fixture substitutes
  only the iframe messages, not island assets, shaders or readiness.
- `node scripts/check-space-entry-types.mjs`: compiler exit 0, zero errors.
- Pages build and focused readiness/material/visual-preservation contracts pass.
  Canonical sync/build rerun is byte-idempotent for both published HTML files.
  Final standalone test runner: 53/60 pass, seven existing failures below.

**Timing limitation:** this sandbox runs Chromium/SwiftShader software rendering,
not the visitor's hardware GPU. The above long times are diagnostic, not load
or FPS promises. Full-resolution/high-DPR hardware frame-pacing and a long
interactive island/HEX/showcase soak still require a hardware browser. No claim
of zero remaining possible browser/driver OOM is made.

## Tests with existing unrelated failures

The baseline full runner had 16 unexpected failures before edits. After
updating contracts that explicitly described the removed navigation/automatic
flat fallback and unchanged callback signatures, seven existing failures
remain: `hx9-cinema-screen`, `hx9-exit-rules`, `hx9-panel-keys`,
`hx9-pointer-contract`, `hx9-screen-only`, `product-live-previews`,
`quick-portfolio`. They concern old authored/data-URL assumptions, historic
byte-freezes, removed eager app previews, or an always-visible 2D quick link.
They have not been marked known, skipped or weakened to claim a green suite.
The separate recruiter-triad checker likewise still assumes an embedded data
URL for the now-authored `ship/exhibition` module. Copy-editor export was
refreshed to current source so its independent staleness check passes.

## Reproduce

```sh
npm ci --prefix source --no-audit --no-fund
node scripts/sync-hx9-runtime.mjs
node scripts/sync-space-first-standalone.mjs
node scripts/sync-portfolio-standalone.mjs
node scripts/build-fallback.mjs
node scripts/build-pages.mjs
node scripts/check-space-entry-types.mjs
node tests/hex-derived-material.mjs
node tests/island-background-entry.mjs
node tests/hex-preservation.mjs
node scripts/verify-all.mjs --skip-build  # seven failures described above
PORT=4182 node scripts/serve-pages-preview.mjs
```

Browser regressions require external QA dependencies `playwright-core` and
`@sparticuz/chromium` in `NODE_PATH`, or a compatible `CHROMIUM_PATH`. System
Chromium shared libraries must be installed. No QA browser/dependency binaries
are checked into the repository.

```sh
node tools/browser/spatial-first-paint.cjs
node tools/browser/island-entry.cjs
# Isolate parent/real-island lifecycle from cockpit GPU cost, including an
# intentionally delayed retirement acknowledgement:
ENTRY_PROTOCOL_FIXTURE=1 node tools/browser/island-entry.cjs
```
