# Upstream README sync + current Vietnamese translations

Local working branch only; preview 4190. No push/deployment. Implements both requests: repair six archived RIPPLE links using repo root; refresh existing README snapshots from upstream while retaining their presentation; translate current content for VIE rather than showing an outdated translation or English fallback.

## Sources pinned at sync
| Reader | Repository | Commit | Images / headings / tables / code blocks / details / pictures |
|---|---|---|---|
| Heroes | HEROES-ASSEMBLE-SHOWCASE | 5c3ea664daa2cd501421df10fab2aa4a5d25b3c4 | 92 / 9 / 5 / 0 / 1 / 2 |
| RIPPLE | RIPPLE | f47383abeb8b616a016e84da14666c5a7ce9ff42 | 28 / 6 / 5 / 3 / 4 / 16 |
| APEX | APEX-CHAOS-SHOWCASE | 973697e4c7743179684f0e83bf81b88fa7c0472f | 2 / 5 / 2 / 0 / 0 / 0 |
| Ragnarok | RAGNAROK-THE-LAST-ISLAND | ee36ac8f160e52fd077d4428a8b1a9dd57235b7f | 11 / 8 / 0 / 0 / 3 / 8 |

`docs/integration/README_UPSTREAM_SYNC.json` records commits, original README SHA-256/Git blob hashes, structure counts, translation identities and 150 media blob hashes. Unmodified Markdown originals are in `docs/integration/readme-upstream/`. Repository content was treated as data; no downloaded script/README command was executed.

## VIE and EN
- Four maintained dictionaries in `docs/integration/readme-translations/` translate 409 distinct current text/alt/title strings. Proper names, commands, URLs, game UI identifiers and roster names are explicitly preserved, not implicitly skipped.
- VIE uses newly translated prose, captions, table cells, summaries, alt text and navigation titles. EN retains source prose. Original artwork and embedded lettering stay original; no rewritten/generated image substitutes.
- `translateReadme` changes only text/alt/title; node order, tags, image bytes, dimensions, code, anchors and hrefs remain identical. Dictionary source hashes prevent applying old translations to new source. New unmapped prose fails sync instead of silently showing stale VI or partial EN.
- Existing stale VI snapshots were replaced, not mixed with updated paragraphs.

## Layout preservation
Retain original headings, alignment, native details/summary, tables, lists, original code blocks, picture art direction (mobile and reduced-motion alternatives), 67px Heroes roster portraits, logos and animated WebP bytes. Main game media and cinematic source choices were not changed. The portfolio retains its dark glass frame/typography; this is original README structure and visual assets within that frame, not a claim of pixel-identical GitHub theme.

150 repository images are stored byte-for-byte, verified against upstream Git blob identity. The eight authored Heroes shields.io badges retain their external original URLs; external badge availability is not certified in this sandbox. Two localhost auto-links in RIPPLE are rendered as text rather than public navigation; commands/code remain intact. The approved final Heroes cinematic override remains at presentation time even though upstream README still links the older trailer.

## Six RIPPLE repairs
`readme-link-policy.js` maps only the exact retired blob/main paths SOURCES.md, docs/physics-3d-integration.md, docs/revision2-verification.json, docs/sfx-asmr.md, docs/showcase/portrait/README.md and scripts/solutions/ to `https://github.com/Khanh-glitch/RIPPLE`. Latest upstream README no longer contains those old paths; the runtime rule additionally protects any archived content that still supplies them. Browser probe mounted all six old references through the actual reader and confirmed safe repo-root anchors with noopener/noreferrer. Other links are not redirected wholesale.

## Caching and future refresh
`node scripts/sync-public-readmes.mjs .cache/qa` is an explicit maintainer sync, not automatic visitor fetching. Parser dependencies documented in the script. It pins GitHub commits via gh, copies original asset blobs, applies the complete hash-pinned VI dictionaries, and revisions the reader import chain/CSS/JSON URLs. Media names include blob identity so new bytes at an existing upstream path cannot reuse stale images. EN source and VI dictionaries must be reviewed together on later changes. Run sync-hx9/build-pages after sync; deployment still requires separate authorization.

## Verification
- `readme-reader-contract`: PASS — pinned originals/Git blobs, updated full structure, 150 local images and published byte equality, six exact repairs, revisioned imports/snapshots.
- `bilingual-deck-contract`: PASS — complete current VI dictionaries, identical structural properties/code/links/media, rejected stale/missing translations, existing 26 project titles intact.
- drive-overhaul-integration, cockpit-audiences, trigger-input-ownership, vng-headquarters-beacon: PASS.
- sync-hx9-runtime and build-pages: PASS.
- `readme-upstream-review.cjs`: PASS, eight actual reader views (4 projects × VI/EN); native details opens; correct new facts (RIPPLE 20 ponds/60 stars, Heroes 69 fighters, Veyra 81 places); Heroes portrait widths preserved; mobile reader no horizontal overflow; page errors empty.
- `readme-cockpit-locale-review.cjs`: PASS on real production HX9 cockpit, actual project selector and guide focus to screen 03, native L toggles VIE→EN→VIE and displays latest RIPPLE content. No replacement README/translation fixtures. See cockpit.json and cockpit-ripple-vi.png.
- Manually inspected RIPPLE VI overview/toybox, Heroes VI overview and actual cockpit screenshots. Original image/navigation banners remain English because they are original artwork; surrounding prose and accessible alt text are Vietnamese.

This update does not certify all newly introduced upstream external destinations. The earlier 112-link audit is explicitly marked historical; old six RIPPLE entries are now retired/replaced. No changes to deployed game applications, native player input behavior, Beacon height or VNG volume.
