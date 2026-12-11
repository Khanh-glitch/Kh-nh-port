# VNG / Headquarters / Beacon — local verification

Date: 2026-12-10. Local working branch only; no push or deployment.

## Implemented
- VNG projector uses the exact supplied Drive clip `1EQpfq5xgkFm1NIGmva1pOE_tA8oDarA7`, downloaded and optimized as local H.264/AAC, not a Drive iframe. Original MD5 and derivative SHA-256 are recorded in `docs/integration/VNG_MAIN_SCREEN.json`. Original secondary photo reel retained.
- Metadata preload within 28 m; playback enters within 18 m and exits at 20 m, requires front-facing gaze (hysteresis), visible ancestors, playing phase and no open panel. Sound requested by default, respecting global mute. Gesture retry handles browser autoplay rejection; no promise of sound before browser activation.
- Headquarters: three enlarged information panes around the structure, clearer creator/capabilities/exploration content, opaque backing for text, central directory wrap. Miniature and existing actions retained.
- Beacon: landing height 1.25, spread radius 9.2–10, larger interaction hitboxes; icon-shaped backface contour and stronger emissive feedback on targeted icon.

## Reproducible checks
- TypeScript noEmit: PASS.
- sync-space-first-standalone, sync-hx9-runtime and build-pages: PASS after final lifecycle guards.
- `node tests/vng-headquarters-beacon.mjs`: PASS; exact clip/hash, source policies, generated modules and media bytes.
- drive-overhaul-integration, portfolio-media-contract, product-live-previews, ragnarok-gameplay-replacement, cockpit-audiences, overhaul-spatial-contracts, foh-immediate-footage: PASS.
- Updated portfolio-media-contract's lexical matcher to accept both `it.id` and safe `it?.id`; production null-safety was not removed to satisfy a regex.

## Browser evidence
`tools/browser/vng-headquarters-review.cjs` serial real-component test against rebuilt output, trusted visit click. See `browser.json` and PNGs in this folder.
- Real video 1920×1080, unmuted, currentTime 2.344802, no media error.
- Far no-load, near + look playback, look-away pause, resume and far pause assertions passed.
- Three panes found at radius 5.15; six lowered/spread icons; one targeted outline, emissive ~3.2; errors array empty.
- Screenshots manually inspected after rerun: creator panel backing now avoids central structure crossing its text. Wide headquarters shot remains dark; text at distance is small. This is not a final lighting/readability sign-off.

## Not certified
Harness renders actual components but is not the full island walking route. Beacon targeting was injected through the hover store, not demonstrated by actual crosshair picking. Full-island crosshair acquisition, all pane actions, all occlusion angles, and visual polish remain unverified. Unmuted playback is proven after a trusted gesture, not before browser autoplay permission. No claim of zero-lag playback across devices.

## Follow-up superseding original settings
2026-12-10: owner requested higher Beacon icons and VNG 50% volume. Landing height is now 2.6 (start 6.5), not the original 1.25; wide radius and feedback retained. VNG uses fixed volume 0.5 rather than distance attenuation. Latest browser.json confirms real1080p unmuted volume0.5 and raised icon coordinates. See ../trigger-input/REVIEW.md for input audit and complete follow-up scope.
