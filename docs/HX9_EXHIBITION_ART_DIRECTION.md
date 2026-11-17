# HX-9 — illuminated triptych / 16 November 2026

Historical direction, superseded after user feedback by
[HX9_TECH_COCKPIT.md](HX9_TECH_COCKPIT.md). The active design no longer uses
serif type, champagne styling or the single overview-only camera.

## Problem and direction

The previous layout fulfilled the content contract but looked like three
independent web pages: a cream biography, generic photo cards and green link
buttons. Its typography, surface treatment and transitions did not belong to
the surrounding graphite, machined metal and warm/cool cockpit lighting.

This revision treats the screens as one illuminated exhibition. A common dark
optical surface, champagne accents and a shared typographic system connect all
three. Photographs retain their original pixels and colors. They supply the
color, rather than generic neon or fabricated telemetry.

Research references, applied as design principles rather than copied layouts:

- [Pentagram / Cartier](https://www.pentagram.com/work/cartier): exhibition
  typography responds to the surrounding architecture and the character of its
  objects. Applied here as archival serif display type inside the mechanical
  cockpit, balanced by readable sans-serif labels.
- [Pentagram / New York at Its Core](https://www.pentagram.com/work/new-york-at-its-core):
  one typographic system supports distinct colors and ways of displaying
  different kinds of material. Applied here as project-specific compositions
  with a consistent screen rhythm and original-source credits.
- [web.dev / high-performance animations](https://web.dev/articles/animations-guide):
  bounded transform and opacity animation. No animated blur, background-position
  loop, shader, video backdrop, new animation RAF or repeated canvas uploads.

## What changed

- Identity is a portrait cover: large Cormorant name, Manrope professional
  title, original portrait, concise lead, and a live contribution area. The
  portrait/name DOM persists between project selections instead of being rebuilt.
- The large square photograph of Một Chút Yêu Thương 3 anchors the home mosaic.
  Que Quá Quao, Nếu Ngày Mai, China Town, MathPath and APEX retain their selected
  places and original images, with distinct title treatments. This is a change
  of visual hierarchy, not a change to the six-work collection or source facts.
- Six disciplines become an exhibition index rather than a grid of boxed
  buttons. Selected status, qualified outcomes and original links remain below.
- A selection carries its color and a faint crop of its original image into
  both side screens. The identity, proof and story reveal at 60/120/160 ms offsets;
  animation finishes after a short bounded transition. There is no idle loop.
- Two-work and three-work categories have their own square compositions rather
  than inheriting mostly empty positions from the six-work home layout.
- Native Cormorant Garamond and Manrope variable WOFF2 subsets (Vietnamese,
  Latin, Latin Extended) are self-hosted, totaling 130,676 bytes. OFL licenses
  ship beside them. Font preparation starts while the original ship prepares,
  without joining the readiness gate or loading a remote font at runtime.
- The canopy and pedestal UI adopt the same color palette; their information,
  geometry, lighting and real island-ready progression remain unchanged.

## E — move into the exhibition

`readingView.js` fits the twelve actual world-space corners of the three GLB
screen surfaces. It uses the center display normal to align the eye, solves
distance from the current aspect ratio and FOV, and reserves an outer margin
for the bezels. It does not resize or relocate the display meshes.

Press E again to return. The native E button also works on touch devices.
Key repeats, modified shortcuts, composition and text-input contexts are ignored.
The parent entry overlay forwards E before the iframe has keyboard focus, only
while the ship is ready and not departing. Same-origin/source checks guard the
message; the bridge is disabled during island play.

The camera moves in the existing render loop, easing out pointer-look/bank/shake
and the original off-axis projection as it settles into reading. Ship assembly
retains its original view. Warp automatically releases reading mode; it does
not wait for the camera or add a readiness condition. Reduced motion snaps to
the requested pose. Camera fitting runs only on entry/resize, and projection
matrices update only when their inputs change.

On narrow portrait screens, fitting the entire fixed three-screen architecture
requires a wider view and may move the eye back. All three remain framed; it is
not possible to simultaneously enlarge all three indefinitely without changing
their physical layout. Desktop mode moves toward the dashboard.

## Verification scope

No browser/screenshot/FPS tests, per the user's standing instruction. Syntax,
TypeScript, original GLB geometry calculations and the real Pages package were
checked. The fit calculation using the actual dashboard GLB yields maximum
absolute horizontal NDC 0.864 at 1920×1080, 1366×768 and 1080×1920 (viewport
edge is 1), keeping all three display surfaces inside the frustum. These are
geometric checks, not visual acceptance or measured runtime performance.

The data JSON and all original photographs are unchanged. All earlier shader
admission, static batching, assembly pacing, real island readiness, deferred
retirement and landing/Hex scheduling remain in place. The only island module
changed is Overlay, to forward E. The current root and ship standalone imports
are synchronized; no legacy `source/immersive` build is copied over HX-9.
