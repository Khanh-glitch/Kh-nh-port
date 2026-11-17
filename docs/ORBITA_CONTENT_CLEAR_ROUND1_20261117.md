# ORBITA — Cumulative content cleanup (17 November 2026)

**Baseline:** `arena/8d41fca9-kh-nh-port` @ `7fdd9859f6d39ebfede05b6b420aa3302dcb65f7`  
**Working branch:** `cleanup/orbita-content-truth-20261117`  
**Authority:** `assets/immersive/portfolio/cockpit_content.json` for 19 selected works; `source/src/stage/shows.ts` for three live event case studies; `source/src/reality/tracks.ts` for published songs. Personal competition data remains CV-reported unless independent organizer evidence appears.

## Completed — island and cockpit source
- Replaced fictional ORBITA Studio owner, unsourced metrics and 11 gallery dossiers with the real LÊ QUỐC KHÁNH portfolio; the public role is Creative Producer · Interactive Creator.
- Replaced five fabricated Product Lab app screens with EventFlow Pro, MathPath, ORBITA, Alphabet Engine and APEX CHAOS without changing their 3D hardware.
- Cleaned Cinema project names and credits against the curated records: China Town (group lead, voice-over, on-camera), War Remnants Documentary / Thanh Âm Của Hòa Bình (group lead and editing), Crowd Effect Experiment (idea, script, experimental design, voice-over and on-camera). CoravaMaris remains clearly a team project.
- **Correction:** Restored the original VNG Studio visual-art textures and brand details on the desk, monitor OS, projector chassis, hardware labels, mug, vinyl and book covers. These props are part of the authored 3D exhibition, not claims of employer experience. Only the projector's four portfolio slide messages were edited to describe the Prompt To Play contest entry without pretending employment or showing 'pending' filler. The existing original photo on slide 0 and the authentic studio visuals remain. Its central hotspot cycles slides rather than opening an unrelated generic Drive folder.
- Replaced apologetic/internal language in the island dossiers with concise reader-facing work narratives, while preserving material qualifiers such as Ragnarok being in development and the contest Top 26 being reported in the owner's CV.
- Added the documented playable HTML5 APEX CHAOS link; retained its GitHub source separately.
- Simplified Atlas/Station repetitive navigation copy.
- Disabled pointer links for unconfirmed socials (notably Discord), retained physical icon geometry; separated owner social accounts from the Que Quá Quao channel.
- Removed visible “NO PHOTO”/“no public link” production notices from the HX-9 artwork area, without inventing images or links.
- FOH's public “SHOWTIME LOCK” status has been replaced; stage footage and visuals remain untouched.

- Preserve physical fictional technical labels as visual world-building; do not rebrand them as evidence or project outcomes.
- Prompt To Play / Colossus game presentation still requires the owner's actual playable footage/source; these textual slides are a factual overview, not a finished gameplay showcase.

## Preview / delivery behavior
All changed island TypeScript modules required for embedded production have been added to `scripts/sync-portfolio-standalone.mjs`, including `vng/types`, `vng/textures`, `vng/models/stuffCollection`, `content`, `scene/Products`, `scene/Station`, `scene/Cinema`, `scene/SocialDrops`, `scene/FohStation`, `scene/VngGallery` and `layout`.

From a full checkout of this branch:
```bash
node scripts/build-content-preview.mjs
```
The helper installs source TypeScript dependencies if necessary, synchronizes both the root island and the embedded HX-9, validates model presence and emits `dist-pages/`.

**Important:** commits update authored source, not regenerated `index.html`. Cloudflare's preexisting `node scripts/build-pages.mjs` alone still copies the old root HTML until the new sync step is run. No live deployment, full browser rendering or visual acceptance has been claimed.

## Open / explicit non-scope
- Verify the preview build inside a complete clone with original GLBs and video assets.
- Confirm rights before public publication of third-party event photographs (`MEDIA_POLICY='review'` remains unchanged).
- Contest Top 26 remains a CV-reported result, not organizer-certified; don't silently promote it.
- Further visual curation, layout fitting and asset quality will be assessed separately.
- Preserve full stage show choreography, island geometry, HX-9 camera/flight/warp and audio playback.

## Spatial naming correction — Performance Gallery

The orb is the **Performance Gallery** (live vocal / stage-photo exhibition), not a Creative Engine or prototype lab. The world/Atlas heading, object label, interaction name and island dossier now agree. Existing purple orb lighting and interactive spectacle remain intact as architecture; they are not evidence of an actual concert. The verified NHP_0440 performance photo is already in the repo; a full 8–12-image curated photo wall and 28-image archive have **not** yet been integrated on the physical orb and must not be claimed as complete. Music releases and composition remain at the Piano/HEX exhibit. Reference: the user's performance-photo-led curation decision from 8 Nov 2026.


## Performance Orb — physical photography completed in preview (17 Nov 2026)

- Added an eight-frame **spatial photo crescent** facing the walkable inward side of the island. Seven original JPEGs were copied from the owner's verified 28-photo Drive source folder to `source/public/portfolio/performance/`; the eighth is the existing optimized `assets/immersive/portfolio/live_performance_NHP_0440.webp`.
- Each frame uses its original aspect ratio (no forced image crop), a dark physical frame, and an interactive hit target; visitor click/E opens the **locally hosted image in a separate tab**, so viewing does not depend on per-file Drive sharing. The individual Drive URLs remain source provenance; the dossier links the full 28-image Drive folder. No invented show dates, awards or photographer credits are overlaid.
- Photos load **only when a visitor approaches** the Orb, staggered to avoid an unnecessary HX-9 startup download/decoding spike. Original Orb shaders, energy pulse, lightning, beams and launch choreography were not modified.
- Updated the Performance Gallery dossier and its full **28-photo source archive** link. The album is not individually credited by event.
- **Publication caveat:** the owner supplied the photographs but third-party photographer/participant publication rights still need review before promoting this gallery to production. The GitHub repository is public, so even this non-production branch is publicly readable. Confirm image-publication rights before treating this as an approved release.
- `node scripts/build-content-preview.mjs` now checks all seven new source image paths and that the embedded standalone includes the gallery module. The root `index.html` is not regenerated in the commit and a deployed or visually accepted result is **not** claimed.
