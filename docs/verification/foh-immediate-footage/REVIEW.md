# FOH event footage — remove artificial waiting

## Cause in local code

`LedVideo` already requested autoplay at provider readiness, but:

- It deliberately kept footage hidden until `showElapsed() > 2.6`, even when the provider was ready/playing.
- It waited25s before trying a muted retry after an unsuccessful audible autoplay, then waited another5s to report blockage.
- The provider DOM stayed hidden while loading, leaving visitors looking at the stage without seeing actual provider progress.

These are confirmed code paths, not a claim that every reported wait was caused solely by them. YouTube API/network/embedding availability remains independent.

## Scoped fix

- No2.6s reveal gate; immediately show the projected provider including genuine loading state.
- Keep the initial audible autoplay attempt when the user's existing sound settings allow it.
- Handle the provider's `onAutoplayBlocked` event immediately: retry **the same clip** muted, update the existing sound pill accurately. No replacement content.
- Older API fallback retries once1.5s after ready if still not playing. This is a recovery timer, not an initial playback delay.
-10s startup watchdog reports unresolved loading rather than silently waiting25+5s. It does not gate first play.
- Clear ready-retry/watchdog on playback/cleanup; guard stale callbacks and repeated retries.
- Preserve show source IDs, clip order, next-clip/loop behavior, geometry, camera projection, distance volume, focus hiding and3D occlusion.

## Evidence

`tools/browser/foh-immediate-footage-review.cjs` loads the actual delivered LedVideo/show store in Chromium with a simulated YouTube API. It verifies application timing only, **not remote YouTube video playback or availability**.

`browser.json`:

- Audible-ready case: first play about38ms after selection; footage fully visible before2.6s.
- Autoplay-blocked case: initial audible request and muted retry at about26ms after selection; existing mute state becomes true.
- Legacy no-blocked-event case: initial play about29ms, one muted retry about1530ms after selection.
- Changing selection cancels the outstanding retry; no page errors.

The harness's provider-ready delay is deliberately20ms, so these are not promised real-world load times. Browser/network/provider loading can still take time, and autoplay with sound cannot be guaranteed by site code.

Verification commands: TypeScript, sync-space-first-standalone, sync-hx9-runtime, build-pages; tests/foh-immediate-footage.mjs and existing provenance/media/guide contracts. Live preview on4190 reads the rebuilt dist-pages output. No push/deploy.
