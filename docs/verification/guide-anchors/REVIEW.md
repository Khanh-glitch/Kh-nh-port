# Guide routes anchored to the actual cockpit

## Report
The guide's dashed routes did not attach to the intended screen/control. All matching buttons across all three consoles are intentional guide destinations. Only line attachment was requested to change.

## Causes and correction
- The old source always used the legend button's top edge, with hard-coded offsets. A top-positioned card therefore sent its routes upwards and back through itself. Routes now start exactly on the live card's facing boundary, aligned with the selected legend item.
- Transformed screens were measured with `getBoundingClientRect()`: an axis-aligned bounding rectangle is not the sloped glass. The guide now consumes the same `__orbitaGlassQuad` that the cockpit renderer uses for CSS3D placement. Mask holes and corner marks follow those four corners; route endpoints are on their nearest real edge.
- The first attempted fix incorrectly restricted guide targets to central-console shortcuts. The owner rejected that behavior change. It has been removed: all matching side-console controls retain their original highlights AND routed wires. Physical glow logic is identical to the base branch; no canonical-target filter remains.
- Each step routes to every original matching button and its selected display, as before. In the full desktop view: Profile has two buttons + its display, Work three buttons + its display, Details two buttons + its display, Browse six buttons + the work display, Island one button. Mobile continues highlighting the touch dock without routed wires.
- Removed the guide's independent 32ms projection throttle. It updates after the display projection on the existing cockpit frame; no extra animation loop, renderer or dependency is added. Layout invalidation includes card/button movement as well as the live glass/key projection.

## Verification
`node tests/cabin-guide-anchors.mjs`: preservation of all button targets and original glow, quad bounds/corner marks, nearest-edge equality, upper/lower card routing and changing projected coordinates.

`tools/browser/cabin-guide-anchors-review.cjs`: actual shipped cockpit with software WebGL, not a recreated SVG fixture. Recorded 13 samples in `browser.json`:
- Profile, Work, Details connect to the correct screen AND all original matching physical shortcuts, including the side consoles. The initial unselected guide includes all fourteen physical targets.
- Five samples during the real guide-triggered camera transition, plus the final close-up.
- Exact same-frame glass-corner equality and endpoints on projected destination edges (tolerance 0.01 CSS pixels).
- Natural short-desktop top-card layout: routes leave the card's bottom edge.
- Mobile: one selected touch key, no routed wires, six existing dock controls retained.
- Fourteen original physical keys; page errors `[]`.

Screenshots: `profile-dock.png`, `profile-focused.png`, `profile-top-card.png`, `mobile-profile.png`.

The real `experience-foundation-review.cjs` regression also passes: original radial display, guide-to-camera focus, native physical key click, reachable BA MÀN return, default-on voice preserved, fourteen physical controls, page errors `[]`. Its older screenshots were not overwritten in this patch.

Additional passing contracts: cabin affordances, cabin guide lifecycle, creator focus and Drive import/runtime integration. The integration assertion was corrected from a stale 97 to the existing 100 island modules (including the three previously introduced project-activation helpers); this patch adds no island module.

The preview has been rebuilt after restoring the side-console highlights and wires. These results are scoped to the guide anchoring correction, not full portfolio/gameplay/performance acceptance. No push, PR, merge or deployment performed in this branch.
