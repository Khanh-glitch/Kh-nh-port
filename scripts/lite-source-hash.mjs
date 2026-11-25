import {createHash} from 'node:crypto'
import {readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
// The checked-in web asset must match editable source, even on deploys that do
// not install this independent Vite project's dependencies.
export function liteSourceHash() {
  const root = fileURLToPath(new URL('../portfolio-lite/', import.meta.url))
  const files = ['index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts']
  const walk = dir => { for (const e of readdirSync(join(root,dir),{withFileTypes:true})) {
    const p = join(dir,e.name)
    if (e.isDirectory()) walk(p); else if (e.isFile()) files.push(p)
  }}
  walk('src'); walk('public')
  const hash=createHash('sha256')
  for (const file of files.sort()) { hash.update(file.replaceAll('\\','/')+'\0'); hash.update(readFileSync(join(root,file))); hash.update('\0') }
  return hash.digest('hex')
}
