# Cinema: Play could not receive the click

## Root cause and scoped fix
The pictured screen is an embedded provider player. Its Play button lives in a cross-origin iframe. Pointer lock was still targeting the world canvas, so a native click went to the canvas; the projector's resume event was only handled by the native-video branch, not the provider branch. Setting the iframe's CSS pointer-events to auto does not override browser pointer lock.

`CinemaVideo` now temporarily releases canvas pointer lock and sets free-cursor input **only while its provider iframe is active**. The original provider receives genuine browser pointer events. An explicit Back click restores the prior input preference and requests canvas lock when the visitor entered from locked mode. Effect cleanup restores state/removes the resume listener but never makes an unsolicited pointer-lock request.

The existing screen, native-film path, native PLAY cover, seats, film choices, Back/original-link buttons and all guide behavior are retained. No layout or film-order changes; no synthetic click is presented as trusted cross-origin input. This is a native provider-control fix, not crosshair-through-Drive support or an autoplay bypass.

## Real-browser regression
`tools/browser/cinema-provider-input-review.cjs` loads the delivered original Cinema, Player and room architecture with software WebGL at reduced render resolution. It enters a real seat, begins with canvas pointer lock, selects film 1 through the real number-key handler, clicks the embedded provider button, and clicks the original Back button.

For network-independent and cross-origin-safe testing, **the provider document is an explicitly labelled fixture** intercepted at its actual remote origin. Browser web security is enabled. `browser.json` records:
- Before film: pointer locked, freeMouse false, seat programme visible.
- Active provider: pointer unlocked, freeMouse true, unpaused, same film selected.
- The provider receives a real Play click with `isTrusted: true`.
- Back removes the provider, returns to the seated programme, freeMouse false, canvas locked, unpaused.
- Page errors: `[]`.

`provider-play-clicked.png` is a fixture screenshot, not real Drive video playback evidence. This test certifies click delivery and input return only. Actual Drive permissions, player availability and video decoding on the visitor network are not certified here.
