import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
const req=createRequire(import.meta.url)
const ts=req(process.env.MENNIVERSE_TEST_NODE_MODULES ? resolve(process.env.MENNIVERSE_TEST_NODE_MODULES,'typescript') : '../source/node_modules/typescript')
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const overlay=read('../source/src/ui/Overlay.tsx')
const pure=overlay.slice(overlay.indexOf('type IslandEntryLanguage ='),overlay.indexOf('type SpaceEntryCallbacks ='))
const out=ts.transpileModule(pure,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
const exports={}
Function('exports',out)(exports)
for(const [query,stored,expected] of [
  ['?for=editing&lang=en','vi','en'],['?lang=vi','en','vi'],['?lang=x','en','en'],['','en','en'],['',null,'vi'],
]) assert.equal(exports.resolveIslandEntryLanguage(query,stored),expected)
const html=read('../index.html'), tag='<script id="orbita-embedded-map" type="application/json">'
const start=html.indexOf(tag)+tag.length, modules=JSON.parse(html.slice(start,html.indexOf('</script>',start)))
const js=Buffer.from(modules['orbita/ui/Overlay'].split(',')[1],'base64').toString('utf8').replace(/\\u([0-9a-f]{4})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)))
for(const label of ['VÀO ĐẢO NGAY','ENTER THE ISLAND NOW','THỬ LẠI BẢN 3D','RETRY 3D','THỬ VÀO ĐẢO 3D','TRY THE 3D ISLAND','ĐANG DỰNG ĐẢO','PREPARING THE ISLAND'])
  assert.ok(js.includes(label),label)
assert.ok(js.includes('event.source !== frame.current?.contentWindow'))
assert.ok(js.includes('title: "Buồng lái HX—9"'), 'Keep the legacy LoadReport selector stable')
console.log('ISLAND_ENTRY_LOCALE_PASS')
