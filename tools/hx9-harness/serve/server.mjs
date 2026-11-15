/**
 * Offline stand-in for the production Cloudflare Pages origin.
 *
 * The published ORBITA root is ONE HTML file whose import map points at
 * esm.sh. The sandbox has no route to esm.sh, so this server rewrites, in
 * memory only, the CDN prefix to locally built ESM bundles that keep the exact
 * same externalisation graph (react / react-dom / three / fiber / postprocessing
 * each stay a single instance). The repository files are never modified.
 *
 * This is a measurement harness. It is NOT production-equivalent for network
 * timing: module fetches are local disk reads instead of a CDN round trip.
 * It IS production-equivalent for everything that matters to these
 * investigations: the same JS, the same scene graph, the same shader programs,
 * the same asset files, the same iframe/postMessage protocol, the same main
 * thread and the same WebGL driver path.
 */
import {createServer} from 'node:http'
import {createReadStream, existsSync, statSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {extname, join, resolve} from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')
const ESM = resolve(import.meta.dirname, '../localdeps/esm')
const PORT = Number(process.env.PORT || 4173)
const HOST = process.env.HOST || '0.0.0.0'

/** specifier -> local bundle, mirroring the CDN specifiers the HTML asks for */
const BUNDLES = {
  'react': 'react.js',
  'react/jsx-runtime': 'react-jsx.js',
  'react-dom': 'react-dom.js',
  'react-dom/client': 'react-dom-client.js',
  'three': 'three.js',
  'three/examples/jsm/utils/BufferGeometryUtils.js': 'three-buffergeometryutils.js',
  'three/examples/jsm/geometries/RoundedBoxGeometry.js': 'three-roundedboxgeometry.js',
  '@react-three/fiber': 'fiber.js',
  '@react-three/drei': 'drei.js',
  '@react-three/postprocessing': 'r3f-postprocessing.js',
  'postprocessing': 'postprocessing.js',
  'zustand': 'zustand.js',
  'clsx': 'clsx.js',
  'tailwind-merge': 'tailwind-merge.js',
}

/**
 * The published pages ask for versioned URLs, so map by prefix rather than by
 * exact string: `https://esm.sh/three@0.187.0/examples/jsm/...` must resolve
 * to the addon bundle, not to core three.
 */
function bundleFor(specUrl) {
  const path = specUrl
    .replace(/^https?:\/\/(?:esm\.sh|cdn\.esm\.sh|esm\.run)\//, '')
    .split('?')[0]
  if (path in BUNDLES) return BUNDLES[path]
  if (/^three@[^/]+\/examples\/jsm\/utils\/BufferGeometryUtils\.js$/.test(path)) return 'three-buffergeometryutils.js'
  if (/^three@[^/]+\/examples\/jsm\/geometries\/RoundedBoxGeometry\.js$/.test(path)) return 'three-roundedboxgeometry.js'
  if (/^three@[^/]+\//.test(path)) return 'three.js'
  const pkg = path.replace(/@[\d.]+(?=\/|$)/, '')
  if (pkg in BUNDLES) return BUNDLES[pkg]
  return null
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
}

/** Boot script in the island HTML builds its import map from `sources[].prefix`. */
const ISLAND_SOURCES = [
  `{"name":"local esm","prefix":"/__localcnd"}`,
]

function rewriteIsland(html) {
  // 1. Point the CDN fallback list at the local origin (all three entries).
  let out = html.replace(
    /const sources = \[[^\]]*\];/,
    `const sources = [${ISLAND_SOURCES.join(',')}];`,
  )
  // 2. The cockpit iframe carries its own static import map.
  out = out.replace(/<script type="importmap">([\s\S]*?)<\/script>/i, (all, json) => {
    let map
    try { map = JSON.parse(json) } catch { return all }
    for (const [key, value] of Object.entries(map.imports || {})) {
      if (typeof value !== 'string' || value.startsWith('data:')) continue
      const bundle = bundleFor(value)
      if (bundle) map.imports[key] = '/__localesm/' + bundle
    }
    // esm.sh resolves a package's internal imports itself; a static import map
    // has to spell every specifier out. The ship map only lists the entry
    // points it was built against, so add the two bare react-dom specifiers so
    // React DOM is a single instance instead of a second copy.
    for (const [key, bundle] of Object.entries({
      'react-dom': 'react-dom.js',
      'react-dom/client': 'react-dom-client.js',
    })) if (!map.imports[key]) map.imports[key] = '/__localesm/' + bundle
    return '<script type="importmap">' + JSON.stringify(map) + '</script>'
  })
  return out
}

/**
 * Deep package subpaths (`three/examples/jsm/.../Pass.js`) are shipped to the
 * browser as their own module by esm.sh. Do the same: strip the version, then
 * serve the file straight out of the island workspace's node_modules. Those
 * files import `three` as a bare specifier, which the import map resolves to
 * the single local three bundle, so instances stay unique.
 */
function packageFile(specUrl) {
  const path = specUrl
    .replace(/^https?:\/\/(?:esm\.sh|cdn\.esm\.sh|esm\.run)\//, '')
    .split('?')[0]
  // strip a version suffix from the package name only
  const m = path.match(/^(@[^/]+\/[^@/]+|[^@/]+)@([^/]+)(\/.*)?$/)
  if (!m) return null
  const [, name, , rest] = m
  if (!rest) return null
  const file = join(ROOT, 'source/node_modules', name, rest)
  if (!file.startsWith(join(ROOT, 'source/node_modules'))) return null
  return existsSync(file) ? file : null
}

function assetPath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0])
  const file = join(ROOT, clean === '/' ? 'index.html' : clean)
  if (!file.startsWith(ROOT)) return null
  return file
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname

  // CDN stand-in. `/__localcnd/<esm.sh specifier>` and `/__localesm/<bundle>`.
  if (path.startsWith('/__localcnd/') || path.startsWith('/__localesm/')) {
    // Deep package subpaths (three/examples/jsm/.../Pass.js) must be served as
    // their own module BEFORE the package-prefix rule can map them to core.
    const deep = packageFile('https://esm.sh/' + decodeURIComponent(
      path.replace(/^\/(?:__localcnd|__localesm)\//, '')))
    const wanted = deep ? null : (path.startsWith('/__localesm/')
      ? decodeURIComponent(path.slice('/__localesm/'.length))
      : bundleFor('https://esm.sh/' + decodeURIComponent(path.slice('/__localcnd/'.length))))
    if (deep) {
      res.writeHead(200, {
        'content-type': 'text/javascript; charset=utf-8',
        'cache-control': 'no-store',
      })
      createReadStream(deep).pipe(res)
      return
    }
    if (!wanted || !existsSync(join(ESM, wanted))) {
      res.writeHead(404, {'content-type': 'text/plain'})
      res.end('no local bundle for ' + path)
      return
    }
    const file = join(ESM, wanted)
    // Deliberately no long cache headers: each run should pay real parse cost.
    res.writeHead(200, {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-store',
    })
    createReadStream(file).pipe(res)
    return
  }

  if (path === '/__harness/env') {
    res.writeHead(200, {'content-type': 'application/json'})
    res.end(JSON.stringify({bundles: BUNDLES}))
    return
  }

  // fonts.googleapis.com is unreachable offline; answer with an empty sheet so
  // the page does not sit in a failed-request state.
  if (path === '/__fonts.css') {
    res.writeHead(200, {'content-type': 'text/css'})
    res.end('/* offline: no webfonts */')
    return
  }

  const file = assetPath(path)
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, {'content-type': 'text/plain'})
    res.end('404')
    return
  }

  const ext = extname(file)
  const isHtml = ext === '.html'
  if (isHtml) {
    let html = await readFile(file, 'utf8')
    // Keep the shipped file byte-faithful except for the two offline swaps.
    html = html.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"']*/g, '/__fonts.css')
    if (path === '/' || file.endsWith('/index.html')) html = rewriteIsland(html)
    res.writeHead(200, {
      'content-type': MIME['.html'],
      'cache-control': 'no-store',
    })
    res.end(html)
    return
  }
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'cache-control': 'no-store',
    'content-length': statSync(file).size,
  })
  createReadStream(file).pipe(res)
})

server.listen(PORT, HOST, () => {
  console.log(`[harness] ${HOST}:${PORT} serving ${ROOT}`)
})
