# Heroes gameplay replacement — implementation and limits

## Exact source, not the cinematic trailer

Owner selected Drive file `1IAXsT9U8gJ6OyvRTG5TBOkZGBtUxFiIV`, **Heroes Assemble Gameplay.mp4**. The downloaded original is 62,529,705 bytes and matches MD5 `6211287780cbc48d17148c178e7ab90e`. Probe: HEVC, 1920×1080, 24 fps, AAC stereo, about 76.185 seconds. Raw download is ignored, not shipped.

The separate cinematic final `1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx`, its cinema registry and the Heroes interactive Product Lab route are unchanged.

## Delivered media

- `heroes-gameplay-v2.mp4`: 24,352,597 bytes; 1080p H.264 High / yuv420p, 24 fps, AAC stereo 128k. Full clip, 1,828 video frames; no trim or speed change. Container duration 76.209 seconds (AAC padding).
- `heroes-gameplay-v2-preview.mp4`: 11,554,990 bytes; 720p H.264, same full duration/frame count, AAC stereo 96k. Used for background/canvas preview, muted by those surfaces' existing policy.
- `heroes-gameplay-v2.webp`: authentic frame from the supplied clip at 6 seconds, not generated imagery.
- Both MP4s have `moov` before `mdat` for progressive startup, closed GOP every 2 seconds for seeking, and individually fit the Pages 25 MiB asset limit. New filenames avoid reusing cached old media URLs.
- Main foreground player retains audio (`silent:false`) and native controls. The lite React player also retains audio. Old statements about an automated old demo / absent source audio were removed. Canvas preview explicitly says muted.

Source hashes, stream metadata, byte counts, MP4 atom ordering and encoding settings: `docs/integration/HEROES_GAMEPLAY_REPLACEMENT.json`.

## Checks completed

- Original MD5 verified against Drive metadata.
- ffprobe validated each derivative's codec, dimensions, frame count, duration and audio.
- Entire video **and audio** streams in both derivatives decoded with ffmpeg `-v error -xerror -f null -`, exit 0.
- Lite source/texture and app regenerated; HX9 runtime rebuilt; Pages production build passed including per-file size checks.
- PASS: product-live-previews, drive-overhaul-integration (after documented gameplay source revisions), heroes-final-trailer, cockpit-audiences, overhaul-spatial-contracts, portfolio-journey, cockpit-review-local, cabin-guide-anchors.
- `recruiter-deck-contract` stops on its existing opening-order assertion (`que-qua-quao` expected, `heroes-assemble-cinematic` actual), before reaching its media assertions. This change did not alter the opening function/catalogue order; the stale unrelated assertion was not rewritten just to obtain PASS.

## Browser test incomplete — do not claim guaranteed smoothness

`tools/browser/heroes-gameplay-decode-review.cjs` serves the **actual derivative**, not fixture media, with a cold cache and intended 4 Mbps / 80 ms network shaping. The first execution reached its post-playback assertions but failed because the counter treated a network `stalled` notification as a playback rebuffer. Such a notification is not by itself evidence that playback stopped. The counter was corrected to track `waiting` after first playback, while retaining both event types in the event log.

The corrected run and the separate actual-cockpit routing/startup/seek check (`tools/browser/heroes-gameplay-routing-review.cjs`) did **not** produce confirmed results: the process service became unresponsive and subsequent output/stop/bash requests timed out. No completed `decode.json` or `routing.json` evidence is claimed. This also prevents a final post-browser status/diff check in this turn. Rerun these checks serially when command execution recovers, avoiding concurrent software-rendered Chromium sessions.

Encoding, complete native decode and production integration are verified; real-browser startup/drop/rebuffer measurements and actual-cockpit playback acceptance remain **unconfirmed**. A 2.56 Mbps average main file and a lighter 1.21 Mbps preview improve delivery requirements but do not guarantee zero lag on all networks/devices. No remote deployment or user-network certification was performed. No push/deploy was performed.
