# Rubik / Station optical review

## Implemented

- Both Rubik and Product Lab now use a persistent source-level wrapper around the installed Drei Sparkles, not a node_modules patch. The original fragment expression `0.05 / radius - 0.1` has negative corner alpha and a singular center. The wrapper bounds alpha to [0,1], guards division by zero and discards the zero-support corners before HDR compositing. Original positions, buffers, counts (60/70), sizes (5/4), colours, motion, lights and glow are retained.
- Related Sky stars, Platform dust and stage motes now use defined ascending-edge smoothstep and circular discard. The existing orb-space bokeh already discarded outside its circular support and was not changed.
- Rubik heading moved from y=8.6 to 11.65, status anchor from 8.3 to 10.05. Status text uses measured physical bounds and separate columns. The solver, cube materials and all three animated rings remain intact.
- The broad horizontal line came from the open perimeter cylinder ending at nonzero alpha: `pow(uv.y,2.4)` is one at its upper edge. Added a smooth fade over the last 15% of its height. The 5.2 m / 256-segment cylinder, colours, animated streaks and other field effects are retained. This is an edge-continuity correction, not removal of the perimeter effect.
- Station halo copy is now actual Troika cylindrical SDF text, not flat tangent planes: negative radius for the convex outer face and positive for the concave inner face. Both use their actual offset radius, centered anchors/block bounds and `glyphGeometryDetail=4`. Camera-radius face selection avoids mirrored back-side text. Eight sectors remain, with inside/outside variants; original upper rings remain.
- Shared PanelText preserves complete-copy fitting and now honours requested left/right alignment as well as center.

## Verification

`tools/browser/cube-halo-review.cjs` renders the **full delivered high-quality Experience**, including its original sky, platform, all exhibits, lights and postprocessing composer. No replacement Rubik or Station fixture was used. Camera and state are controlled. Frames are manually advanced for still capture: a continuous SwiftShader run exhausted the screenshot timeout, so this review is **not a real-time performance measurement**. Remote app requests are blocked; it is not a remote-gameplay test.

Latest result: `CUBE_HALO_INTEGRATED_PASS`, no page or shader errors.

- `browser.json` records both corrected particle systems and preserved counts.
- Projected synchronized title/subtitle and status glyph rectangles are disjoint at the reviewed frontal and low close-up views.
- All 16 halo face variants have centered block bounds, fit 4.05 × .56 physical rectangles and have actual nonzero cylindrical displacement (not just group rotation). Outside and inside visibility are tested separately.
- Original perimeter geometry is asserted along with the fade shader.
- `rubik-integrated.png`, `rubik-close-up.png`, `station-outside.png`, `station-inside.png` were visually reviewed. Particle squares are absent in these captures; heading/readout are separated; halo copy follows its screen from both sides. The energy field remains visible with a feathered, rather than abruptly cut, top.

`tests/optical-artifact-contract.mjs` additionally samples 10,201 radial coordinates for finite nonnegative alpha and checks source/published shader parity, particle counts/sizes, curvature, centering and preserved field geometry. `stage/ShowSystem` was explicitly added to the reviewed standalone sync set so its mote correction is actually published. No extra island module was added (the existing 96-module graph is retained).

TypeScript, standalone sync, Pages build, optical contract, Drive import provenance, creator-focus contract and project-reliability contract pass. No push or deployment was performed.

## Scope limits

These captures are desktop controlled-camera evidence, not exhaustive mobile/GPU coverage. The separate MathPath/RIPPLE remote grey-frame investigation and migration of non-Station dossiers onto existing screens remain outside this fix and are not declared complete.
