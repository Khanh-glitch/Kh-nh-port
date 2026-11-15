# ORBITA entry and first-use preparation

Base: `558f0cd0dc2fa3aa937cae28285c6be87d474643`, branch
`arena/8d41fca9-kh-nh-port`.

## Changes

- Start the hidden island after the complete HX-9 cockpit acknowledges its
  actual painted frame. Previously the entry click started scene construction.
  The click now starts flight/audio without scheduling a second island mount.
- Compile each original HX-9 part before admitting it to the fabrication
  timeline. Build its final screen maps before compilation and upload those
  textures outside the animation tick. Preserve all six original models,
  fabrication uniforms, camera choreography, lighting and display content.
- Hold the hidden island's main-scene draw until exhibits, sky and material
  patching are ready, then compile in batches of at most 24 drawables. Traverse
  at most 128 nodes / 3 ms per batch; yield between batches. This bounds JS
  traversal/submission work, not individual driver-call duration.
- Compile against the actual composer's render target and original scene
  lighting/environment. Keep all original object/geometry/material properties,
  including instancing and skinning, without cloning GPU buffers. Restore
  target, cube face, mip, viewport and scissor after every submission.
- Give entry compilation exclusive ownership while it is preparing hidden
  materials. Await completion before consuming those programs in a draw.
  Require real main-scene draws before declaring the island ready; fullscreen
  postprocessing passes alone do not qualify. Unsupported parallel compilation
  and failed/timed-out preparation fall back to real rendering, never fake READY.
- Compile the procedural sky's linear cubemap shader before baking its first
  face, retaining the original 1024 half-float environment and PMREM.
- Use the composer's linear shader variant for incremental Hex preparation.
  Pause unfinished work during the visible sweep and resume after retract,
  instead of deleting the queue permanently.
- Preload the original Mua Ha media and seek its supplied cue ahead of first
  activation. Release superseded pending media, disconnect old reverb sends,
  and avoid scheduling expired synthetic notes in bulk after a tab resumes.

## Delivery and limits

Changes are synchronized into the deployed root embedded module map and the
current HX-9 import map, not the legacy `source/immersive` cockpit.
`scripts/sync-hx9-runtime.mjs` synchronizes only the current authored modules.
Original models, images, audio/video assets, scene geometry, shader equations,
render resolution, shadows, postprocessing and interaction features are retained.

At the user's explicit request, this revision does not run browser/visual or
performance tests. Static compilation and Pages packaging are build checks,
not evidence of a particular FPS or elimination of every hitch. Driver-specific
shader linking, shadow first-use, texture/buffer uploads, PMREM, scene creation
and media decoding can still stall; no zero-stutter claim is made.

For diagnosis, `entryAsyncCompile=0` restores direct first-draw shader use;
`shaderDebug=1` enables synchronous shader diagnostics. These are rollback/
diagnostic controls, not requirements for the default preparation path.
