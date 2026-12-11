# Ragnarok: The Last Island — complete gameplay replacement

## Exact owner selection

Drive ID `1iwY_iUwT5SGKoVNqMZBPuerccH6Xocwv`, filename **RAGNAROK:The Last Island Gamplay.mp4**, 49,942,303 bytes. Downloaded original matches Drive MD5 `94a7cd33fd507f33fafecd9f4dcc8ad4`. Source: HEVC 1920×1080 / 24fps, 1,522 frames, AAC stereo, video 63.416667s, audio about 63.437s. Raw source remains ignored in google_drive/.

## All existing gameplay locations

| Location | Replacement |
| --- | --- |
| Cockpit/project foreground player, desktop and touch share the catalogue | `ragnarok-gameplay-v2.mp4`, 1080p H.264/AAC, full clip and original audio retained |
| Selected-project ambient motion preview | `ragnarok-gameplay-v2-preview.mp4`, 720p H.264, full clip; no unnecessary audio track in muted background |
| Selected-project gameplay poster | `ragnarok-gameplay-v2.webp`, actual source frame at 8s |
| Generated island project data / embedded module map | Same updated gameplay poster, regenerated from canonical catalogue |
| Production build | Derivatives copied byte-identically; old `deck-soul.mp4` and `deck-soul.webp` removed, no longer shipped |
| Historical local-master review tooling and contracts | Exact replacement anchors updated to match current production source; separate local fixtures remain review-only |

Repository-wide reference search found no separate Ragnarok video player in portfolio-lite. Its patchbay label is not a video URL. The Ragnarok Product Lab live URL, its authentic Git cover, native interactive 3D exhibit, intentionally designed theatre jacket, README diagrams, and other projects were **not** replaced with a recording. Historical documentation mentioning old filenames was retained as historical evidence, not active routing.

## Web delivery

- Main: **18,529,315 bytes** (18.53MB decimal), average 2.34Mbps; H.264 High/yuv420p + AAC stereo128k, 1080p24.
- Background: **7,863,264 bytes** (7.86MB), average 0.99Mbps; H.264/yuv420p, 720p24, silent.
- No trimming, speed changes, duplicate frames or generated footage. Both have 1,522 source frames.
- Faststart moov before mdat; GOP48 (2s) for seekability. Versioned names avoid stale cached previous gameplay. Each file below Pages25MiB limit.
- Main MP4 probe duration63.461s includes AAC padding; Chromium reports actual63.437007s. Background63.417s.

Exact source/derivative hashes, streams, sizes, atom offsets and routing inventory: `docs/integration/RAGNAROK_GAMEPLAY_REPLACEMENT.json`.

## Verification completed

1. Original MD5 verified; both derivatives probed and decoded in full with ffmpeg `-v error -xerror -f null -`, exit0.
2. Actual media in a native browser player, cold cache, shaped4Mbps/80ms: entire clip reached ended. Final recorded run: startup **565ms**, **4 dropped of1,522 frames (0.26%)**, one early waiting→playing interval about **4ms**, no page errors. First run also ended, with3 dropped frames and one58ms waiting interval; its initial strict zero-wait assertion correctly failed. The final harness reports waits rather than declaring zero lag. See `decode.json`.
3. HTTP206 byte-range response observed; seek to40s decoded an authentic frame (`original-gameplay-decoded.png`). Network shaping applied during full playback; removed for the subsequent seek/screenshot only.
4. Actual built3D cockpit, no network interception: selected Ragnarok, native keyboard activation of the visible **Watch gameplay** button, correct1080p unmuted source playing, seek past41s, then selection change cleaned up player. Requested new poster, background preview and main clip; no old URLs; pageErrors[]. See `routing.json`. A preliminary harness attempt incorrectly targeted the hidden context/back button and timed out; switching the test to the existing visible gameplay button passed without any production interaction changes.
5. PASS: TypeScript, Pages build, ragnarok-gameplay-replacement, product-live-previews, drive-overhaul-integration, heroes-final-trailer, cockpit-audiences, overhaul-spatial-contracts, portfolio-journey, cockpit-review-local, cabin-guide-anchors; git diff --check.
6. The previously documented unrelated recruiter-deck-contract opening-order mismatch was not changed to manufacture a green suite. A dedicated replacement test validates both canonical and built Ragnarok media paths/hashes, audio policy, complete frames, removal of superseded files and preservation of the live game/cinematic.

## Limits

These are local sandbox browser measurements, not a CDN deployment, end-user network test or whole-island3D FPS guarantee. A full native decode and a successful playback test cannot promise no lag on every device/network. No push or deployment was performed.

Reproduce serially (avoid concurrent software-rendered Chromium sessions):

```
node scripts/build-pages.mjs
# Run scripts/serve-pages-preview.mjs on4189 via a process tool.
NODE_PATH=$PWD/.cache/qa/node_modules LD_LIBRARY_PATH=$PWD/.cache/browser-libs/lib node tools/browser/ragnarok-gameplay-decode-review.cjs
NODE_PATH=$PWD/.cache/qa/node_modules LD_LIBRARY_PATH=$PWD/.cache/browser-libs/lib node tools/browser/ragnarok-gameplay-routing-review.cjs
node tests/ragnarok-gameplay-replacement.mjs
```
