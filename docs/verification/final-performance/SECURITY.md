# Non-obstructive publication hardening

Scope: static portfolio artifact and its three npm workspaces. This is not a penetration test, an attack-proof guarantee or a production-host configuration audit. No production deployment/WAF settings were changed.

## Shipped controls

`build-pages.mjs` emits these response headers through Cloudflare Pages `_headers`:

- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Content-Security-Policy: base-uri 'self'; object-src 'none'; form-action 'self'; script-src-attr 'none'`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()`.

These prevent foreign base-URL substitution, object/plugin embedding, foreign form submission and HTML string event-handler execution, and disable unused sensitive device capabilities. The one existing inline fallback retry attribute was replaced with a normal event listener, including in its authoring generator. Ordinary JavaScript event listeners/property handlers remain functional.

There is deliberately no untested default-src/script-src/frame-src/connect-src allowlist, COEP/CORP or frame-ancestors restriction. The site relies on embedded module maps, data/blob modules, workers, third-party videos and remote games; the preview also embeds the site cross-origin. A broad policy without migration/testing would obstruct these. Consequently this is a limited CSP, not comprehensive XSS prevention. Existing README element/protocol/media validation and frame origin+source message checks remain in place.

The public artifact validator fails a build containing source maps, TS/TSX/JSX files, .env variants, Git/SSH/dependency directories, common credential/config files, private-key formats or symlinks. It does not remove public README JSON, actual browser JS, media, CV/PDF, artwork, source attribution, license notices or project links. This is a publication guard, not a general secret scanner capable of recognizing arbitrary secrets inside JavaScript/JSON.

## Dependency audit

Targeted, compatible fixes only; no `npm audit fix --force`:

- `source`: cross-spawn 7.0.6 → 7.1.2 in the lockfile. It is pulled in by drei's build tooling; its Windows command-spawning advisory is not evidence of a remotely exploitable browser scene.
- `source` and legacy `source/immersive`: Vite 7.3.2 → 7.3.8, with allowed esbuild 0.28.2. The advisories concerned development-server/editor/file handling; the preview serves a static artifact, not a public Vite development server.
- Full npm audits after these changes reported zero known advisories for `source`, `source/immersive`, and unchanged `portfolio-lite`, against the registry database at verification time. This does not prove that the dependencies have no undiscovered vulnerabilities. Audit summary is in audit.json.
- The island source Vite build with 7.3.8 and TypeScript check passed. The public deployment remains the reviewed standalone/HX9 Pages build, not the independently generated Vite output.

## Browser check

`final-security-review.cjs` applied the generated header values to a real-current RIPPLE Vietnamese reader. Confirmed:

- all 28 image nodes, four native disclosures, original safe external links and current Vietnamese prose render;
- an ordinary event-listener button works;
- injected HTML event attribute, foreign base and object source are blocked by the corresponding CSP directives;
- text remains selectable and context-menu events are not prevented;
- no page errors.

See security-browser.json. The full journey check also applies the same headers to the actual local production root and cockpit documents. Python's simple preview server itself does not interpret `_headers`; browser route instrumentation is used to exercise those headers. Only deployment to Pages will cause the host to enforce the generated file, and that deployment has not been performed here.

## Honest limits and operational next steps

Anything a browser must execute or display is recoverable by its visitor. A public Git repository is also directly clonable. Obfuscation, right-click bans, DevTools traps, keyboard blocking, CORS or a Content Security Policy cannot prevent copying public client code. This update deliberately does none of that and does not encrypt or misrepresent the client as private.

Truly private credentials or proprietary server logic must stay behind a server/API with authentication and authorization. The current portfolio has no such new backend. DDoS, bot/rate limiting and abuse controls belong at the hosting/edge layer; adding them requires a separate hosting review, not changes that challenge or block legitimate readers. An enforcing script policy with hashes/nonces would also require migrating the dynamic import-map bootstrap and worker paths first. Public information and the owner's original project navigation remain accessible.
