# Cockpit guide — actual buttons, all original controls retained

## Scope and correction

The owner requested a short, visually focused guide **for the buttons**, not a lesson about screen numbers and not replacement/removal of any controls. Earlier iterations over-corrected by removing repeated controls and then merely naming the screens. Those decisions did not meet the request.

All **14 original physical key node/label/action mappings**, including intentional cross-screen shortcuts, and all **six original mobile controls** remain unchanged. The guide is the only redesigned interaction layer.

## What the guide now explains

One compact legend, no multi-step modal or paragraphs:

| Existing cap | Meaning |
| --- | --- |
| 01 | Hồ sơ / Profile |
| 02 | Tác phẩm / Work |
| 03 | Chi tiết / Details |
| ‹ › | Đổi tác phẩm / Browse works |
| ĐẢO | Khởi hành / Explore |

Instruction: **“Bấm nút sáng để sử dụng.”** / “Use the highlighted controls.”

- Cutouts and colored rims track the **actual physical button geometry**, not whole displays or guessed coordinates.
- By default, all 14 original controls are visible against a dim background. Matching native key faces/halos brighten as well; duplicates on the side consoles are included, not just the center cluster.
- Hovering, clicking or keyboard-focusing a legend entry locates every matching real key: profile **2**, work **3**, details **2**, browse arrows **6**, island **1**. This is grouping by function, not a required sequence of tour steps.
- The legend never activates the ship, moves to a display, browses a work or launches media. Real controls continue to own those actions. Pointer events pass through outside the compact legend.
- On mobile, highlighting follows the six **existing** touch controls: ‹, 01, 02, 03, ›, ĐẢO. No controls are replaced by screen-name tabs.
- No new floating island instructions, content reductions or renderer quality changes.

## Visibility and replay

- Visible **? Hướng dẫn / ? Guide** button at the cockpit's upper right after readiness; original in-screen help and H shortcut retained.
- Seen-state is now `menniverse.orientation.v5`, independent of previous rejected guide designs.
- First entry opens automatically once the actual cockpit is interactable; automatic opening never interrupts an intentional close-up.
- Explicit replay from a desktop close-up returns to the pilot cockpit so the physical keys are visible, rather than silently refusing the request.
- Escape/Đã rõ dismiss, normal focus is not trapped, and clicking empty background does not silently erase the guide. Help hides during island handoff.
- VI/EN, reduced-motion behavior, cleanup and existing frame-driven projection are supported; there is no additional render loop.

## Browser evidence

`tools/browser/orientation-review.cjs` tests the actual delivered cockpit, with assembly timing accelerated only, not renderer quality:

- actual 14 key identities and cutouts, including side-console duplicates;
- all five explanatory legend entries and correct highlight counts/actions;
- all three numeric focus destinations activated by actual canvas raycasts, not fake guide buttons or moving DOM panels;
- all six original touch controls and all five touch highlight groups;
- original mobile previous/next catalogue round trip;
- visible replay launcher, old seen-state migration, persistent dismissal, close-up replay, blank-background retention, fresh touch first visit;
- card overflow/bounds at 1440×900, 1024×600, 900×500, 390×844, 320×568 and 844×390;
- no accidental island entry, caught renderer failures or unhandled browser errors.

Current evidence paths: `desktop-buttons.png`, `mobile-buttons.png`, `browser.json`.

Passing these tests demonstrates the listed behavior, not the owner's aesthetic approval.

## Prior island optimization retained

This redesign changes cockpit wayfinding, not island visual quality. Earlier measured subsystem evidence remains:

- `redundancy-budget.json`: actual miniature implementation on a synthetic 1,296-leaf Three tree, 1,398 matrix-update calls vs 2,691 previously (**48% fewer calls in this test, not 48% higher FPS**). Shared resources, transform/visibility parity and dynamic reparenting verified.
- `loading-browser.json`: real island with a labelled cockpit-protocol fixture; 1,299 shader compile candidates, 288 duplicate requests skipped, all 1,011 retained candidates prepared, actual first-paint readiness, no context loss and same-Canvas reveal. Not a matched load-time benchmark.
- Previous full-quality optical review in `../cube-halo/` retained the original particle counts, field geometry, native halo text and compositor; this cockpit-only redesign does not modify them.

Targeted source contracts, import provenance, TypeScript, runtime synchronization, Pages build and diff whitespace validation accompany the browser checks. Tests establish the recorded behavior and layout constraints, not a claim that the owner has approved the design.

No push or deployment.

## Visual/audio revision (v6)

The actual-button contract above is retained. The guide now adds pictograms,
layered glass, a navigation seal, physical corner/pip marks and selected-function
signal routes. Fresh-touch screenshots wait for the finite entry animation.
The final browser review passed all original control, migration/replay and
responsive non-overlap checks. See `../immersive-upgrade/REVIEW.md` for media,
recorded audio provenance, test results and the two explicit media blockers.
