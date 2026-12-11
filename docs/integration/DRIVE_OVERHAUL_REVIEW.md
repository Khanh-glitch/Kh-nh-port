# Drive overhaul — source integration and actual preview review

## Scope and provenance

Owner supplied a separate MENNIVERSE checkout in [this Drive folder](https://drive.google.com/drive/folders/11auhSPEK-bdKZBiG5ByedIUJTOeBug2Q) and requested its actual upgrades integrated precisely into our version, without old-version residue, then previewed. The long prompt used to create that checkout is design intent, **not proof that all of its acceptance criteria have been met**.

Working base: `f92eea1bef73a673fc52fdfc351927b36fae0440`. All work stays on `arena/296abea3-kh-nh-port`. No merge/deploy performed for this import.

`DRIVE_OVERHAUL_IMPORT.json` records incoming and integrated SHA-256 for 21 functional source files. **19 reproduce the incoming bytes exactly.** Two files have explicitly documented integration corrections below. Downloaded snapshots remain ignored under `google_drive/`; caches/build copies are not committed.

Comparison of the incoming published island's 96 embedded modules with our base identified nine changed modules: Cinema, Experience, Label, Player, Overlay, cinema/pickList, StationConsoles, SpatialGlass and EditorialDossier. All nine source files were downloaded, reviewed, and rebuilt through the existing publisher. The rebuilt island map matches the incoming map exactly except Player's documented focus correction; the other 87 module values are unchanged. The original source App/entry/loading/HEX/render architecture is retained.

The cockpit's upgraded runtime, styles and new stage-experiences module were imported separately. Its snapshot HTML was **not** copied over our shell/import map.

## Actual imported functionality

- Three-step, real-world guide now responds to choosing a view and browsing a project, supports localization/replay, precise key brackets and elbowed leaders. Related keys brighten; unrelated keys dim. House-light changes ease rather than snap. Hover tips and press/rebound feedback live on physical keys.
- Screen 01: creator identity/contact, project-linked roles/workflow, rotor interaction and email copy feedback. Screen 02: central catalogue/sequence rail, guide replay, contextual actions and medium-specific presentation. Screen 03: project README chapters, related work and contextual island information. This is the new triad, not an added second portfolio shell.
- Music: original local audio/video, explicit playback, seeking/cue controls and Web Audio analysis. Photos: contact-sheet presentation. Events: theatre/programme presentation. Games: original gameplay/live actions and existing documentation. Products: interactive process view where no public build is available. Film/research: medium-specific editorial slates, not fabricated deliverables.
- Keyboard, horizontal swipe/wheel, side-header focus and a narrow/coarse-pointer navigation dock complement the physical dashboard.
- SpatialGlass now has zone variants, grazing-angle material response, tapered rules and responsive action feedback. Dossiers have zone-specific composition, pagination, hover response, reveal/fade and distance-based release; landmark signs and object hints use the same vocabulary. Station controls and cinema programme/seat controls were updated as in the supplied source.
- Native scene dossiers preserve both walking and looking. Held movement survives opening/closing a dossier; tab hiding clears held input. Explicit lock/free-drag controls provide recoverable modes rather than taking over for every panel. Map includes view cone and marked-destination line.

This list describes code and tested paths; it does not claim every work, screenshot angle or device satisfies the entire quoted overhaul brief.

## What was deliberately not imported

1. **Cloudflare response mutations:** both supplied HTML snapshots contained Rocket Loader script rewrites; root also contained email obfuscation/event-handler mutations. These are server-response artifacts, not authored improvements. Our clean HTML was regenerated instead. Built root and cockpit are checked for these artifacts.
2. `dist-pages`, `.cache`, vendor copies, old root starter `src`, its package/lockfiles, and legacy `source/immersive` copies. They do not become alternative live implementations.
3. Older parallel lite/recruiter entry shells were not activated or copied over the new spatial deck. Compatibility files already in the base were not indiscriminately deleted: the active entry still selects only one implementation.
4. Historical CHANGELOG/architecture integration report were inspected but not imported as new accomplishment/evidence. Local-only review instructions and unavailable master media are not installed or silently substituted.
5. No new 3D/media assets, render-quality settings, renderer DPR/postprocessing, cinematic geometry or compression reductions were needed for this delta. Existing originals remain in place.

## Integration corrections (not silent redesigns)

- `readingView.js`: active media/info owns Escape before camera-navigation handling. Otherwise the previous capture listener prevents the new media return handler from running. Added projection validation for the enlarged guide/display composition; optional diagnostics are guarded by `__orbitaProbe`.
- `Player.tsx`: explicitly returning ownership to locked/free world look blurs the previous DOM control. A clicked Resume/lock button otherwise remains focused, causing WASD to be classified as UI-button input even while pointer lock is active. The browser test reproduces world movement without manually blurring the button.
- Existing browser audience assertions now reflect the supplied explicit choose → Play policy, including Drive previews. The media contract no longer demands that native scene dossiers block walking. No failing behavioral assertions were removed to manufacture a green result.

## Verification and limits

Completed locally on the rebuilt Pages output:

| Check | Result / scope |
|---|---|
| Source TypeScript; standalone sync; HX-9 sync; Pages build; diff whitespace | PASS |
| Import provenance / clean HTML / one island module graph | PASS |
| Supplied overhaul static contracts | PASS — source/bundle presence, **not** experiential acceptance by itself |
| Full static verifier | **60/66 PASS, six failures remain** |
| Actual production cockpit + background island browser journey | PASS: real boot; guide surface ownership; reactive steps; focused world-corner bounds; music playback progress; workflow selection; original 1920px gameplay; Escape return; VI/EN; 390×844 dock; zero unintended island-entry events |
| Audience/media/dashboard browser | PASS: exact featured orders, real original 1920×1080 Heroes clip; 146 frames / 0 drops at 5.9073 s in isolated media fixture; original 14 GLB controls; localized readiness; provider uses an intercepted test player |
| Player ownership browser | PASS: actual pointer lock/look/reacquisition; scene open/close keeps lock; W held through dossier close continues movement; free-drag/app input separation |
| Station/editorial browser | PASS: actual modules, bounded SDF text at chosen view, shared source miniature, new dossier |
| Cinema browser | PASS: direct provider control protocol and explicit native Play; **not live Drive permission verification** |
| Startup-error browser | PASS: injected authenticated failure details and Retry; not reproduction/resolution of owner's earlier hardware startup error |

Remaining full-verifier failures: `hx9-exit-rules`, `hx9-panel-keys`, `hx9-pointer-contract`, `hx9-screen-only`, `product-live-previews`, `quick-portfolio`. These are the same pre-existing six recorded at the base; the new walking-related stale media assertion was updated to the intended behavior and backed by a real held-key test. The verifier's word `KNOWN` in its printed table does not mean success; it exits nonzero.

The full cockpit journey was run under software WebGL. Hidden island preparation causes very long GPU/compilation waits in this environment. It checks **actual measured guide bounds** with a generous timeout, not an assumed animation delay. No claim of fast first-ready, smooth whole-world frame times, full handoff performance or zero degradation can be made from this test. No new baseline-vs-import performance benchmark or long-soak proof was obtained. The original user-reported startup failure is still not reproduced/resolved by this import.

The 390×844 run proves narrow layout/dock presentation, not physical mobile touch parity. Physical mouse/trackpad, all EN island copy, every dossier angle/light condition, real external-provider playback/permissions, and a complete end-to-end island handoff/long exploration remain to be reviewed. No claim of 100% brief completion or aesthetic approval.

## Preview and reproducibility

Live process: **MENNIVERSE · Drive overhaul**, port **4185**, serving `dist-pages` on `0.0.0.0`. Use `?` or H for guide replay; 1/2/3 for views. Preview root uses normal cinematic timing; test-only query speeds up assembly, not rendering.

```sh
npm ci --prefix source
(cd source && npx tsc --noEmit)
node scripts/sync-space-first-standalone.mjs
node scripts/sync-hx9-runtime.mjs
node scripts/build-pages.mjs
node tests/drive-overhaul-integration.mjs
node tests/overhaul-spatial-contracts.mjs
node scripts/verify-all.mjs --skip-build # currently exits nonzero, six failures
```

Browser tooling is environment-local, not a production dependency. `tools/browser/drive-overhaul-journey.cjs`, `cockpit-audiences.cjs`, `player-input-ownership.cjs`, `station-cinema-review.cjs` and `cockpit-startup-error.cjs` target `ORBITA_TEST_URL`. Station and Cinema runs select `STATION_ONLY=1` / `CINEMA_ONLY=1`. Logs are ignored under `.cache/drive-import/`.

Selected actual captures (not mockups, no baseline comparison implied):

- [Focused guide](../verification/drive-overhaul/cockpit-guide.png)
- [Music playing](../verification/drive-overhaul/cockpit-music.png)
- [Narrow cockpit](../verification/drive-overhaul/narrow-cockpit.png)
- [Island dossier fixture](../verification/drive-overhaul/island-dossier.png)
