# Optional three-display operating demonstration

## Scope

Owner-authorized prototype following rejection of the floating guide and the short-tooltip replacement proposal. This iteration tests **one lesson: how the three original cockpit displays relate to the selected work**. It is not a complete redesign of all onboarding, island exploration or gestures.

- Removed the former floating glass panel, keycap brackets, leader rails, invisible click plane, automatic first-run opening and action-forced three-step progression.
- `?` / `H` explicitly opens the lesson. Desktop frames the original three displays using the existing camera; the demonstration is typeset on their existing projected DOM surfaces. No cloned scene or flat portfolio replacement.
- Three perspectives: creator role/workflow, actual work, available contributions/documentation. Existing portfolio facts and media are not changed.
- Manual selection or optional 4.8-second attention sequence. Pause/close/replay are available. The sequence changes highlights and explanation only, not projects, media, sound or island entry.
- On narrow/portrait layouts, manual perspective selection frames the corresponding original screen and moves the same transport controls with it. This is a camera focus, not a flat mobile substitute.
- Reduced motion and narrow/portrait layouts offer manual stepping instead of timed attention playback. No new shader, render-quality setting, texture downgrade, postprocessing change or media transcode.
- Browsing, reading, media interaction or camera navigation yields to the visitor. Explicit close restores the preceding view; takeover does not restore over the visitor's new destination. Tab hiding and disposal cancel playback.
- VI/EN, native button semantics, focus-visible styles, polite current-lesson announcement and keyboard activation. The transport preserves focus when moved between original panels; closing releases focus from hidden lesson controls.
- A live media/info session blocks starting the demonstration; it is not interrupted or reset by the guide.

## Reproduce

```sh
node scripts/sync-hx9-runtime.mjs
node scripts/build-pages.mjs
node tests/cabin-demo-controller.mjs
node tests/cabin-affordances.mjs
node tests/drive-overhaul-integration.mjs
node tests/overhaul-spatial-contracts.mjs
node scripts/verify-all.mjs --skip-build

# Start static dist-pages server on 0.0.0.0:4186 using process tools.
NODE_PATH=$PWD/.cache/qa/node_modules \
LD_LIBRARY_PATH=$PWD/.cache/lib/lib \
ORBITA_TEST_URL=http://127.0.0.1:4186/ \
node tools/browser/cabin-demo-review.cjs
```

The import manifest retains the historical incoming/integrated fingerprints at `528f50f`. `postImportRevisions` separately records these authorized later edits; this design iteration is not misrepresented as byte-identical to the imported source.

## Limits

- Visual treatment is a prototype for owner review, not an assertion of aesthetic approval.
- Original cockpit framing makes side-screen body text relatively small in desktop overview. Increased lesson typography and explicit focus on narrow layouts mitigate this; real-device and owner review remain important.
- Browser QA uses the actual scene with software GPU and accelerated diagnostic entry. It is not a performance comparison or owner-hardware soak test.
- Projected surfaces move continuously during camera convergence. The browser script uses native keyboard activation for demonstration transport as well as pointer entry, rather than disabling rendering or replacing the scene to satisfy locator stability heuristics.
- This task does not retest live external provider permissions, media quality, all island journeys, or Cloudflare deployment. No merge/deploy is implied.
- The verifier still has the six previously documented failures: `hx9-exit-rules`, `hx9-panel-keys`, `hx9-pointer-contract`, `hx9-screen-only`, `product-live-previews`, `quick-portfolio`. Do not report the whole suite as green.

## Verification result

- Published build and four focused Node tests: **PASS**.
- Full static verifier: **61/67 PASS**, with exactly the six historical reds listed above. This is not a fully green suite.
- Actual browser journey: **PASS** (`CABIN_DEMO_PASS`). Pointer entry; native keyboard transport; play/pause/manual attention; unchanged selected project and no launched media; VI/EN; Escape; actual browse takeover; reduced motion; narrow layout destination and guide stepping; zero accidental island launches; zero captured page errors.
- A browser run exposed a genuine takeover bug when a visitor requested the **already focused** screen. Navigation now exits the demonstration even when the camera destination does not change; a dedicated controller regression covers it.
- Persistent actual-scene evidence: `triad-role.png`, `triad-work.png`, `triad-dossier.png`, `narrow-cockpit.png`. The narrow capture waits for the original center display to fit instead of photographing an intermediate camera pose.
- The broader Drive overhaul media/island journeys were not rerun in this iteration. `drive-overhaul-journey.cjs` has been updated to the new optional guide contract for subsequent runs.
