# MENNIVERSE · Local cockpit review

This opens the actual cockpit and quick layout, using approved gameplay masters from disk at their original quality. It does not publish anything. The regular Heroes project plays the full uncut duel; the cinematic recruiter link still plays its separate cut.

1. Run the separately owned, **loopback-only** APEX test fixture on port **4219**. It must answer the app root with the portfolio-duel query; do not point the launcher at the public site or embed a private source folder.
2. From this checkout, refresh the ordinary standalone production build with node scripts/build-pages.mjs when its UI changes. The video masters remain **outside** dist-pages; they are never copied into it.
3. Run the local review adapter from the same checkout:

    node scripts/serve-cockpit-review.mjs --heroes "ABSOLUTE_PATH_TO_APPROVED_HEROES_MASTER.mp4" --ragnarok "ABSOLUTE_PATH_TO_APPROVED_RAGNAROK_MASTER.mp4" --ragnarok-sha VERIFIED_SHA256 --ragnarok-seconds VERIFIED_DURATION

### APEX fixture on the review computer

Check http://127.0.0.1:4219/healthz first. If it already responds, leave its existing process alone. If not, start the independent fixture in a separate PowerShell terminal and leave that terminal open:

    Set-Location -LiteralPath (Join-Path $env:USERPROFILE 'Documents/Codex/2026-12-10/apex-portfolio-duel-preview')
    $env:NODE_USE_ENV_PROXY = '1'
    node preview.cjs

With the current filming pause, the exact cockpit launch in its own checkout is:

    $media = Join-Path $env:USERPROFILE 'Documents/Codex/2026-12-10/menniverse-deck-media'
    node scripts/serve-cockpit-review.mjs --heroes (Join-Path $media 'heroes-quan-vu-lu-bo-native-full-match.mp4') --ragnarok-paused

The server prints its exact local links, starts on 127.0.0.1:4189 by default and accepts an optional --port. While Ragnarok filming is paused, start with --ragnarok-paused instead of the three Ragnarok media arguments. The project and signed dossier stay visible, and the center explains why video is not available. The older clip is never substituted.

- /?project=heroes-assemble: regular full Quan Vũ vs Lữ Bố gameplay
- /?project=ragnarok-the-last-island: approved gameplay journey when provided; dossier only while paused
- /?project=apex-chaos: local real Start → Newbot vs Hunter
- /?for=vng: official playable RIPPLE; /?for=short: RIPPLE 30-second spot
- /?for=cinematic: Heroes Assemble cinematic; /?for=video, /?for=live, /?for=music: discipline-specific entry projects
- /__review/manifest.json: verified byte counts, durations and asset hashes, not filesystem paths

Use the normal “Mở nhanh bản 2D” link for the quick/mobile layout; project choices and evidence match the 3D cockpit. node tests/cockpit-review-local.mjs 4189 --paused checks the current review. Omit --paused after replacing the three launch arguments with the verified Ragnarok master, its SHA and duration; this does not require a redesign or another build. Production asset sizes and public module privacy are checked separately. Do not publish or tunnel the local review adapter.
