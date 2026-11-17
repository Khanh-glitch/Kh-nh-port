# HX-9 cockpit screens — Triad display system · 17 November 2026

## What changed

The opening cockpit keeps the entire `feat/hx9-recruiter-triad-20261117` baseline
commit `e3cb4e77dc57afc05d10e3c3d52954f1385368e8`: the updated ORBITA island
(Central Station, Beacon, Cinema, FOH, Performance Gallery, local films and
photos) **and** the six-part HX-9 3D hologram ship-assembly cinematic.

Only the display layer inside the cockpit was replaced. The old HTML plates +
CSS `matrix3d` overlay are gone; the six physical GLB screen surfaces now carry
the redesigned CanvasTexture triad display system.

## Architecture

| Piece | File | Notes |
|---|---|---|
| Display adapter | `assets/immersive/src/displays.js` | The exact `{prepare, attach, update, project, park, dispose}` contract `SpaceScene.js` already calls. Adds nothing to the 3D pipeline. |
| Triad display system | `assets/immersive/src/exhibition.js` | `draw` toolkit, `data` bindings, the six painters, the chained CRT/MFD pass and the `TriadSurfaces` manager, plus UV picking and the accessible mirror. |
| Screen surfaces | `cockpit.css` | No projected panels any more; only the hidden text mirror and its focus-revealed card. |

Screen mapping (unchanged GLB UVs and node names):

| Index | Surface | Canvas | Content |
|---|---|---|---|
| `0` | centre dashboard | 1536×730 | Selected works gallery + VI/EN + keyboard hints |
| `2` | left | 1024×758 | Pilot identity, portrait, discipline radar, list |
| `3` | right | 1024×758 | Evidence dossier, outcomes, channels, links |
| `5` | canopy | 1024×448 | ORBITA destination, island readiness, launch |
| `1` | monogram | 256×256 | K roundel |
| `6` | wordmark | 512×512 | ORBITA · XEM. NGHE. CHƠI. |
| `4` | floodlight | — | deliberately not attached; stays a light |

### Untouched on purpose

- `assets/immersive/src/SpaceScene.js`, `assets/immersive/hx9.js`,
  `assets/immersive/src/optics.js`, `assets/immersive/model/*.glb`,
  `source/src/intro-hx9/**`, `source/src/scene/**` — byte-identical.
- The fabrication shader still owns the build reveal. The CRT pass is **chained**
  (`previous.call(this, shader, renderer)`) and uses `uTriad*` uniform names so it
  cannot collide with `uTime` / `uColor`.
- The power-up stays `material.color = base × hx.screenPower()`. `attach()` sets
  `screen.base` back to white and the shader reuses that same ramp as
  `uTriadPower`, so the CRT opens exactly when the physical screen powers on.

### Interaction

- Hover / click / focus are UV ray-casts against the real meshes; selecting a
  work repaints the gallery and the evidence dossier.
- Clicking a link region on the evidence screen opens the owner's real profile.
- Clicking the canopy display starts the jump (`orbita-hx9-enter`), and the island
  readiness message (`ORBITA_SPACE_READY`) paints the real progress bar.
- Keyboard: `←`/`→` selection, `1`–`6` jump, `L` language, `E` all displays,
  `Esc` back, `Enter` launch — all unchanged.
- Each recruiter screen also keeps a **visually hidden text mirror** carrying the
  same facts, the real links and a launch button. It becomes a readable, operable
  card on `:focus-within`, so the canvas content is available to keyboard and
  screen-reader visitors.

## Gates

- `node scripts/sync-hx9-runtime.mjs`
- `node tests/hx9-recruiter-screens.mjs`
- `node scripts/check-hx9-recruiter-triad.mjs [--built]`
- `node scripts/build-content-preview.mjs`
- `node tests/integration-regression.mjs`
- `node --test tests/space-first-entry-contract.mjs`

`tests/integration-original-modules.json` records the deployed embedded-module
hashes. The single entry refreshed here is `orbita/reality/mask`, which the
baseline branch's own `index.html` already shipped in a newer revision than the
frozen JSON — no island module was regenerated for this change.

### Cost of the painted screens

The three recruiter screens keep their authored 1024-wide layout space, but the
canvas is painted at half that resolution (`TEXTURE_SCALE`) and the textures use
`LinearFilter` with no mip chain and no anisotropy. This keeps the cockpit's
texture footprint at the level the ship already carried, which matters on the
software-rendered entry gate: with full-resolution textures the portrait ship
could not reach its first real frame inside the gate's five-minute budget.

Painting is also lazy. The physical screens stay black until the fabrication
build powers them on (`uTriadPower > 0`), so no canvas work competes with the
assembly itself.

### Entry-gate note

`scripts/space-first-recovery-browser-test.mjs` now injects its failure by
aborting the six HX-9 GLB requests. Blocking the cockpit document instead does
not reproduce a recoverable state: Chromium answers an aborted iframe navigation
with a browser error page and never fires the iframe `error` event, so the
parent's recovery UI is unreachable in that scenario. The retry path, the real
`ORBITA_SPACE_RENDERER_FAILED` channel and the island fallback are unchanged.
