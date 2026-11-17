# ORBITA cockpit exhibition · 2026-11-16

Current visual design and individual-screen camera behavior:
[HX9_TECH_COCKPIT.md](HX9_TECH_COCKPIT.md). The content provenance below remains
valid; subsequent design revisions supersede its visual description.

The subsequent art-direction and E camera revision is documented in
[HX9_EXHIBITION_ART_DIRECTION.md](HX9_EXHIBITION_ART_DIRECTION.md). It supersedes
the typography, home visual hierarchy and font/camera details below; the source
content, interaction contract and resource handoff remain the same.

## Source of truth

`assets/immersive/portfolio/cockpit_content.json` is copied without editorial
changes from `portfolio-ready/cockpit_content.json` at commit
`d6287abd0adcc861d67bba7a28605c1f2358dcec`, branch
`prep/cockpit-content-assets-20261116`. All 19 works, six disciplines, VI/EN
copy, roles, contributions, results, qualifications and original links come
from that file. Its staging metadata describes the source pack; the user's
2026-11-16 instruction explicitly authorizes implementation in this cockpit.
No preparation branch is merged.

`portfolioData.js` adds media locations, visual colors and translated status
labels only. Instagram is the exact owner-supplied, indexed profile in
`portfolio/data-intake-2026-11-05:portfolio-data/music-performance/social-source-index.json`.
LinkedIn, Facebook and Discord remain visibly inactive with a “link not
verified” tooltip/accessible label. TikTok and GitHub use the mandatory JSON.
No social URL is inferred from a name. The old brand, three-project carousel,
modal dossier and its fabricated/obsolete screen content are not used.

## Authenticated media

The six files supplied in `COCKPIT_ANH_GOC_CHO_COHESION (1).zip` are copied
byte-for-byte to `assets/immersive/portfolio/`:

| File | Use |
| --- | --- |
| portrait_from_cv.webp | Original portrait, no identity edits |
| que_qua_quao.png | Owner's original channel artwork |
| china_town.png | Original TRAVEL.png artwork, no AI variant |
| mathpath.png | Owner's Living Board screenshot |
| apex_chaos_historical.webp | Original game artwork, explicitly marked historical |
| live_performance_NHP_0440.webp | Original live performance photograph |

Một Chút Yêu Thương 3 uses the repository's `assets/stage/mcyt-crew-stage.jpg`.
Nếu Ngày Mai uses the Spotify artwork URL recorded in the prepared
`cockpit_assets.json`: `https://i.scdn.co/image/ab67616d0000e1a37ea7def3464ea881c44137be`.
Credit: vess / Hồ Đá Chà Gươm / Spotify. Its official recording and lyric video
links remain the original links in the content JSON.

Additional official event-photo candidates were inspected in the intake's
`media-candidates/get-downtown-2023.json` and
`media-candidates/ban-giao-huong-xanh-2026.json`; those records explicitly mark
the press/organizer copies as not cleared for republication. Their official
articles remain source CTAs. Works without an available original image use a
clearly labelled typographic edition, not a fabricated screenshot, photo,
performance statistic or generated artwork. No audio/video automatically starts.

## One exhibition, three original screens

`exhibition.js` owns one selection, pin, filter and language state:

- Original left auxiliary screen (index 2): portrait, exact professional title,
  multidisciplinary identity, and selected work's personal contribution.
- Original central PFD (index 0): six selected works in 640 / 380 / 250 pixel
  square mosaic tiles. Hover expands the same tile into image + story, while
  the other tiles reflow. Click pins; Escape restores. The selected image is
  contained rather than cropped so original artwork can be examined. Details,
  contributions and original CTAs remain inline. The seven-work film filter
  scrolls inside the same gallery; no page, carousel or modal is opened.
- Original right auxiliary screen (index 3): six discipline filters, selected
  status/outcome/source links and six social icons, never a second work list.

Both languages use the source's translations. Keyboard focus selects, native
buttons pin, Escape resets; touch selects by click. Large companion buttons
provide next/reset/language actions without creating a second portfolio.
All long text remains scrollable rather than silently truncated. Owner-reported
results retain their qualifications. The exhibition has no auto-advance timer.

The DOM surfaces use homographies calculated from each GLB's original UV
corners after its world matrix and the live camera projection. This includes
the actual off-axis view offset, camera look and warp FOV. The plane dimensions,
positions, screen proportions and all six GLBs are unchanged. Screens appear
as native HTML only after docking; during assembly their real WebGL surfaces
retain occlusion and fabrication. At warp flash/parking the DOM hides, and
retirement releases it with the existing deferred resource handoff.

Limitation: the docked HTML is composited above WebGL and does not itself
receive the screen glass shader. The original glass geometry, lights and
materials still render. The existing fixed cockpit layout also bounds how much
text can be readable at once; detail areas scroll within their physical screen.

## Preserve the render budget

- No gallery CanvasTexture redraws or uploads during hover; static boot maps
  are small and are prepared before the original shader/buffer admission.
- Each selection performs one local layout update. Reflow uses WAAPI FLIP
  transforms; interrupted movement resumes from its computed current rectangle.
  Reduced-motion removes reflow animation. No per-frame DOM bounds/layout reads.
- Three projection transforms share the existing render loop. No second RAF or
  CSS renderer, layout animation loop, remote font service, UI library or video
  iframe. The revised local font subsets are warmed independently of readiness.
- At most two initial asynchronous image decodes at a time with a paint gap;
  media preparation never gates ship readiness. Nonfeatured media loads on demand.
- Hover requires real pointer movement and a 65 ms intent interval. Tiles moving
  under a stationary cursor cannot cause a hover/reflow feedback loop.
- Screen pointer interactions don't also steer the ship; the original flight
  controls outside the physical displays are unchanged.
- Only the canopy journey canvas updates, dirty-only and at most every 200 ms,
  without mipmap regeneration. Actual island readiness and the 12 km → 0
  progress mapping are unchanged. It is a journey visualization, not a measured
  geographic distance or ETA; 100% requires a real island-ready frame.

Implementation references: [web.dev — performant animations](https://web.dev/articles/animations-guide)
for transform/opacity-only motion; [Three.js CSS3DRenderer documentation](https://threejs.org/docs/pages/CSS3DRenderer.html)
for the limits of an independent CSS renderer. Exact screen projection here uses
the existing camera and CSS viewport coordinates instead of introducing one.

## Publishing and verification

Run `node scripts/sync-hx9-runtime.mjs` to embed the authored modules and JSON
into the real `assets/immersive/index.html`. It removes `ship/Brief` and adds
`ship/exhibition` and `ship/content`. Do not replace HX-9 with legacy
`source/immersive`. `node scripts/build-pages.mjs` packages the root island,
current standalone ship, authored stylesheet and original image assets.

Per the user's instruction, no browser, screenshot or performance test is run.
Verification is limited to module syntax, static source/data/asset review,
TypeScript compilation and the actual Pages packaging step. No measured FPS,
visual acceptance or new live deployment is claimed from these checks.
