> **Superseded:** This is historical scoped evidence, not current acceptance. Que assets have since been downloaded and integrated; the Drive iframe experiment was rejected/removed. See `../experience-foundation/REVIEW.md` for current root causes, evidence and unfinished work.

# Immersive guide, supplied media and recorded audio review

## Delivered in the single existing preview

- Original 14 physical cockpit controls and six numeric/mobile controls are unchanged. Guidance still explains actual actions, not screen names alone.
- Guide visual treatment: function pictograms, navigation seal, translucent layered glass, per-function color, physical corner brackets and signal pips. Selecting/hovering/focusing a legend function draws routes to its real matching controls; it never activates them. Finite entry animations respect reduced motion. No new render loop or invisible 3D input blocker.
- Persistent upper-right Guide replay remains. Seen-state v6 reveals the revised guide even for visitors who dismissed v5. Short landscape layouts place the card above, not over, the physical controls.
- All **12 new supplied voice MP3s** have OGG/Vorbis derivatives, plus the previously supplied island-loading clip (**13 total**). Original MP3s are retained, not overwritten.
- One spoken channel per browsing context; playback blocked by autoplay remains uncompleted and retries after interaction. Proximity cues require 1.1 seconds' dwell, with spatial entry/exit hysteresis. Leaving saves the offset, returning resumes the unfinished phrase after dwell, and only `ended` marks a proximity cue heard for the session. Action cues have a 12-second repeat cooldown. Voice-off preference persists between ship and island; global mute, tab hiding, pause and ship retirement pause guidance.
- Voice mapping: welcome/controls/loading/readiness/course/interruption in the cockpit; island welcome on arrival; cinema-seats at the cinema; show-control at the **real FOH position** (Stage-local `[0,0,12]`); work-selected and blocked-video on actual show state; signal-activated on Beacon action; guidance-off on its dedicated toggle.
- **11 provided source effects/ambiences** replace runtime sound synthesis, including UI, movement, world beds, orb, robot, games and weather. The existing musical timelines/analyzers remain; demo instruments now read samples. A separately attributed ten-note FluidR3_GM piano bank replaces the old oscillator fallback because the supplied effects folders did not provide a playable piano bank. The owner's actual tracks/films are unchanged. Public credits: `assets/audio/CREDITS.md`, linked beside the voice control.
- **12 full original JPEGs** from `carousel picture sub` now cycle on VNG's original small ultrawide screen. Aspect ratio is contained, not cropped or stretched. Originals are byte-faithful and the carousel uses a single texture, with cleanup.

## Still blocked — not silently substituted

1. Que Quá Quao folder returned no files through Drive listing (including a second listing without the trashed filter). Its requested two screenshots and remaining video have **not** been placed on the right-hand exterior cinema triplet. Existing media remain.
2. VNG main folder contains `K_0187.MP4` (134,928,280 bytes) and `K_0277.MP4` (336,258,250 bytes). Both exceed the connector's 104,857,600-byte per-file download limit. No download/import is claimed. The original main photo reel is retained until accessible copies are provided; the secondary display has been updated independently.

## Evidence and executed checks

- `source/node_modules/.bin/tsc --noEmit --project source/tsconfig.json` — PASS.
- `tests/voice-guidance.mjs` — PASS: quick pass does not count, dwell, partial resume, ended-only completion, completed-cue suppression, repeat cooldown, mute, retirement, session reload, blocked playback, repeated off/on.
- `tests/recorded-audio-assets.mjs` — PASS: 13 OGG voice derivatives, 11 OGG effects, hashes, 12 full original JPEGs, piano attribution, no live oscillator or browser-TTS sources across the built island module graph.
- `tests/cabin-demo-controller.mjs`, `tests/cabin-affordances.mjs`, `tests/overhaul-spatial-contracts.mjs`, `tests/sourced-project-media.mjs`, `tests/drive-overhaul-integration.mjs` — PASS.
- `tools/browser/orientation-review.cjs` — PASS. Evidence at `../orientation/`: desktop and fresh-touch screenshots, exact 14/six controls, real numeric raycasts, group location counts, migration/dismissal/replay, mobile previous/next round-trip and no guide/control overlap at 1440×900, 1024×600, 900×500, 390×844, 320×568, 844×390.
- `tools/browser/immersive-upgrade-review.cjs` — PASS. Full original high-quality Experience/composer with controlled camera and manually advanced review frames. Browser decodes **24 audio files**, loads all ten piano samples, decodes all 12 original secondary JPEGs, and verifies the actual tagged ultrawide material uses the new 1808×720 sRGB texture. `browser.json`, `vng-secondary.png`. Page errors `[]`, shader errors `[]`.
- `git diff --check` — PASS.

These are control/layout, decoding and integration checks, not a claim of subjective listening approval, real-time frame-rate measurement, remote-app certification or completion of the missing media. No push, deployment, commit or branch change was performed. The same preview server on port 4189 serves the latest rebuilt Pages output.
