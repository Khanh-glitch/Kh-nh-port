# ORBITA HX-9 — recruiter triad & first-impression acceptance · 17 November 2026

## 1. Repository authority and cross-branch source reconciliation

The repository branch list was enumerated before work began and the branch-head commit dates compared. The baseline is the newest pre-work branch head, not the default branch:

- Repository: `Khanh-glitch/Kh-nh-port`.
- Baseline branch: `cleanup/orbita-content-truth-20261117`.
- Baseline commit: `0b99b1279799e4f003fc3ed1256e09fb21ea3499`.
- The default-branch head `09774ccffc5a06d0023f0302abc02d9bece91f7f` is older; it is not the source authority for this change.
- Work branch: `feat/hx9-recruiter-triad-20261117`, created from the repository-wide baseline. No production branch is force-pushed or merged.

The owner record is reconciled across the branches that contain distinct source material, not copied from one branch:

| Source branch | What it contributes |
|---|---|
| `feat/portfolio-source-truth-20261112` | CV-grounded identity, study period, roles, project claims and provenance rules |
| `portfolio/data-intake-2026-11-05` | Original owner-submitted social-handle intake and source index |
| `prep/cockpit-content-assets-20261116` | Curated cockpit JSON, selected works, source assets and display-ready content |
| `cleanup/orbita-content-truth-20261117` | Latest content cleanup, current visual direction, HX-9 screen mapping and integration/acceptance notes |

The prepared cockpit content blob is the same curated record carried into the cleanup branch. The final data is 19 works, six disciplines and six selected home works. No fictional client, job, award, studio ownership or unsupported metric is added.

**Identity and contact provenance**
- The portfolio owner is LÊ QUỐC KHÁNH; the role is Creative Producer · Interactive Creator.
- UEH study is shown as 2023–2026, expected per the supplied CV. It is not represented as an awarded degree.
- Owner-supplied personal LinkedIn, Facebook, Instagram, TikTok and GitHub destinations remain available. The Que Quá Quao project TikTok stays separate in the curated project record. Discord has no owner-sourced destination and is omitted from the visible channel row.
- Owner-reported outcomes retain their qualifiers and original evidence links.

**Performance gallery distinction**
- The live-performance exhibit is titled **Performance Gallery**, with eight featured photographs and a 28-image owner-provided archive.
- The original 3D orb object remains untouched; its unverified “Singularity Orb” label has been removed from visitor-facing copy. It is not presented as a fictitious studio, service, client or performance metric.
- The legacy 480+/POW RGB-style performance copy is not part of the current owner-sourced content.

## 2. What the visitor sees in the first ship

The actual three physical displays remain projected onto the existing GLB screen UVs:

1. **Display 01 — Identity** (screen index 2): owner portrait, name, precise role, short statement, six disciplines and correctly qualified UEH study period.
2. **Display 02 — Selected works** (screen index 0): the six curated projects from `home_order`, using the original artwork and actual project names.
3. **Display 03 — Evidence** (screen index 3): six disciplines, work counts, role/status/outcome and original evidence destinations.

During fabrication, the same three physical screen surfaces now show content-driven CanvasTexture boot plates rather than a name-only / IDENTITY / EXPLORE placeholder. The canopy navigation screen (index 5) is the physical start control: it shows actual readiness, a visible “CHẠM ĐỂ KHỞI HÀNH” cue when ready, and accepts the existing screen click plus Enter as a keyboard equivalent.

After docking, the full native HTML displays take over the same screen surfaces. Their layout remains identity → selected work → evidence. The center gallery remains selectable; the right proof display follows the selected work; the left display updates the owner's actual contribution.

## 3. React text / screen-space cleanup

Removed from the ship's normal visible path:
- The full-screen `.hx9-status` panel (“Hành trình đang hình thành” / pilot-preparation progress).
- The duplicate `.hx9-actions` navigation strip and floating `.hx9-enter` button.
- Their obsolete CSS and mobile brief styles.

The first-paint visibility gate is preserved. The real ship still paints before the island mounts. Progress is shown on the physical canopy instrument, not in a large DOM panel. A screen-reader-only announcement remains for accessibility.

Removed from the island's persistent React HUD:
- Fixed corner brand block and its duplicated tagline.
- Always-visible keyboard-hint strip.
- Visible LOW/HIGH quality text controls.

Contextual hover prompts, minimap, touch controls and real failure/recovery controls remain. The music experience no longer places a large React title/status card over the scene; track title and role remain on the physical paper sheet, and a demo disclosure is painted on that sheet when the audio is in illustration mode. An assistive-technology-only announcement remains.

The root standalone HTML must be regenerated from the reviewed TSX modules. Editing source alone is not a deployment update: `scripts/sync-portfolio-standalone.mjs` and `scripts/sync-hx9-runtime.mjs` are both required.

## 4. Design and technical research

The visual language follows the latest HX-9 design notes: graphite/mineral glass, restrained amber acquisition cues, strong sans-serif hierarchy, original artwork, thin instrument framing and reduced-motion support. No serif/champagne redesign is reintroduced.

Technical decisions:
- Keep the existing custom UV-corner projection: the screen DOM is mapped with a perspective-correct CSS `matrix3d` transform onto the existing mesh corners.
- Do not replace it with a second CSS3D scene or a second animation loop. The current projection runs in the existing ship frame after the WebGL render and uses the original camera/mesh world matrices.
- Keep the original WebGL depth/visibility checks; do not change the mesh, UVs, shaders, materials, camera or renderer.
- Boot plates use CanvasTexture on the existing screen meshes. They change text/layout only.
- UI transitions use the existing transform/opacity/WAAPI path and honour `prefers-reduced-motion`.

External technical references reviewed:
- [Three.js CSS3DRenderer](https://threejs.org/docs/#api/en/renderers/CSS3DRenderer)
- [Three.js WebGLRenderer](https://threejs.org/docs/#api/en/renderers/WebGLRenderer)
- [MDN — matrix3d()](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/matrix3d)
- [MDN — prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- [web.dev — animations guide](https://web.dev/articles/animations-guide)

## 5. Files changed and deliberately preserved

Authored changes:
- `assets/immersive/src/App.js`: remove blocking React text; preserve first-paint and island-ready signals; require the existing ship-intro-complete signal before the physical start action or Enter shortcut can engage the warp.
- `assets/immersive/src/displays.js`: owner-data-driven identity, gallery and evidence boot plates on existing display meshes; physical canopy start cue.
- `assets/immersive/src/exhibition.js`: bilingual, source-backed education rendering.
- `assets/immersive/src/portfolioData.js`: keep owner personal channels distinct from the Que Quá Quao project channel.
- `assets/immersive/portfolio/cockpit_content.json`: CV-qualified study period.
- `assets/immersive/src/cockpit.css`: coherent visual system within the existing screen surfaces.
- `source/src/ui/Overlay.tsx`: remove persistent corner branding, key-hint and quality text.
- `source/src/ui/RealityHud.tsx`: remove the visible screen-space music HUD; retain accessible announcement.
- `source/src/reality/Sheets.tsx`: conditional demo disclosure on the existing sheet texture.
- Browser/source tests, build guard, workflow and this handoff document.

**Model and simulation boundary:** all six original GLBs (`seat`, `dashboard`, `controls`, `structure`, `shell`, `glass`) are preserved. No changes to `source/src/intro-hx9/`, model geometry, GLB assets, screen UVs, shaders, lights, camera, flight/warp mechanics, render loop or island gameplay.

## 6. Acceptance gates and delivery

The branch workflow:
1. Checks the original GLBs and procedural HX-9 model source are unchanged from the baseline.
2. Verifies owner data, the 19-work / six-discipline source record, the three boot displays and no visible React status/action HUD.
3. Runs `scripts/build-content-preview.mjs`, which synchronizes the actual root and ship standalone HTML and creates `dist-pages/`.
4. Runs the embedded-module and frozen-graphics contract tests.
5. Runs Chromium/WebGL first-paint, cinematic and portrait smoke tests. CI alone uses the existing `hx9DiagnosticSpeed=6` diagnostic query to keep software-rendered acceptance bounded; the production URL does not set this query and retains the original cinematic speed. Evidence includes:
   - `00-assembly-no-react-overlay.png`
   - `01-real-spaceship-first.png`
   - `02-loaded-three-physical-displays.png`
   - `03-original-island-after-ship-warp.png`
   - `04-mobile-assembly-no-react-overlay.png`
   - `05-mobile-three-physical-displays.png`
   - `hx9-evidence/assembly-without-screen-space-copy.png`
   - `hx9-evidence/pilot.png`
6. Only after the tests pass, commits the generated standalone HTML and uploads the complete preview/evidence artifact.

Static source checks are not visual acceptance. A successful build is not a production deployment. Do not merge or deploy production until the browser evidence and the remaining desktop/mobile review have passed.
