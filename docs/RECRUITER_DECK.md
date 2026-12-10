# Recruiter deck

The three HX-9 display meshes stay on the existing WebGL pipeline. A work switch updates all three slots as one selection; a dedicated quick page keeps the same catalogue on smaller devices or without waiting for the cockpit.

## Study notes

- [Three.js VideoTexture](https://threejs.org/docs/pages/VideoTexture.html), source 3e63be6: update the display only on decoded video frames; cancel that callback and release the video when changing works or leaving the deck. Keep the existing material and let the actual media keep its pixel aspect ratio. CSS3DRenderer was considered and not used, so we don't replace the physical display meshes with hovering browser UI.
- [PhotoSwipe options](https://photoswipe.com/options/), source cd41cb5: open document media at its own size and hand focus back to the original thumbnail. Use native dialogs because the deck doesn't need a full new gallery runtime.
- [markdown-it safety](https://github.com/markdown-it/markdown-it/blob/master/docs/safety.md), source 63ec56a: do not run embedded GitHub README HTML. Only vetted headings, paragraphs, lists, tables, and media URLs are accepted as structured blocks; render the contents as text and browser nodes. The source link opens the original public README for full fidelity.
- [Bruno Simon's 2025 folio](https://github.com/brunosimon/folio-2025), source 70764a9: separate discovering the world from getting to the work, hold one active point of interest, and make the inspector optional. MENNIVERSE uses its own art and controls; no external scene or asset was copied.

## Review (not deployment)

`?for=vng` opens RIPPLE, `?for=short` opens the short-form trailer, `?for=cinematic` opens the Heroes trailer excerpt, and `?project=...` opens the exact requested portfolio work. Presets do not remove projects. `node tests/recruiter-deck-contract.mjs` checks 22 project entries, preset resolution, and protection against old source links in the public entrypoints.


APEX CHAOS has a separate, private delivery change. Quick entry is gated until the live APEX URL with `?play=portfolio-duel` is confirmed to open Newbot vs. Hunter. During review, the existing public APEX URL still plays in its default mode. Release order: deploy and test the APEX change after approval, then turn on the shared portfolio release flag and check the live route again. Keep the showcase repo docs and images only.

## Reviewer refinement: hardware project controls

- The upper-right cap on each physical dashboard monitor opens the same 22-project catalogue. The projected targets use the original dashboard GLB bezel positions; entering a cap does not trigger the pointer-exit gesture. The overview and each focused display use the same control, with keyboard focus restored after close. The 2D layout has a plain equivalent.
- The three panes now separate identity and cover (left), play or watch (center), and concrete contributions plus the full project dossier (right). RIPPLE’s left artwork is the unmodified first README image, [Stillwater chapter cover](https://github.com/Khanh-glitch/RIPPLE/blob/main/docs/showcase/portrait/cover.webp). The center retains the existing live-play poster.
- Preview acceptance: desktop 1536 × 940 in Edge, real pointer clicks on each original cap in cockpit overview and each focused view; 22 projects, synchronized selection and restored keyboard focus. 2D preview tested by touch at 390 × 844.
