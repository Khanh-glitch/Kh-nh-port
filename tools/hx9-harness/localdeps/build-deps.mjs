/**
 * Build local ESM stand-ins for the production CDN specifiers so the real
 * published index.html + assets/immersive/index.html can run offline in
 * Chromium without esm.sh.
 *
 * esm.sh serves each package as true browser ESM with its externals left as
 * bare specifiers for the page's import map, so there is exactly one React and
 * one three instance. This reproduces that shape:
 *   · ESM packages (three, fiber, drei, postprocessing) are re-exported from
 *     their own browser ESM build;
 *   · CJS packages (react, react-dom, zustand, clsx, tailwind-merge) get an
 *     explicit export-name facade, because a browser cannot execute CJS and an
 *     auto-generated `__toESM` wrapper hides the named exports.
 */
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync, writeFileSync, rmSync, existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {esmEntry} from './resolve-esm.mjs'

const here = import.meta.dirname
const workdir = resolve(here, '../../../source')
const out = resolve(here, 'esm')
mkdirSync(out, {recursive: true})
const require = createRequire(resolve(workdir, 'package.json'))
const entryDir = resolve(workdir, '.harness-entries')
rmSync(entryDir, {recursive: true, force: true})
mkdirSync(entryDir, {recursive: true})

const ESM = new Set(['three', '@react-three/fiber', '@react-three/drei', 'postprocessing',
  '@react-three/postprocessing', 'three/examples/jsm/utils/BufferGeometryUtils.js',
  'three/examples/jsm/geometries/RoundedBoxGeometry.js'])

/**
 * CommonJS packages call `require('react')`. esbuild cannot turn that into an
 * ESM import of an *external* module, so redirect those requests to a tiny ESM
 * shim that re-exports the single external instance by name. The shim is
 * bundled, the dependency stays external: one React, one three.
 */
const shimPlugin = name => ({
  name: 'external-shim-' + name,
  setup(build) {
    const filter = new RegExp('^' + name.replace(/[/]/g, '\\/') + '$')
    build.onResolve({filter}, async args => {
      if (args.importer.endsWith('.shim.mjs')) return {path: name, external: true}
      const file = resolve(entryDir, name.replace(/\W/g, '_') + '.shim.mjs')
      writeFileSync(file, [
        `export * from ${JSON.stringify(name)};`,
        `import * as __all from ${JSON.stringify(name)};`,
        'export default __all;',
      ].join('\n'))
      return {path: file}
    })
  },
})

/** Explicit named-export facade for a CommonJS package. */
function cjsFacade(file) {
  const mod = require(file)
  const names = Object.keys(mod).filter(n => /^[A-Za-z_$][\w$]*$/.test(n))
  return [
    `import __ns from ${JSON.stringify(file)};`,
    'const __m = (__ns && __ns.__esModule) ? __ns : Object.assign({}, __ns);',
    ...names.map(n => `export const ${n} = __ns.${n};`),
    'export default __ns;',
  ].join('\n')
}

const specs = [
  ['three', 'three', []],
  ['react', 'react', []],
  ['react-dom', 'react-dom', ['react']],
  ['react-dom-client', 'react-dom/client', ['react', 'react-dom']],
  ['fiber', '@react-three/fiber', ['react', 'react-dom', 'three', 'react/jsx-runtime']],
  ['drei', '@react-three/drei', ['react', 'react-dom', 'three', '@react-three/fiber', 'react/jsx-runtime']],
  ['postprocessing', 'postprocessing', ['three']],
  ['r3f-postprocessing', '@react-three/postprocessing',
    ['react', 'react-dom', 'three', '@react-three/fiber', 'postprocessing', 'react/jsx-runtime']],
  ['zustand', 'zustand', ['react']],
  ['clsx', 'clsx', []],
  ['tailwind-merge', 'tailwind-merge', []],
  ['three-buffergeometryutils', 'three/examples/jsm/utils/BufferGeometryUtils.js', ['three']],
  ['three-roundedboxgeometry', 'three/examples/jsm/geometries/RoundedBoxGeometry.js', ['three']],
]

const built = []
for (const [name, spec, external] of specs) {
  // Node's require condition resolves `three` to three.cjs; ask the package
  // manifest for the browser ESM entry instead, exactly like a bundler would.
  const file = ESM.has(spec) ? esmEntry(workdir, spec) : require.resolve(spec)
  if (!existsSync(file)) throw new Error('cannot resolve ' + spec)
  const entry = resolve(entryDir, name + '.js')
  writeFileSync(entry, ESM.has(spec)
    ? `export * from ${JSON.stringify(file)};\nimport * as __ns from ${JSON.stringify(file)};\nexport default __ns.default ?? __ns;\n`
    : cjsFacade(file))
  await build({
    entryPoints: [entry],
    outfile: resolve(out, name + '.js'),
    bundle: true, format: 'esm', target: 'es2022',
    absWorkingDir: workdir, platform: 'browser',
    mainFields: ['browser', 'module', 'main'],
    conditions: ['import', 'module', 'browser'],
    jsx: 'automatic', minify: false, legalComments: 'none', logLevel: 'error',
    external, define: {'process.env.NODE_ENV': '"production"'},
    plugins: external.filter(e => /^(react|react-dom)$/.test(e)).map(shimPlugin),
    banner: {js: '/* local esm.sh stand-in — tools/hx9-harness/localdeps */'},
  })
  built.push(name)
}
rmSync(entryDir, {recursive: true, force: true})
writeFileSync(resolve(out, 'index.json'), JSON.stringify({built}, null, 2) + '\n')
console.log('local esm stand-ins:', built.join(', '))
