# Final startup, loading, rendering and publication review

Working branch: `arena/90d3a06d-kh-nh-port`, base `cb96dff`. Local changes/preview only; no push, PR, merge or deployment authorized/performed in this upgrade.

## Startup changes

- Do not rewrite canvas dimensions on no-op resize events. Resize notifications now mark a flag; an actual changed drawing buffer is allocated once, in the same task as its replacement scene draw. `setPixelRatio` followed by `setSize` previously redundantly reset the drawing buffer.
- Reveal the early cockpit iframe once two real space frames have completed on the GPU, not on submission of its first command or an arbitrary heartbeat. No timed splash, fake progress or replacement loading screen was introduced.
- Upgrade the original 128px startup nebula to the original full 1024px cubemap only once all six faces are complete; blend that swap over 350ms instead of popping the whole background. Release the small texture after the transition. This is transitional presentation, not a lower final-quality setting.
- Upload/warm cockpit GLB resources in a private 8px render target with complete target/face/mip/viewport/scissor/XR/autoClear restoration and cancellation-safe GPU fences. This removes any dependency on a zero-area scissor protecting the live framebuffer. Input-aware CPU preparation yields after a nominal 3ms rather than 5ms.

**Evidence limitation:** the isolated physical-transmission test did not reproduce a pixel overwrite in the old scissor implementation: both old and new helpers preserved that test's default framebuffer. Therefore it is not presented as a confirmed sole cause of the user's reported flicker. The private-target change is hardening; the no-op canvas resets and abrupt cubemap swap are separately addressed. A comprehensive hardware slow-motion first-seconds capture remains necessary to certify every driver/device case.

## Loading UX / scheduling decisions

1. Show only real space before the island mounts. Preparation remains automatic after the actual cockpit is complete; an early launch press does not queue a surprise departure.
2. Keep one island/Canvas lifetime and warm actual resources, not replacements. Once the full visible-quality framebuffer is confirmed, suspend hidden island draws so the cockpit receives GPU budget.
3. Separate CPU discovery from GPU work. The HEX material discovery/clone/patch/queue stages previously advanced only with hidden GPU render frames, at most 48 iterations per frame. GPU backpressure could make otherwise cheap CPU work wait seconds between slices. They now use cancellable, visibility- and input-aware idle tasks with the same nominal 1.3ms time budget and a 256-iteration safety ceiling. GPU compilation/texture warmups still use the existing real frame-health gates; no synchronous all-world compile was added to a visitor interaction.
4. Precompute each shader-warmup distance once after the world matrix update instead of refreshing ancestors inside every sort comparator.
5. Report measured lighting/material/effect/frame stages. Offer stalled-island recovery only after the existing long grace period **and** 45 seconds without an actual milestone change; background-tab time does not count. Readiness still requires real full-quality frames and GPU completion, never a clock or rounded percent.
6. Keep existing selected-only external previews, on-proximity VNG media, media browser caching, input ownership, original controls, and user's explicit exits. This upgrade does not preload every remote game or force autoplay past browser policy.

The standalone synchronizer now explicitly includes `reality/RealityHost`; otherwise its source-level scheduling changes would not reach the public embedded module map. The previous editor-key guard in that source is now published too. Tests inspect the **published** module, not just TS source.

## Lossless island work

- Picking refreshes shared ancestors once, uses the target's actual interaction range before triangle tests, skips the entire opaque-world scan when no action can be hit, and rejects blockers beyond the finite interaction segment. Distance/priority, opaque barriers, transparent glass, hidden ancestors and dossier fallback rules remain unchanged.
- The real island miniature skips matrix/visibility traversal below truly hidden branches. Ordinary nondeformed copies can use the original mesh's existing conservative frustum bounds. Instanced/skinned/batched/morph copies retain the uncullable safety path. Geometry, textures, shared materials, counts, light settings and animation data are retained.
- `source/src/scene/Experience.tsx` is byte-identical to the base commit: no new DPR, shadow, antialiasing, bloom, shader-detail, render-scale or quality-ladder concessions were made.

### Measurements (scoped, not whole-island FPS)

- 400 deterministic moving-target/blocker cases matched the base picking implementation.
- A synthetic 6,000-blocker/no-target CPU diagnostic measured median picking about 0.397ms → 0.0069ms, with zero opaque-world traversals on empty picks. This is not a claim that overall FPS improved by that ratio.
- Actual Station + Platform + IslandMiniature component, 217 mirrored leaves, 169 ordinary meshes eligible for original bounds, four frozen 320px camera views: zero changed color bytes against the all-unculled baseline. Looking away reduced raw draw calls from 256 to 15; the three views facing the miniature retained the same draw calls. See miniature.json. This is raw-render component parity, not an all-exhibit/all-animation/postprocessing visual certification.

## Security and public information

See SECURITY.md, audit.json and security-browser.json. Scoped CSP/device permissions and a fail-closed publication-artifact validator are added without hiding README/media/CV/project links. Compatible cross-spawn/Vite/esbuild advisory fixes were applied. Registry audits reported zero known advisories for each of the three npm workspaces at verification time. Public client code and a public Git repository remain copyable; no DevTools/right-click/text-selection blocking or false source-code encryption was added.

## Verification scope and limitations

- TypeScript check and source Vite 7.3.8 production build passed; the latter is only a compatibility check, not the public deployment artifact.
- Reviewed standalone/HX9 synchronization and Pages build passed.
- Full native local journey: **PASS**, actual root and cockpit with generated security headers applied, default cinematic speed, two GPU-completed first frames before reveal, zero additional canvas dimension writes across eight no-op resizes, one real island Canvas confirmed at visible DPR 1, then native canvas click + J, actual GPU retirement/handoff, zero page errors. See journey.json and first-space/cockpit-ready/island-handoff screenshots. This 640×420 SwiftShader check is not hardware FPS or descent-duration certification.
- Startup/component evidence: startup.json, warmup.json, miniature.json and security-browser.json. Warmup's exception path restores an already bound non-default target, its viewport/scissor and autoClear flag.
- Regression checks: README reader/bilingual/source provenance, cockpit audiences, trigger/input ownership, VNG/headquarters/Beacon, Ragnarok gameplay, selected product previews, portfolio media, FOH immediate footage, cabin guide anchors, island background entry/locale/startup recovery, interaction visibility and text-safe prewarm passed. `final-loading-contract` asserts actual published idle scheduling and unchanged quality source; `publish-security` validates the artifact and generated headers.
- Earlier full-journey diagnostic iterations before the CPU task change reached the embedded map timed out at readiness in software Chromium. Follow-ups reached the actual full-quality ready gate. A first automation attempt clicked zero-height body rather than the real fixed canvas; another imposed an unsuitable 30-second software-GPU descent deadline. Those test issues are not represented as production failure or as a successful descent-duration benchmark.
- A full-world all-unculled pixel-comparison stress iteration exhausted this sandbox's software-rendering resources and was stopped. The safe bounded actual-component parity test above replaced that diagnostic. No full-world FPS/memory success is claimed from it.
- Chromium here uses SwiftShader rather than the user's GPU. Diagnostic iterations contained multi-second software-driver/render stalls. They do **not** certify 'zero lag', target hardware FPS, every first-use exhibit transition, all-device first-seconds flicker elimination or real external-provider playback. Final screenshots and the passing journey.json describe the narrower native local startup/handoff path.
- Generated Pages headers have been exercised locally through browser response instrumentation; the live production host has not been audited or redeployed. Python's preview server does not itself implement Cloudflare `_headers`.
