// Small self-hosted adapter for Troika's WebGL text mesh; use the same Three
// instance as HX-9 via its import map. Rebuild after dependency updates.
import { createRequire } from 'node:module'
const require = createRequire(new URL('../source/package.json', import.meta.url))
const esbuild = require('esbuild')
await esbuild.build({
  stdin: { contents: "export { Text } from 'troika-three-text'", resolveDir: new URL('../source/', import.meta.url).pathname },
  bundle: true, format: 'esm', platform: 'browser', target: 'es2022', external: ['three'], minify: true,
  outfile: new URL('../assets/immersive/src/hx9-text.js', import.meta.url).pathname,
  legalComments: 'eof',
})
