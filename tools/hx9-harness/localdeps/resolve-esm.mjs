/** Resolve a package's browser ESM entry without Node's `require` condition. */
import {readFileSync, existsSync} from 'node:fs'
import {join} from 'node:path'

export function pkgDir(workdir, spec) {
  const parts = spec.split('/')
  const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
  const sub = spec.slice(name.length + 1)
  return {name, sub, dir: join(workdir, 'node_modules', name)}
}

export function esmEntry(workdir, spec) {
  const {sub, dir} = pkgDir(workdir, spec)
  if (sub) {
    const direct = join(dir, sub)
    for (const file of [direct, direct + '.js', join(direct, 'index.js')])
      if (existsSync(file)) return file
    throw new Error('subpath not found: ' + spec)
  }
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const pick = v => {
    if (typeof v === 'string') return v
    if (!v || typeof v !== 'object') return null
    for (const key of ['browser', 'import', 'module', 'default'])
      if (v[key]) return pick(v[key])
    return null
  }
  const fromExports = pick(pkg.exports?.['.'])
  const rel = fromExports || pkg.module || pkg.main
  if (!rel) throw new Error('no ESM entry: ' + spec)
  const file = join(dir, rel)
  if (!existsSync(file)) throw new Error('missing entry file: ' + file)
  return file
}
