# Creator / focus / preview lifecycle review

## Delivered locally

- Screen 01 is a complete, stable bilingual creator profile, not a project rotor: original portrait, full name / alias, existing authored role, lead quote, UEH education and graduation, owner-confirmed **3.79 GPA**, existing Sen Việt project-based position and practice description, location and original contact email. No newly invented employment, dates or quote attribution. No numbered arcs or hidden profile entries remain.
- All three original physical displays have a labelled **Read closer / Đọc gần** action. A close-up returns to all displays; all displays has a **Cockpit / Buồng lái** action. `1 / 2 / 3` select displays; `Esc` steps back; `E` steps single → all → cockpit. Media/photo Escape remains a separate first step. No pointer-hover camera switching added.
- Reading transitions use elapsed rendered-frame time: GPU-fence-skipped simulation frames no longer make the camera move in slow motion. Geometry, original three screens, shaders, lighting and rendering quality are not reduced.
- Short optional `H` guide is on the original glass and now explains actual controls, not rotor operation.
- Canopy still shows only **ĐẢO / percentage**, at the existing 1024×448 texture resolution, with translucent yellow left-to-right light. Independent measured text columns prevent `100%` colliding with `ĐẢO`; adaptive contrast applies to the complete percentage, not a dark stripe through its last glyph. Early launch warning/audio and no queued departure are retained.
- Products now uses the owner-supplied **https://heroes-assemble.onrender.com/** as an actual live iframe, not the gameplay video. The separate cinematic trailer remains on the selected final Drive source.
- RIPPLE uses the already-catalogued public **https://ripple-five-xi.vercel.app/**; the former `ripple-menden.vercel.app` redirected the fetch service to Vercel protected-deployment login.
- Five eager live iframe instances mount when Products mounts, independent of landing, distance and selection. A dedicated persistent CSS3D portal prevents the first app's DOM from being detached during concurrent Canvas-parent reconciliation. Rotation / selection / close preserve the same iframe instance.
- Selected-app reticle remains mounted. It fades to a faint 12% after 1.6 seconds of idle view, transitioning over .9 seconds, and wakes on real pointer movement or changed view yaw/pitch. Uses the same wall-clock timebase for activity and fade.
- Selection still pauses the fixed-location autonomous carousel, does not turn it toward the visitor, does not release pointer lock, and deliberate walk-away resumes rotation.
- Prominent Heroes repository link is removed from the catalog and filtered from rendered README links. This is **not source-code secrecy**: browser-delivered code and iframe URLs remain inspectable. No DevTools blocking or security-by-obfuscation claim.

## Browser evidence

`tools/browser/creator-focus-review.cjs` runs the real built cockpit and real camera:

- Pointer-click entry/back on the actual projected Screen 01, all three keyboard destinations, Escape/E hierarchy.
- Full bilingual creator profile, stable across project changes; no rotor nodes.
- Screen 01 content fits: client height **427**, scroll height **427**, width / scroll width **636** at the authored 672×497 surface.
- `100%` and label have a measured **37.24 texture-pixel gap**.
- Close-up screenshot waits for actual camera convergence, not just the mode event or a fixed delay.
- Controlled readiness is a **test input**, not a claim of actual island readiness.
- `browser.json`, `creator-close.png`, `creator-english.png`, `cockpit-100.png`; page errors **[]**.

`tools/browser/crosshair-preview-review.cjs` exercises delivered native island components with clearly marked **QA INPUT FIXTURE / NOT THE LIVE APPLICATION** child pages:

- All **five** iframes exist while the visitor is farther than 18m from Product Lab.
- Cooperative activity receives `false` while far and `true` after approach; iframe session survives select/close.
- Trusted pointer lock persists through select, movement and walk-away.
- Reticle is present on selection, fades when idle, wakes with movement.
- Correct two landscape / three portrait viewports, autonomous rotation / explicit pause / walk-away resume.
- Existing Station screen reuse remains covered.
- `../crosshair-preview/lifecycle-browser.json`; page errors **[]**. **This is lifecycle/input testing, not remote gameplay certification.**

## Unresolved external-app requirements — do not mark complete

1. **MathPath grey error is not proven fixed.** The fetch service can read its landing page, but sandbox Chromium reports `net::ERR_CONNECTION_CLOSED` even on a direct top-level navigation. It also fails direct APEX and MENNIVERSE navigation, so this sandbox failure does not establish MathPath's deployment headers. No actual MathPath response headers were obtained; do not assert an X-Frame-Options or CSP diagnosis without them.
2. Public RIPPLE page / Heroes game menu were readable with the fetch service. Full anonymous in-iframe playback for these or the other remote apps has **not** been certified by the sandbox browser. Render cold start, origin policies, authentication and app errors remain external deployment concerns.
3. Proximity now **signals** `ORBITA_SPATIAL_ACTIVITY {active}` after eager initialization. A parent cannot actually pause/start an uncooperative cross-origin application's internal loop, or forward locked-crosshair clicks into its DOM. Existing `ORBITA_SPATIAL_HELLO / READY / INPUT` bridge is source-window + exact-origin checked, and requires implementation on each actual child app. The fixture validates this contract, not its adoption by remote deployments. No proxy around deployment protections, fake gameplay, cross-origin synthetic DOM clicks, or cursor ejection was introduced.
4. To finish MathPath diagnosis, inspect actual response headers and console in the owner's deployed browser. If the child prohibits embedding, adjust the child deployment's legitimate frame policy (all intended ancestors) or provide a public embeddable build. Parent CSS cannot override a child `frame-ancestors` / X-Frame-Options restriction. To finish proximity-start/game input, integrate the cooperative bridge in the child applications.

Reference consulted: MDN `Content-Security-Policy: frame-ancestors`, https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors (each ancestor is checked; parent frame-src and child frame-ancestors are distinct).

## Verification / delivery

- TypeScript `source`: PASS.
- Editing registry sync, 26-project catalog sync, standalone island sync, HX9 sync and Pages build: PASS.
- Full static Node suite with the new creator contract: **66 PASS / 5 known pre-existing failures**: hx9-exit-rules (undefined fixture), hx9-panel-keys (old labels), hx9-pointer-contract (mock href), hx9-screen-only (unavailable historical baseline asset), quick-portfolio (obsolete 2D anchor). They are not represented as passing.
- `tests/creator-focus-contract.mjs`: PASS.
- Original trailer source-routing and targeted catalog / README / bilingual / project reliability regressions remain separate from live-game playback.
- Local working branch only. No commit, push, merge or deployment performed.

## Recording correction

Previous inline voice **37** (“no public playable build”) is obsolete after the owner supplied Heroes' URL. Replacement proposal:

> Heroes Assemble is ready to play. Select the screen to pause the carousel, or open the original game.

No replacement recording has been supplied or synthesized; only the previously supplied island-loading recording is wired.

## Follow-up: warm preview HTML leaked above cockpit (user screenshots)

The user reported two tiny multicolour rectangles covering the UEH line. This
was reproduced in the **integrated root**, not in the standalone cockpit frame.
With bright QA-only child pages the same two rectangles painted over the text
(`integrated-before-layer-fix.png`); hiding only the warm preview host removed
them (`integrated-preview-hidden-diagnostic.png`). The failure was app iframe
paint, not corrupt fonts or GLB z-fighting.

Cause: eager Html previews carry child z-indices up to 45, while the early
cockpit overlay is 25. Their new stable portal lacked its own stacking context
and had no cockpit-phase paint gate. Its children could therefore escape above
the cockpit during island preparation. The earlier standalone cockpit test did
not contain the background island and could not catch this integration defect.

Fix in Products:

- Create the portal with `isolation:isolate; z-index:0; display:none` before it is
  attached, containing all child z-indices below the cockpit.
- A layout effect opens paint only when phase is `playing`. Use `display`, not
  inherited `visibility`, because Html sets child visibility explicitly.
- Do **not** unmount, remove src, reinitialize, or distance-gate the five pages.
  Only their paint is gated; eager initialization and session lifetime remain.
- No geometry, shaders, lighting, render resolution or text quality changed.

`tools/browser/cockpit-preview-occlusion.cjs` now passes on the actual integrated
root with the real cockpit frame and background island: all five frames mounted,
host display none / isolation isolate / z-index 0 during the close-up, no page
errors. `preview-occlusion.json` and `integrated-profile-no-leak.png` record it.
The lifecycle fixture also passes an intro → playing paint-gate round trip,
asserting the **same five iframe instances** survive, then rechecks reticle,
trusted pointer lock, carousel resume and Station reuse. These fixture pages
are not substituted gameplay and do not certify remote app availability.

TypeScript, rebuilt standalone/Pages delivery, creator contract, provenance,
product lifecycle and project-reliability checks pass. Local preview only;
no push, merge or deployment.
