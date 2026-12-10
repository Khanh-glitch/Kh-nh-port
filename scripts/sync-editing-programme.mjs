// Compile only named, reviewed island modules. All other root HTML and
// embedded modules stay byte for byte as in the checked in page.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {dirname,relative,resolve} from 'node:path'
const root=resolve(import.meta.dirname,'..'), src=resolve(root,'source/src')
const depRoot=process.env.MENNIVERSE_TEST_NODE_MODULES
const require=createRequire(import.meta.url)
const ts=require(depRoot?resolve(depRoot,'typescript'):'../source/node_modules/typescript')
const indexPath=resolve(root,'index.html'), frozenPath=resolve(root,'tests/integration-original-modules.json')
const html=readFileSync(indexPath,'utf8'), tag='<script id="orbita-embedded-map" type="application/json">'
const begin=html.indexOf(tag), end=html.indexOf('</script>',begin+tag.length)
assert(begin>=0&&end>begin,'Original island map missing')
const map=JSON.parse(html.slice(begin+tag.length,end)), before={...map}
const frozen=JSON.parse(readFileSync(frozenPath,'utf8'))
const must=['scene/Cinema','scene/cinema/pickList','scene/cinema/editing-program']
const selectable=new Set([...must,'scene/cinema/ExteriorBanner','scene/Robot','scene/NativeGameShowcase','scene/ShowcaseWarmup','scene/Experience','scene/prewarm-materials','reality/RealityHost','content'])
const paths=new Set([...must,...process.argv.slice(2)])
assert([...paths].every(key=>selectable.has(key)), 'Unexpected island module request')
for(const key of paths)map['orbita/'+key]??='pending'
for(const name of paths){
 const id='orbita/'+name
 const path=resolve(src,name+(existsSync(resolve(src,name+'.tsx'))?'.tsx':'.ts'))
 const t=ts.transpileModule(readFileSync(path,'utf8'),{fileName:path,reportDiagnostics:true,
  compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}})
 assert(!t.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error),name+' TypeScript syntax')
 const js=t.outputText.replace(/(\bfrom\s*['"])(\.{1,2}\/[^'"]+)(['"])/g,(_,pre,spec,post)=>{
  const dep='orbita/'+relative(src,resolve(dirname(path),spec)).replaceAll('\\','/').replace(/\.(?:tsx?|jsx?)$/,'')
  assert(map[dep],name+' missing '+dep)
  return pre+dep+post
 })
 map[id]='data:text/javascript;base64,'+Buffer.from(js).toString('base64')
 if(name==='scene/cinema/editing-program'){
  assert(js.includes('const REVIEW_FILM_SOURCES = {};'),'Public registry must never embed local MP4s')
  writeFileSync(resolve(root,'assets/immersive/src/editing-program.js'),js)
 }
 if(id in frozen)frozen[id]=createHash('sha256').update(map[id]).digest('hex')
}
for(const [key,value] of Object.entries(before))if(!paths.has(key.slice(7)))assert.equal(map[key],value,key)
writeFileSync(indexPath,html.slice(0,begin+tag.length)+JSON.stringify(map)+html.slice(end))
writeFileSync(frozenPath,JSON.stringify(frozen,null,2)+'\n')
console.log('EDITING_STANDALONE_SYNCED',...paths)
