# HX-9 technological cockpit revision — 2026-11-16

## Visual direction

This revision replaces the previous editorial/champagne/serif treatment, which
the user rejected. The direct visual reference is the user-supplied cockpit
image `codex-clipboard-de743367-670e-4fb1-9c19-5dfe4614fe93.png`: graphite optical
surfaces, layered metallic framing, amber interaction light, bold sans-serif
type, a clipped portrait frame, image-led work tiles and compact proof controls.

The reference is art direction, not a source of project facts or photographs.
Its fictional scenery and substitute work thumbnails are not copied into the
portfolio. The original HX-9 geometry/environment, original portrait, ZIP
artworks and mandatory 19-work JSON remain unchanged.

Implemented directly in the original physical screen surfaces:

- Identity: original portrait in a cut-corner frame, full name, exact role,
  introductory copy, six semantic capability icons and live personal credits.
- Gallery: asymmetric square mosaic; image depth and glass reflection respond
  to pointer position; the active tile receives an amber acquisition frame.
  Que Quá Quao is the large opening tile. Expansion, pinning, filters, VI/EN and
  inline project details/CTAs retain their content contract.
- Proof: six icon-based discipline controls, original-image preview of the
  current work, role, status, qualified outcomes and original links. At rest it
  previews the first visible work, labelled as a suggested starting point.
- Six social icons have recognizable platform colors. Unverified destinations
  remain inactive and labelled; no profile link or metric is fabricated.
- Coordinated optical sweeps and edge-light propagation run on first docking,
  project selection and camera acquisition. Static frame/reflection treatments
  give the screens depth without changing the model or cockpit lighting.

Only Manrope remains in active styles. The obsolete Cormorant assets and font
faces are removed; the remaining self-hosted font payload is 48,080 bytes
(previous revision: 130,676 bytes). Original image bytes are not modified.

## Click a display to move close

Camera destinations are `dock`, `all`, `2` (identity), `0` (gallery), `3` (proof).
The existing camera fits the world-space bounds and normal of the requested
display. Individual screens use a 48-degree reading field of view, with margins
for their bezels. No screen is resized or detached into a modal.

- The first primary click anywhere inside a display requests that camera pose.
  Capture-phase handling prevents this click from opening a link, pinning a
  work or changing a filter.
- During the approach, further clicks in that same display are suppressed.
  Once position/look/FOV settle, normal controls become active. This avoids
  accidental external navigation on a fast double-click.
- Bottom buttons switch directly between the three display destinations.
- E: dock → all; all → dock; individual display → all.
- Escape from an individual display returns to all and resets gallery focus.
- Warp automatically returns to the normal flight pose. Assembly, the island
  readiness gate and the original flight progression are unchanged.
- Pointer-look, bank and shake ease out during reading. The actual eye/look/FOV
  are damped continuously, so changing destinations midway cannot teleport.
  Reduced-motion snaps instead. Fitting runs only on entry or resize.

## Keep rendering bounded

`optics.js` reuses the original projection/render loop. Pointer input is queued,
then applied at most once per existing frame. It does not read DOM bounds or
upload a new CanvasTexture. Parallax changes transforms only; active-border
lighting changes the opacity of a prepainted layer.

Optical sweeps/route lights are finite WAAPI transform/opacity animations of
800–980 ms, not idle loops. There are at most six active sweep/route animations;
a new interaction cancels the previous sequence. Warp, hidden rendering and
parking pause effects, reduced motion disables them, and retirement cancels and
removes their layers. No video backdrop, blur pass, extra WebGL context, added
3D lights, shader compile or second RAF is introduced.

The three portfolio surfaces remain native HTML precisely projected into the
real screen UV corners. The canopy's real progress instrument remains the only
dirty-updated canvas. All earlier GLB admission/batching, continuous assembly,
landing and deferred cleanup optimizations remain in place.

## Verification and limits

No browser, screenshot or FPS tests were run, following the user's standing
instruction. Syntax, CSS parsing, TypeScript and the real Pages package are
checked. Camera fitting is checked against the actual dashboard GLB geometry:

| Viewport | Overview max abs X/Y NDC | Center max abs X/Y | Side max abs X/Y |
| --- | --- | --- | --- |
| 1920×1080 | .845 / .263 | .793 / .669 | .466 / .651 |
| 1366×768 | .845 / .263 | .792 / .669 | .466 / .651 |
| 1080×1920 | .845 / .090 | .838 / .224 | .795 / .351 |

The viewport edge is 1; the requested screens fit within the calculated view.
The first 1/60-second update when interrupting right-screen focus to move left
advances 0.095 world units on desktop rather than jumping to the destination.
These are geometric calculations, not claims of visually measured performance.
The unchanged physical three-screen layout necessarily looks smaller when all
three must fit a portrait viewport; individual-screen focus provides the larger
reading view.

Run `node scripts/sync-hx9-runtime.mjs` then `node scripts/build-pages.mjs` to
publish the current authored modules, stylesheet and assets in the existing
standalone entry. This revision does not modify the island modules or merge any
branch. Docked HTML still composites above WebGL and does not receive the
original screen-glass shader; its new optical layers provide the UI treatment.
