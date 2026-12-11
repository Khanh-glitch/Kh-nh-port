# Spatial UI redesign — contextual guidance, editorial glass, continuous look

This revision supersedes the FOH-hardware interpretation in `docs/performance/COCKPIT_SPOTLIGHT_STATION_PLAY_2026-12-10.md`. The owner's reference is the **floating stage programme in screenshot 3**, not the physical FOH console. The previous version passed structural tests but failed visual/interaction review. Passing a test is not aesthetic approval.

## Research → design decisions

- Roblox's UI/UX guidance prioritizes the current task, proximity, hierarchy, consistent visual language, and restrained attention cues. Apply that here by putting the instruction beside its action and outlining the actual key, instead of explaining three displays from a fourth display above the windshield. [4](https://create.roblox.com/docs/production/game-design/ui-ux-design)
- Apple's spatial-input guidance describes comfortable central content, legible viewer-facing surfaces, clear target feedback and generous targeting space. These are useful principles, not permission to copy visionOS or reduce the existing scene's visual quality. [3](https://developer.apple.com/videos/play/wwdc2023/10073/?time=741)
- The stage reference supplies the art direction: floating, feathered glass; editorial type; luminous accent; negative space; no heavy monitor case, doubled borders, mechanical feet or filled button grid.

## One coherent interaction language

### Cockpit

- The three real displays remain the content. Their physical key rows are the primary navigation. Removed the repeated 01/02/03 strip, repeated island action, repeated count/gesture footer and unused detached versions of those controls. Language and the contextual content action live in the existing display header.
- Three short guide groups remain, but the guide is now a compact holographic annotation **below the key row**, in the console's negative space, not a monitor in the windshield or an overlay over the project glass.
- Actual individual keycaps receive fine corner brackets, with a shared leader connecting instruction and targets. Only the currently relevant row/actions are outlined: main row 3 → 2 → 1 targets. Changing focus moves the guide/targets to the relevant row.
- The reading-camera fit includes the guide's actual world-space extent. This preserves it when focusing a display instead of letting the camera crop it away. The optional-island step explicitly returns to the cockpit; it does not enter the island.
- Guide controls have hover feedback. Its whole glass surface owns input, including empty space; a body click is consumed, never passed to a launch surface behind it.
- Session key changes to `menniverse-context-tour-v5`. `H` reopens; `N` advances; Escape closes. A clipped accessible nav/live region remains available, without duplicating visible controls.

### World dossiers, HQ, hints and welcome

- `SpatialGlass` is a shared WebGL shader veil with feathered edges, a subtle accent wash and one fine luminous mark. It does not rasterize interface text or introduce a second canvas.
- `EditorialDossier` replaces the two rigid black slabs with a single anchored editorial composition: story on the left, paginated work on the right, one close action. Narrow viewports use a single-column story/work switch.
- `PanelText` bounds complete live SDF text by width AND height. The dossier keeps real destinations, pagination and accessible HTML reading alternatives.
- HQ's three surfaces now use the same editorial glass, not physical desks/monitor cases. Removed old kiosk colliders after removing the desks, so there are no invisible furniture obstacles.
- Object hints and the landing welcome use this shared visual language too; they no longer introduce another family of thick boxes.
- Existing original stage panels, effects, world geometry, materials and full-quality media are not replaced or downsampled.

### Input ownership

- **Scene-native dossier ≠ HTML provider UI.** Opening a world dossier no longer calls `document.exitPointerLock()`.
- Locked look remains active while a dossier is open: look, aim at its real Hit controls, click, then E/Escape or Close to return. Closing preserves an existing lock; it does not request another unnecessarily.
- Escape's browser-level unlock gets a short recovery grace period. A deliberate next canvas click reacquires look instead of opening a random underlying object.
- External embedded apps/Drive still intentionally receive the cursor, because their actual controls require it. This change does not try to bypass browser pointer-lock or cross-origin policies.

## Root causes found during this revision

1. Guide raycasting handled only its buttons. An empty part of the panel returned “no hit”, leaving the canopy/island handler eligible. The new capture-phase owner consumes the entire guide surface and stops same-event propagation.
2. Dynamic guide descendants were eligible for static GLB batching because the old check inspected the mesh but not a dynamic ancestor. The batcher now excludes dynamic subtrees; guide text/decorations explicitly carry that identity too. This prevents detached/frozen fragments and geometry cutting through the guide.
3. Transparent-glass sorting could draw the veil over its own text. New surfaces explicitly order veil → accent/action → type, retaining scene depth tests.
4. UI geometry can be “in the viewport” but still hidden behind opaque projected display content. The guide is placed outside those display quads, not fixed by increasing a DOM overlay z-index.
5. Dossiers were native WebGL yet opening them explicitly relinquished pointer lock, while look was disabled behind the dossier. Preserving the original owner removes the need for a fragile release/reacquire round-trip.

## Evidence and limits

| Check | Result |
|---|---|
| Source TypeScript, standalone sync, Pages build, whitespace | PASS |
| Focused cabin/audience/cinema/media contracts | PASS |
| Updated spatial-ux and beacon-media-panel contracts | PASS; assert the new shared shader/SDF module and anchored geometry instead of requiring obsolete boxGeometry |
| Full delivered cockpit, 1280×800 | PASS 3 raycast Next actions, 3/2/1 key brackets, live project selection, no duplicate view/island controls, body click does not dispatch island entry, replay and focused guide within camera bounds |
| Input browser | PASS actual pointer lock acquisition/reacquisition; scene `openPanel` retains it; observed locked yaw deltas work while dossier is open; `closePanel` retains the owner |
| Station/editorial browser | PASS measured text bounds before and after opening the new dossier, shared miniature and scene rendering; screenshots visually inspected |
| Audience/media fixture | PASS role order, native controls and Drive protocol fixture; original 1920×1080, time 6.0071 s, 148 frames / 2 dropped |
| Full verifier | Still the six pre-existing failures: hx9-exit-rules, hx9-panel-keys, hx9-pointer-contract, hx9-screen-only, product-live-previews, quick-portfolio |

- Early QA caught the guide below projected HTML, transparent sorting obscuring its title, and a focused guide partially outside the view. These were corrected; the later guide run waits for actual focus and all four world corners to be in view, rather than treating the first transition frame as settled.
- Browser rendering uses headless Chromium/SwiftShader. The media fixture is **not** a performance measurement of the full island/cockpit. No zero-drop or physical-device claim.
- The Station fixture is Platform + Station + Cinema with the new dossier, not every exhibit/effect in the complete production island. The full-world light/bloom balance and physical panel picking still need owner/device review.
- Pointer-lock testing observes yaw changes on actual delivered mouse events because headless Chromium can produce cancelling warp pairs. It does not substitute for a physical mouse/trackpad test.
- Drive is still a protocol fixture, not proof of real Drive permissions/playback. Earlier APEX/BigBass data gaps are unchanged.
- No merge/deploy. The aesthetics remain subject to owner review in **Portfolio preview, port 4185**; this report does not label them “100%” or approved.

Local evidence, intentionally not committed: `.cache/context-guide.log`, `.cache/context-input.log`, `.cache/context-station.log`, `.cache/context-audiences.log`, `.cache/context-suite.log`; `.cache/redesign-real-ship.png`, `.cache/context-guide-focused.png`, `.cache/context-editorial-dossier.png`, `.cache/station-miniature-review.png`.

## Subsequent owner startup-failure report

The owner then reported the generic cockpit-startup error screen on preview 4185. Its screenshot does **not** expose `ORBITA_SPACE_RENDERER_FAILED.reason`, so the cause cannot be established from that image. It is an open user-reported defect, not aesthetic approval or a resolved issue.

- Rechecked the current served URL with a fresh browser and normal timing (no diagnostic acceleration), then reloaded the same browser: both reached six loaded parts / completed cockpit with no reported startup failure (`.cache/boot-normal.log`). This does not disprove the owner's failure or identify its cause.
- Added an expandable failure category and bounded, plain-text actual reason to the recovery UI. Large data URLs are redacted; details remain in the browser and no telemetry is sent.
- Fault-injection browser test `tools/browser/cockpit-startup-error.cjs` verifies authenticated iframe failures surface their actual reason and Retry creates a new iframe load. This is not a reproduction of the owner's hardware/network condition.
- Corrected teardown of the capture-phase cockpit click listener to use the matching capture option. This is cleanup correctness, **not** a claimed cause/fix for the startup screenshot.
- TypeScript, sync/build, startup recovery contract and injected-failure browser test PASS. Actual owner failure remains unresolved until its reason is available; do not attribute it to cache, GPU or device performance without evidence.

## Main integration for owner-requested merge

Owner cancelled rollback and explicitly requested merging the current version. Integrated `origin/main` at `ad1392c` on the working PR branch. Conflicting alternate handoff logic is resolved in favour of this PR's single island lifetime, fully-painted launch gate, GPU-fenced hidden scheduler and pre-HEX material preparation; switching to main's prepared-but-not-ready gate would contradict this version's launch ownership. Retained main's bounded original-photo cache/request residency and adaptive exhibit mounting, and registered both changed source modules in the standalone publisher. Main's resource smoke contracts/browser gate were aligned to the actual fully-ready launch protocol, rather than accepting an earlier readiness promise. Generated HTML and hashes rebuilt from resolved source.

Post-resolution checks: source TypeScript, sync, Pages build, standalone boot, startup recovery, island resource handoff, cabin/spatial/audience contracts PASS. Normal URL fresh browser + reload each reached all six cockpit parts with no reported startup failure; injected failure reason/Retry browser PASS. These do not resolve the owner's unreproduced startup error, nor establish a full-world soak result. Previously recorded full-suite failures remain a limitation.
