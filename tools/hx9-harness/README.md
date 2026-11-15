# ORBITA lifecycle harness

Measurement rig for the loading / initialisation / handoff system. It exists so
changes to the entry journey are decided by numbers from the *real* published
build, not by bundle size or by how a single screenshot looks.

## Why it exists

The sandbox has no route to `esm.sh`, `fonts.googleapis.com` or the Cloudflare
deployment. The published `index.html` is one file whose import map points at
`esm.sh`, so offline it fails before React even mounts. This harness serves the
repository exactly as Cloudflare Pages does, with two in-memory substitutions:

* `esm.sh` specifiers → locally built ESM stand-ins with the same
  externalisation graph (one React, one three instance),
* `fonts.googleapis.com` → an empty stylesheet.

`serve/server.mjs` never writes to the repository; the rewrite happens in the
HTTP response only.

The bundled Chromium (`@sparticuz/chromium`) needs `libnss3`, which Debian does
not ship. `chromium.mjs` unpacks the package's own `al2023.tar.br` into a temp
directory and points `LD_LIBRARY_PATH` at it, so no `apt` is required.

## Fidelity limits — read before quoting a number

* GPU is **SwiftShader** (software). Shader compilation and draw cost are not
  production numbers. What *is* faithful: which work lands on the main thread,
  in what order, on which frame, how long it blocks the event loop, how many
  programs are created, how many bytes are decoded, and whether the readiness
  protocol can deadlock.
* Module fetches are local disk reads, so cold-network timing is optimistic.
  Use the *ordering* and the *synchronous main-thread cost*, not the wall clock.
* Audio is `--mute-audio`; the `AudioContext` graph and decode cost are real.

## Use

```bash
cd tools/hx9-harness
npm install
node localdeps/build-deps.mjs      # build the CDN stand-ins
node localdeps/build-jsx.mjs       # jsx-runtime facade over react
node serve/server.mjs &            # production-shaped origin on :4173

node measure.mjs  --out=entry.json  # entry → assembly → engage → island
node hex-measure.mjs --out=hex.json # first HEX activation
```

Artifacts land in `evidence/` (JSON) and `evidence/shots/` (PNG). Both are
ignored by git: they are per-run observations, not source.
