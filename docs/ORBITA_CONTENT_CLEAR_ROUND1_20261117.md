# ORBITA — Content cleanup round 1 (17 November 2026)

Base: `arena/8d41fca9-kh-nh-port` @ `7fdd9859f6d39ebfede05b6b420aa3302dcb65f7`.
Working branch: `cleanup/orbita-content-truth-20261117`. Never silently switch to the older `main`.

## Already changed
- All island dossiers and the island HUD now use LÊ QUỐC KHÁNH and real project/evidence descriptions, drawing from the existing truthful portfolio dossier branch with editorial correction.
- Product Lab's five physical screens now feature EventFlow Pro, MathPath, ORBITA, Alphabet Engine, APEX CHAOS. The 3D geometry/interaction is preserved.
- Cinema placeholder titles, project-name hashes, VNG slide wording, FOH's SHOWTIME LOCK, and fake contact feedback are corrected.
- Discord is inactive instead of misleadingly linking to Drive; verified personal social links no longer conflate the Que Quá Quao project TikTok with the owner's personal account.
- HX-9 without images uses typographic artwork, not a visible production note; missing links aren't reported as a public-site defect.

## Review build (no deployment or merge)
From a **full checkout of this branch**, run:

```bash
node scripts/build-content-preview.mjs
```

The helper installs the locked source compiler if necessary, refreshes the root island module map and the HX-9 import map, rejects embedded fictional copy, requires the six original GLB files and outputs `dist-pages/`. Use this as a Pages preview build command if needed; the existing production `node scripts/build-pages.mjs` contract was not changed.

## Not yet done
- This branch contains edited source, not committed regenerated root `index.html`; **normal production build alone remains stale** until the sync helper is run.
- No live cloud deployment or visual acceptance is claimed.
- Media licensing (`MEDIA_POLICY='review'`), deeper film-title/rights reconciliation, official contest evidence and visual quality are separate finalization tasks.
- Stage choreography, native 3D geometry, music playback and the flight/warp experience have not been redesigned.
