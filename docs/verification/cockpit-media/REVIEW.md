# Autonomous project imagery follow-up

## Shipped

Six genuine image assets now populate six previously imageless catalogue entries:

- GET DOWNTOWN 2023: two unchanged stage photos from the official Youth UEH concert article. Visible UEH credit, working two-photo switcher and original-photo viewer.
- Bản Giao Hưởng Xanh: unchanged Hoàng Triều / NLĐ photograph of the **opening ceremony of the same Workers Month event**. It is explicitly labelled ceremony-context imagery, not miscaptioned as the specific arts performance or evidence of the owner on stage. Visible photographer/publication credit; descriptive original-photo alt text.
- Crowd Effect Experiment: lossless PNG frame at 60 s from the existing local film mapped to its exact Drive ID.
- Mùa Hạ Thứ 18: lossless PNG frame at 15 s from its existing local music video.
- War Remnants Documentary and Thanh Âm Của Hòa Bình: shared lossless PNG frame at 40 s from the storytelling film. Both existing catalogue entries reference the same Drive ID; no invented second film identity or unrelated stock cover was introduced.

`sources.json` records exact provenance, dimensions, checksums, frame times, credits and limitations. Existing videos were not re-encoded or replaced. Extracted PNGs retain all decoded pixels of the shipped 854×480 previews; these are **not** claimed to be full-resolution Drive originals. Event image bytes are copied unchanged, without upscaling or further compression. Public source availability is not itself a reuse licence.

Nested module/CSS imports are versioned for this change to avoid existing 24-hour browser module caches retaining the old missing-photo configuration.

## Verification

- Actual rebuilt standalone cockpit Screen 02 inventory: **26 projects, 19 with image elements**, zero decode failures, zero failed image responses, zero page errors. `image-inventory.json` is a loopback decode diagnostic, **not a production/mobile network benchmark**.
- `tools/browser/sourced-media-review.cjs`: `SOURCED_MEDIA_REVIEW_PASS`, all six affected entries, original photo URLs, photo-reader open/Escape, visible source credits and context caption verified. Both UEH photo choices are reachable and do not overlap the View photo control. Screenshots were visually reviewed; this overlap was caught and corrected before final verification.
- `sourced-browser.json` contains final decoded images and dimensions. `*-screen.png` and event `*-original.png` show the actual existing cockpit screen and photo reader, not mockups.

## Deliberately not filled with unrelated art

Seven entries still have no image element: research, EventFlow, tutoring, VEINORA, two voiceovers and BigBass Splash Ads. Research/workflow/tutoring retain their authored procedural or textual surfaces; voiceovers retain their supplied recordings.

VEINORA's exact Drive metadata was retrieved: 158,209,059 bytes, 2560×1440. The connector download cap is 104,857,600 bytes and direct thumbnail-host requests are blocked in this sandbox. Crowd and storytelling Drive masters also exceed this cap, so existing local preview videos were used instead. No over-cap download was attempted. BigBass imagery remains unassigned because the identity of the already-present `splashbass-exterior.jpg` has not been established as that advertisement.

No additional imagery was requested from the user. No push/deployment was performed.
