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

## Cockpit pass 2 · inside camera, gaze zoom, J, destination takeover

### The camera lives in the pilot seat

`animateCockpit` no longer starts outside the hull. The eye is the documented
dock pose from the first frame, so the empty cabin and the destination are seen
from inside while the six parts are fabricated *around* the visitor. For each
`ASSEMBLY_CUES` entry the head turns to that part's real bounding-box centre
(clamped to 62°, so it never cranes past a comfortable angle), leans a few
centimetres toward it, eases back before the next cue, and settles exactly on
the reading-view origin when `hx.cameraDock()` finishes — no jump at hand-off.

The ship frame records `window.__orbitaCockpitView` (stage, cue, eye, look) and a
compact `window.__orbitaCockpitTrail`, so the browser gate can prove the head
followed each part without shipping a screenshot.

### Cursor-driven zoom

`exhibition.js` ray-casts the pointer and requests
`orbita-screen-focus-request` for display 0, 2 or 3 after a 170 ms dwell; the
existing `readingView` then flies the real camera into that glass. Leaving the
cockpit surface returns the eye to the pilot pose (`dock`). Hover never steals
the camera from a screen the pointer is already resting on.

### Destination takeover and J

When the island reports its real first paint, all three recruiter screens hand
over to one shared flight-computer page — `ĐIỂM ĐẾN ĐÃ SẴN SÀNG` / `hãy ấn J để
tăng tốc` — for eight seconds, then return to the portfolio they were showing.
`J` is now the accelerate key (Enter still works), reflected on the canopy
navigation screen and in the screen-reader status line.

### Faster preparation, same admission rules

- The six GLB requests start with the scene instead of after `import('ship/hx9')`
  so they overlap the first space paints and the module import.
- Parts are parsed one ahead of the part being prepared.
- Each part still links its own programs (`compileAsync`) and uploads its own
  textures before it can appear, with the original 3 ms yield so the space frames
  keep running.
- **The show no longer waits for all six.** It starts once `seat`, `dashboard`
  and `controls` are admitted (`SHOW_STARTS_AFTER = 3`); the other three are
  prepared behind the scan effect. The cinematic clock never advances past a cue
  whose part has not landed, so a late part can never appear half-scanned.
- Timings land in `window.__orbitaShipStages` (module, parseMs, batchMs, parts,
  showStarted, uploaded) and are published with the browser gate report.

## Getting in and out of a screen

Every move in and out of a display is now reversible and never cuts.

| Intent | Gesture / key | Result |
|---|---|---|
| Lean into a display | Rest the pointer on the glass (dwell), or click/tap a screen | Camera settles in front of that one screen |
| Lean out | `Esc`, scroll wheel down, or move the pointer off the glass | Camera returns to the seated view (`dock`) |
| Next display | Swipe left across the glass (`> 54 px`, mostly horizontal, `< 640 ms`) | `02 works → 01 identity → 03 evidence` |
| Previous display | Swipe right | Reverses that order |
| See all three | `E` | Overview framing |
| Pick another work | `←` `→`, or `1`–`6` | Changes the reel the centre screen shows |
| Switch copy language | `L` | VI / EN on every screen |
| Launch | `J` or `Enter`, from any state | Dock first, then the real `engage()` charge → warp |

A swipe suppresses the click it would otherwise fire, so a flick between screens
can never select a thumbnail by accident. Drags longer than 640 ms or mostly
vertical are ignored, and the canvas sets `touch-action: none` so a swipe on a
touch screen is not stolen by page scroll. When the gaze drops off the glass the
camera waits 320 ms (`ZOOM_OUT_DELAY`) before releasing, so a small hand movement
while reading does not throw you back to the seat.

### Transition, not a cut

Opening or leaving the takeover paints the new page over a snapshot of what the
screen was showing and crossfades the two over 560 ms with a smoothstep curve
(`FADE_MS`). The snapshot is captured at the glass's own texture size, so the
fade costs one `drawImage` per frame and only runs while the fade is alive.

### The takeover page

`ĐIỂM ĐẾN / ĐÃ SẴN SÀNG` is drawn as one instrument page rather than a card: rail
header, corner brackets, ORBITA planet with its orbit ring on the right, an
accelerating chevron row, the `J` keycap with its two-line hint, a full charge
bar labelled `SẴN SÀNG 100%`, and a telemetry strip (`QUỸ ĐẠO ỔN ĐỊNH · NHIÊN
LIỆU ĐẦY · CỬA SẬP MỞ · ORBITA · CỔNG ĐÃ MỞ`). Every string there is
source-backed: the island has genuinely painted and the hatch has genuinely
opened before the page exists.

`J` reaches `engage()` from any state now. The readiness gate latches instead of
unlatching (`setGate(prev => prev || ready)`), the key handler stops swallowing
`J`/`Enter` while a screen is zoomed or a flight is already charging, and
`engage()` first asks the cockpit to dock, then launches — and re-arms
`flight.warp` if a previous charge stalled, so a press can never be absorbed.

### The full copy, line by line

`docs/HX9_COCKPIT_TEXT.md` lists every string the painters draw, in draw order,
per display and per language (plus the takeover page and the off-canvas
screen-reader lines), generated by recording `fillText` calls in an offscreen
Skia pass.

### Rendered evidence

![Destination takeover](images/hx9-destination-ready.png)

![Takeover mid-crossfade](images/hx9-takeover-crossfade.png)

![Identity screen](images/hx9-identity-screen.png)

![Selected works screen](images/hx9-works-screen.png)

All four are painted by the real painters (`exhibition.js`) through Skia at the
texture resolution the glass actually uses.

## Copy pass 2026-11-18: the screens say something

The first draft of the screen copy described the website ("verified portfolio",
"figure sourced", "ID-01 · CV photo"). Those labels spend the most expensive
pixels in the cockpit on claims about the cockpit. The rule applied from here
on:

> A line earns its place by telling the reader one new fact about Khánh.
> Otherwise it goes.

What that changed:

| Removed | Why | Replaced by |
|---|---|---|
| `HỒ SƠ ĐÃ ĐỐI CHIẾU` chip | a badge that announces its own credibility invites doubt | nothing — the corner is empty |
| `ID-01 · ẢNH TỪ CV` | the photograph is already a photograph | nothing |
| `HỒ SƠ BẰNG CHỨNG` | a claim about the document | `MỘT VIỆC ĐÃ LÀM` |
| `VAI TRÒ DO CHỦ HỒ SƠ GHI NHẬN` + `CƠ SỞ:` chip | an audit stamp lowers the writer | the limit moves inside the sentence, in lower case |
| `Bản ứng viên phát hành`, `Demo có thể chơi` | internal taxonomy | `Bản đang hoàn thiện`, `Chơi được ngay` |
| `RÊ CHUỘT ĐỂ GHÉ MẮT` on the glass | teaching a hover that reveals itself | dropped from the canvas, kept in the text mirror |

What replaced the opener: `Nội dung và trải nghiệm cho sân khấu, màn hình, trình
duyệt — từ ý tưởng đến lúc chạy.` — what he makes, for which media, and the
producer promise (it runs). Every work card now reads in one shape: name →
format / place / year → one argument sentence → role → plain-language status.
Every result sentence carries its own denominator: `… — con số do tôi tự ghi
nhận.`

The takeover's telemetry stopped being fictional instrument noise and started
reporting the real collection: `HỒ SƠ 19 · LĨNH VỰC 06 · MÀN HÌNH 03`.

### Editing this copy without a developer

`tools/cockpit-copy/index.html` is a single self-contained page: the three
displays, the canopy strip and the takeover, with every string editable in
place, a character budget per field measured from the real layout, find &
replace, undo/redo, and an export that contains only what changed.

```bash
node scripts/export-cockpit-copy.mjs            # refresh the 93 fields from source
node scripts/apply-cockpit-copy.mjs patch.json  # write an export back, then re-gate
```

`check-hx9-recruiter-triad.mjs` runs the exporter in `--check` mode, so the
editor can never describe strings that no longer ship.

![Evidence screen](images/hx9-evidence-screen.png)
