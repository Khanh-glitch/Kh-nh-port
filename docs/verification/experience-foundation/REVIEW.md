# Experience foundation — supersedes isolated PASS claims

This is an in-progress recovery of the whole portfolio, **not final acceptance**. The owner's rejection covers the experience from cockpit arrival through original projects and the island. Old test reports certify only their stated fixtures/builds, not this revised journey or an acceptable final portfolio.

## Connected causes, not independent symptoms

### Cockpit composition and navigation

Screen 01's original `mountRadialProfile` and its authored stylesheet had been replaced by `mountCreatorProfile`. The new screen was not an additive fix: it changed an invariant. The original radial profile, workflow/role rotors and their keyboard controls are restored. Selected-project dossier/photo improvements on Screen 03 remain.

Screen-attached close-up/back controls were compensating for a camera that framed glass but not the physical navigation. Three conditional return keys are now genuine bezel-mounted Three meshes (one for each close-up); only the current bezel's BA MÀN key appears. The fourteen original controls/actions and six touch controls remain. Camera fit includes the corresponding physical control geometry. This required a deferred getter: the reading-camera controller is created before the dashboard finishes importing, so passing its initial empty key array silently excluded every key.

The guide now focuses the actual chosen display and highlights its real projected bounds as well as matching physical controls. Its own camera transition no longer dismisses it. Guide selection stays stable rather than disappearing on pointer leave. This is a functional improvement, **not a claim the guide's visual/interaction design is final**. Mobile/landscape re-review after these camera changes remains necessary.

### Interaction ownership

Locked clicks previously reused the prior frame's hover. Keyboard interaction preferred a dossier over a button's explicit callback. Broad dossier volumes could win in front of small controls. Hidden ancestors and stale world transforms were not excluded/refreshed consistently.

Player refreshes the scene on the actual press. `InteractionPicker` excludes hidden ancestors, orders genuine controls by distance (priority only within a 4cm coplanar band), and tests rendered opaque meshes as barriers. Transparent glass does not block. Broad invisible dossier volumes are fallback affordances, not opaque surfaces. Unit fixtures cover these rules; the actual original FOH E/click regression also passes. **Full-island/cinema occlusion walkthrough is still open.**

Product Lab mounts only the selected app and releases it on deselection. All five covers are exact repository files stored in portfolio Git, with commit/blob/SHA256 provenance in `../product-activation/covers.json`. Idle glass uses a shared intentionally blurred cover/PLAY component. Cinema's pending-play surface uses that visual language too.

The exact original RIPPLE `dist/index.html` is now delivered same-origin (not rewritten/recreated). Its required notices/licenses are preserved; provenance is in `../product-activation/ripple-build.json`. The real Player ray's intersection is converted to normalized screen coordinates, then dispatched as DOM pointer/mouse events inside that same-origin document. `ripple-crosshair.json` proves locked E opens original Play, starts Dive in, and reaches the original gameplay canvas without granting native cursor input. It does **not** prove all mechanics, drag/hold, scoring, or game completion. Synthetic events remain synthetic, and cannot satisfy trusted-event-only APIs.

**The other four remote apps remain unresolved for inside-game crosshair input.** Available owner repositories contain showcase/media, not their runnable sources. Repository inventory was checked; no alternate full game repositories were found. Browsers prohibit DOM access across their origins; the existing native-cursor fallback is retained as a fallback only, explicitly not counted as a solution. No claim is made that an unacknowledged postMessage protocol controls them. Crosshair opening the portfolio PLAY cover and input inside a running game are separate acceptance steps.

### Voice timing and browser policy

The owner rejected mandatory opt-in. Voice now defaults ON (unless a visitor previously saved OFF), unlocks its own queue immediately, and attempts real audio at cockpit entrance without waiting for a click. The toggle is on/off, not a required enable gate. Actual `NotAllowedError` retains the welcome cue without burning its TTL. Only after such a denial does an ordinary permitted pointer/key gesture retry; welcome still precedes controls/readiness.

`../product-activation/voice-autoplay.json` records actual HTMLAudioElement results under two explicit browser policies: permissive policy plays with no activation; restrictive policy really denies with NotAllowedError, then ordinary Shift resumes the same welcome. This distinguishes an app requirement from browser enforcement. It cannot promise audible autoplay on every browser; no bypass is claimed. The real cockpit harness also records a welcome playback attempt before sending any keyboard/pointer input. Its automation evaluations can themselves confer browser activation, so that harness is **not** policy-free autoplay proof.

FFmpeg silence detection found no initial >=150ms silent run at -45dB in welcome-aboard or cockpit-controls; no speech was trimmed or regenerated.

### Discovery and image delivery

The previous round-robin tail kept changing discipline before visitors could develop a sense of a capability. Four/five selected opening works are followed by sustained capability chapters; the no-evidence BigBass entry closes the catalogue instead of appearing in the editing opener. Audience identity comes from the real query, not a heuristic based on whichever project happens to be first. This is an editorial draft based on available work, not an invented assertion of impact/quality. **Further catalogue curation is paused for owner review.**

Selected README images use eager asynchronous loading at the dossier mount boundary, rather than relying on native viewport lazy loading through matrix3d/overflow glass. This does not preload the entire catalogue in the cockpit. Full cold-navigation image failures, retries and decoding/GPU residency across every exhibit still need a journey audit.

### Media and VNG

Que Qua Quao's two actual supplied screenshots and complete local H264/AAC derivative are on the original right exterior triplet. Browser decoding advances to 0.459s; dimensions 576×1024; duration 105.604s. Original HEVC and the two screenshots are retained with hashes.

The VNG Drive iframe experiment is removed from source and the embedded module graph. It is **not** an autoplay solution. Both original VNG video downloads remain unresolved (134,928,280 and 336,258,250 bytes; connector cap 104,857,600; direct network failed). No sharing permissions were changed and no compression/resend task was assigned to the owner. The original native main photo reel is retained instead of replacing working imagery with a false play button or a giant unavailable-video card. The separately imported twelve-JPEG ultrawide carousel remains. Native VNG video delivery is open work.

## Evidence with deliberately narrow claims

- `browser.json`, `original-profile-focused.png`, `physical-return.png`: actual production cockpit and geometry. Real physical key click opens the original radial; real BA MÀN raycast returns to triad. Guide-driven camera focus remains active. Voice stays default-on during navigation; welcome playback is attempted before test-sent input. Fourteen original keys. Page errors `[]`.
- `island-input.json`: real delivered Player, Hit and original FOH geometry with an overlapping broad dossier target. Actual native E and pointer click each invoke PLAY, not the dossier. Page errors `[]`. A component-level interaction regression, not a whole-island performance pass.
- `product-input.json`: actual Player and Products with a **cross-origin fixture**, not a production-game certification. Zero idle iframes; one after selection; real pointer input reaches the projected iframe after explicit grant; visible release returns to zero. Page errors `[]`.
- `../product-activation/ripple-crosshair.json`, `ripple-play-cover.png`, `ripple-crosshair-played.png`: exact local RIPPLE build, real locked Player E input; scoped as above, not all-games acceptance.
- `../product-activation/voice-autoplay.json`: real audio, explicit allowed/blocked policies and retained-cue recovery.
- `que-video-decode.json`: native browser decoder actually plays the complete local derivative, not an iframe-load event.
- Source TypeScript, voice sequence tests, catalogue chapter tests, relevant projection/profile/media/integration contracts are checked separately. They do not establish artistic quality or device frame rate.

## Open before this can be called finished

The full cold-entry journey still needs to be exercised on desktop and touch: default-on welcome/browser-policy recovery/guide, each selected opening work, close-up/back, island arrival, cinema playback under lock, FOH screen/show selection, production game builds, contacts and return paths. Whole-island CPU/GPU/frame pacing and post-interaction resource residency have not been measured on the user's device. The guide still needs visual refinement/review in that journey. Native VNG clips are not integrated. Do not rebrand these remaining gaps as a final PASS.

Latest output is rebuilt into the existing port-4189 preview. No deployment, push, commit, merge or branch switch.
