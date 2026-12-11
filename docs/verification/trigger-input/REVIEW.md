# Trigger / keyboard ownership follow-up

Date: 2026-12-10. Local branch only; preview 4190; no push/deployment.

## Audit scope and findings
Reviewed all explicit island-source keyboard listeners, focus/lock changes, input-owner state writes and event-consumption sites (60 static sites in `ownership-sites.json`). This is an ownership-path audit, not a claim every possible interactive object and browser/device combination has been exercised.

Concrete hazards corrected:
1. Player shared the visual asset Suspense boundary. A newly suspended font/world/song subtree could also suspend its frame subscription. Player is now outside that boundary, still mounted in the same Canvas.
2. A stale focused button/link caused the old key handler to reject movement even while canvas pointer lock owned input. Locked world keys now survive non-editable UI focus; real editing controls are still protected.
3. Window-dispatched touch adapter events have Window as their target. The old unchecked cast could call `Window.closest`, throwing instead of moving. Target narrowing now uses `instanceof HTMLElement`.
4. Key releases are processed before target/modifier guards; entering an editor or losing browser focus clears held movement. Canvas pointer interactions focus the canvas without scrolling. Scene activation clears stale UI focus without changing input mode or requesting a new lock.
5. Optional official-YouTube HEX presentation divs were pointer-enabled. They are now pointer-disabled and inert (including Tab focus); the existing world-space retry Hit remains the playback interaction. Local HEX video is excluded from Tab order. No media retry handler consumes movement keys.
6. R recall, Q/H quality and M index shortcuts now ignore editing, composition, modified browser shortcuts and paused state. Ctrl ascent/descent counterpart remains accepted by Player (Control descent tested).

No blanket auto-resume, forced pointer recapture, removal of text input, or intentional Cinema/provider handoff was added.

## Reviewed intentional owners
- Pause / lock loss / lock rejection: pause remains intentional; Resume explicitly reacquires, with bounded failure feedback. Hidden tab and browser blur clear held input, not unsolicited focus recapture.
- Orb corridor: intentionally owns camera until E/Escape leaves; its state guard remains unchanged. Existing pure orb-key contract tested separately; full corridor end-to-end not rerun here.
- Cinema: sitting intentionally stops translation. Provider playback intentionally hands native cursor to the cross-origin provider; explicit Back restores the prior preference/lock. Browser regression rerun passed with a labeled provider fixture, not actual Drive playback proof.
- Product preview: scene selection retains world ownership. Native iframe interaction remains a deliberate grant; text input is not stolen. Existing product contracts and Player owner-cancellation test passed. Remote-game gameplay remains uncertified.
- FOH photo/info focus: does not take Player keyboard ownership; Escape and walking away close focus. Song requests only change reality state, never pause/free/lock state.
- Cockpit-parent capture is separately gated to the active cockpit before engagement; it does not forward island-play keys. Cockpit source is outside the 60-site island inventory.

## Browser results
### Real piano components, world draw enabled
`ORBITA_FULL_HEX=1 ... node tools/browser/piano-trigger-input-review.cjs`
Evidence: `full-hex/browser.json`.
- Actual built Player, RealityHost and Sheets; full original UEH world rendered, reduced test DPR .25; no media/network mocks.
- Native E raycasts real Mùa Hạ sheet; real idle→ignite→sweep.
- Native E raycasts Nếu ngày mai sheet to switch inside HEX; native R starts retraction.
- Movement retained after each trigger, including Ctrl descent, scene dossier open/close and pending visual-asset suspension. Pointer lock true and paused false throughout movement samples.
- Window-dispatched movement adapter and text-field typing passed; page errors empty.
- Active and return-idle snapshots explicitly selected to bound CPU-only runtime: this does NOT certify complete natural sweep/retract timing. Pending asset is deliberately injected to test input isolation.

### Additional regression runs
- Diagnostic no-world run also passed; initial `browser.json` predates optional `worldDraw` metadata but scope explicitly names the diagnostic. It is not substituted for the full-world result.
- `player-input-ownership.cjs`: PASS — real pointer lock/look, free drag, owner changes, held walking across dossier open/close, lock reacquisition.
- `cinema-provider-input-review.cjs`: PASS — trusted provider-fixture click and explicit Back restores input.
- `vng-headquarters-review.cjs`: PASS — real 1080p VNG clip, unmuted, volume exactly 0.5; away/far pause; all tested Beacon landing heights between 2.5 and 2.7.

Initial software-rendered piano attempts were not stable: a fixed 650 ms movement window was sometimes too short; an unaccelerated natural active-phase wait timed out; one switch aim missed the sheet while it floated into position. Harness now waits for measurable movement rather than assuming FPS, re-aims after sheet movement, waits for completed lock state, and explicitly labels controlled phase snapshots. These earlier failures are not evidence of a zero-lag production fix. The precise original user's whole-island freeze was not isolated to a single cause; fixes cover demonstrated input hazards and tested trigger paths.

## Final source/build checks
TypeScript noEmit, sync-space, sync-hx9 and build-pages passed. Eight contracts passed: trigger-input-ownership, drive-overhaul-integration, vng-headquarters-beacon, portfolio-media-contract, product-live-previews, piano-colossus-integration, hex-preservation and hex-cinema-regressions. Final inert-only change on optional HEX YouTube container is static-contract/build verified; optional YouTube player was not instantiated in these piano runs (default local video route).

## Other requested settings
- VNG main-screen volume fixed at 0.5 both initialization and every frame, replacing distance-dependent 0.2–1 volume. Global mute still applies. Provenance manifest includes volume.
- Beacon icon landing height raised from 1.25 to 2.6; start height 6.5. Existing wide radius, hitboxes and shaped focus feedback retained. No whole-island crosshair/occlusion sign-off is implied.
