# ORBITA HX-9 — Recruiter triad acceptance handoff · 17 November 2026

## Authority and source custody

- Repo: `Khanh-glitch/Kh-nh-port`.
- Enumerated 52 branch heads before changes. Newest branch by commit date: `cleanup/orbita-content-truth-20261117`, `0b99b1279799e4f003fc3ed1256e09fb21ea3499`, 2026-11-17 05:43 UTC.
- Modification branch: `feat/hx9-recruiter-triad-20261117`, based directly on that head; no merge, force push or model editing.
- Exact curated person and portfolio: `assets/immersive/portfolio/cockpit_content.json`, 19 works, 6 disciplines, 6 home works.
- Research and precedent: `docs/HX9_TECH_COCKPIT.md`, `docs/HX9_RECRUITER_SCREENS.md`, `docs/ORBITA_CONTENT_CLEAR_ROUND1_20261117.md`; avoid returning to superseded serif/champagne or legacy React cockpit.

## Reader journey — the original three GLB screens

1. **Display 01 / Identity** (physical left screen, index 2): original CV portrait, LÊ QUỐC KHÁNH, precise Creative Producer · Interactive Creator role, statement of practice and six disciplines. Selecting a work updates the owner's *actual* contribution. No generic CV qualifications or invented company.
2. **Display 02 / Featured works** (physical central screen, index 0): six image-led works, with original images and a clear selection, expansion and action hierarchy. Home six work IDs and filter collections remain the curated JSON. Open project details and their original live demo/recording/source links without replacing the physical gallery with modals.
3. **Display 03 / Evidence** (physical right screen, index 3): six discipline filters, selected role, qualified status/outcome and original source CTAs. Social destinations follow provenance. A personal channel is not substituted for Que Quá Quao's verified project account.

The three displays share graphite/mineral glass, amber acquisition signals, light rail framing and Manrope. Hierarchy is identity → project → proof. Motion is the existing finite optics and one-frame projection updates, not another render engine. Lens, camera and screen UV projection remain the existing ones.

## What the patch deliberately changes

- `assets/immersive/src/exhibition.js`: factual bilingual labels, display identifiers, microcopy, proof/source language and gallery reading hierarchy.
- `assets/immersive/src/portfolioData.js`: remove undocumented LinkedIn/Facebook/personal TikTok overrides; preserve curated JSON social destinations; retain independently indexed original Instagram from the prepared intake. Discord remains unavailable.
- `assets/immersive/src/cockpit.css`: new cohesive visual language and readable information hierarchy within existing 1024×758 / 1536×730 / 1024×758 physical surfaces; central header + viewport + caption fit original panel.
- `assets/immersive/index.html`: synchronize the exact authored exhibition and data module bytes into the **actual** ship import map, update stylesheet version. Do not overwrite with legacy `source/immersive`.
- `scripts/check-hx9-recruiter-triad.mjs`: explicit source/data/embedded-HTML consistency gates.
- `.github/workflows/hx9-recruiter-triad.yml`: full checkout, source audit, existing preview build and artifact.

### Preserved and excluded from editing

All six original GLBs (`seat`, `dashboard`, `controls`, `structure`, `shell`, `glass`), material/shader/bloom choices, flight speed/warp, camera travel/focus code, render loop and GPU admission, first ship paint and genuine island readiness. No photograph or model asset is AI-replaced; no work/achievement/metric is invented.

The prior cleanup branch already corrects false identity in **island** sections and records publication-rights caveats. This patch **does not** repeat those older edits or claim to resolve remaining media-rights and interaction test failures.

## QA / delivery contract

- Verify `node scripts/check-hx9-recruiter-triad.mjs` on full checkout.
- Verify `node scripts/build-content-preview.mjs`; it synchronizes the island and ship actual embedded sources then creates `dist-pages/` using original model files.
- Verify `node scripts/check-hx9-recruiter-triad.mjs --built` and download the workflow's preview artifact.
- Exercise in real browser: ship first paint, 3D flight; press E; focus each of three screens; bilingual text; change discipline; choose a work; open real source CTA; escape; warp to island; return; check desktop and portrait, reduced-motion, scrolling and keyboard focus.
- Compare screenshots at 1920×1080, 1366×768, portrait and original 3D scenes. No screenshot/FPS acceptance can be claimed until actual browser execution is observed.
- CI presence or static code checks are **not** independent visual acceptance. The workflow's preview artifact, not this Markdown, is the reviewable build.

## Known delivery limitation

The repository access here permits GitHub source edits and branch commits, but does not provide a working local checkout or browser runtime for native visual inspection. Do not claim a passed screenshot test or public production deployment. Keep PR draft until preview and end-to-end visual gates pass. Do not merge or repoint production without explicit approval.
