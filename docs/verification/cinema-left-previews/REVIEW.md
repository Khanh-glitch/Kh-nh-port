# Cinema — remaining left exterior previews

## Owner request and placement

Use the two remaining left-side lightboxes in front of the cinema: the supplied RIPPLE clip in one, a brief, visually integrated introduction to the cinema in the other. Publish and merge after verification without another approval prompt.

- Original outer-left `cinema-left-preview-0`: existing Big Bass/Splashbass teaser, unchanged.
- Middle-left `cinema-left-preview-1`: **RIPPLE / No Splashing**, supplied master `1NA6unlqc6eIY0ZEFeFdlE8wpeRWdpjyG`.
- Door-side `cinema-left-preview-2`: native ink-and-warm-brass **CINEMA** programme card, in VI or EN according to the existing cinema language preference.
- Right-side Que Quá Quao screenshot/video triplet, original frames, glass, spacing, seating, controls and eight-film interior programme are retained.

## Research behind the short copy

The source of truth is `PROJECT_FILMS` in `source/src/scene/Cinema.tsx` and the two selected trailers in `cinema/editing-program.ts`, not assumed categories based on the new exterior clip.

| Programme | What the exterior introduction describes |
| --- | --- |
| Heroes Assemble; SCAMMAZE | Cinematic game trailers |
| The Foot Betrays You; Unheard — Music Discovery; Coravamaris | Short stories, music discovery and project films |
| China Town; Thanh Âm Của Hòa Bình; Crowd Effect Experiment | Travel, storytelling and social experiments |

The board deliberately uses three concise groups, not an eight-title wall of text. Its footer derives the film count from the live registry and invites visitors to enter and take a seat. RIPPLE is an **exterior preview**; this change does not falsely add it to the eight-film programme.

The card uses physical SDF text on the original lightbox, not a floating HTML overlay. Thirteen measured text blocks fit their assigned rectangles in both languages. Static brass rules and a slim vertical accent match the cinema's existing framed, warm-metal design. No new per-frame texture painter, flashing effect or input interception is introduced.

## Exact supplied media and web delivery

Drive metadata and the authenticated download agree on the source name `RIPPLE_NO_SPLASHING_V3_Voice_and_Motion.mp4`, 45,526,253 bytes, MD5 `9d7147dea73f98cfac9d052dd7e00993`. Frames at 3, 9 and 15 seconds were inspected: actual RIPPLE water/merge gameplay with voice-and-motion presentation.

The source exceeds Cloudflare Pages' 25 MiB per-asset limit. The published H.264 web derivative is **18,861,808 bytes**, retains the full **539 frames**, **1080×1920**, **30 fps**, approximately **17.97 seconds**, without a crop or resize. Encoding is CRF 20 with an 8 Mb/s VBV cap and fast-start MP4. This is a lossy video derivative, **not** a lossless-quality claim. AAC packets are copied unchanged; source/output audio packet hashes match. See `media.json` for hashes and exact encoding notes. The 45 MB master stays in the ignored local Drive-download directory, outside the publication tree.

The existing exterior policy is retained: muted looping playback only nearby, in front of the screen, in the camera frustum and outside HEX; pause when away/hidden; real poster fallback under reduced motion or media failure. No Drive iframe, no sign-in dependency, no Drive permission changes. Source audio remains in the file, but the ambient exterior preview is intentionally muted like its neighbours.

## Verification

Passed locally:

- `npx --prefix source tsc --noEmit -p source/tsconfig.json`.
- Reviewed standalone sync and `node scripts/build-pages.mjs`, including Pages asset limits.
- `node tests/cinema-left-previews.mjs`: correct slots, unchanged eight-film registry, retained media lifecycle and geometry coordinates, VI/EN card, source provenance, published hashes.
- Existing supplied-screen, portfolio-media, Drive-import provenance, integration, island-background-entry, final-loading, security and interaction-visibility contracts.
- Space-first entry and physical-display audit: 15 tests.
- `git diff --check`.
- `tools/browser/cinema-left-previews-review.cjs` against actual **published** Cinema/Architecture modules and real local media in Chromium software GPU: decoded 1080×1920 video, advancing playback (sample 15.79 s), muted loop, no far-range media fetch, pause on leaving range, reduced-motion poster, all 13 text blocks within bounds in VI and EN, JavaScript errors `[]`.

Browser evidence: `browser.json`, `left-triplet-vi.png`, `programme-vi.png`, `programme-en.png`, `reduced-motion-poster.png`. This is component-scoped visual/media evidence, not a full-island FPS or every-device autoplay guarantee. The PR's normal cold desktop/portrait and injected-error recovery CI also runs before merge.

During local verification, the first harness incorrectly expected 10 text blocks instead of 13 (it omitted the three index labels); the assertion was corrected, not the UI. A subsequent EN navigation waited on the full network `load` event; the harness now waits for DOM readiness followed by actual scene/text readiness. The final browser run passed. The shallow checkout initially lacked the historic loading-contract baseline; fetching that exact commit allowed the unchanged test to pass.
