# MENNIVERSE screen editorial review

This review preserves the original HX-9 cockpit geometry, materials, deck fitting, camera composition/timing, and native navigation/picking. It edits only the three project displays and their associated accessible catalogue, media and dossier interfaces.

- Left: maker identity followed by the distinct project jacket. RIPPLE uses the exact artwork from its official README; APEX and Ragnarok use the existing public showcase images. The Heroes jacket uses a distinct frame from the approved cinematic, not the fight being played in the centre.
- Centre: play/watch first, with one concise title and a visible action. Full Heroes footage stays 16:9, with no fake cuts or replacement. APEX runs its native start-to-duel route only in the authorized local reviewer fixture.
- Right: a concise part played and one design/production contribution; the complete curated project README opens in a readable modal. Every original bezel overlay reaches the same 22 projects, with keyboard focus restored on close.

## Verify and preview

Baseline: live-source commit 535b79fa2dbe6563319bbb231259e2b84c78639c. Camera poses, dock FOV, timing functions, source scene, six GLBs, canvas resolutions, guide placement, and glass raycast routines are compared. The only edit in the reading-view module lets an open project dialog consume Escape before the original flight controls.

On Windows use LF in the clean checkout for the existing source-fingerprint gate. Run:

```powershell
node tests/hx9-screen-only.mjs
node tests/recruiter-deck-contract.mjs
node scripts/build-pages.mjs
node scripts/serve-cockpit-review.mjs --port 4192 --heroes "<absolute-path-to-pinned-full-match.mp4>" --ragnarok-paused
node tests/cockpit-review-local.mjs 4192 --paused
```

The reviewer launcher requires the separately owned loopback-only APEX native fixture at 4219. It does not publish it. Ragnarok keeps its public cover and dossier while video is paused; the old clip is not served as a substitute.
