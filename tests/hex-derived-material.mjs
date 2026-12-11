// Real Three + Troika callbacks, not source-string matching. No WebGL needed.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const require=createRequire(new URL('../source/package.json',import.meta.url))
const ts=require('typescript'), THREE=require('three'), {Text}=require('troika-three-text')
const source=readFileSync('source/src/reality/mask.ts','utf8')
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const exports={}
new Function('require','exports',js)(require,exports)
const {patchOld,patchNew,RW}=exports
function compile(material) {
  let assignments=0
  const shader=new Proxy({
    vertexShader:THREE.ShaderLib.basic.vertexShader,
    fragmentShader:THREE.ShaderLib.basic.fragmentShader,
    uniforms:THREE.UniformsUtils.clone(THREE.ShaderLib.basic.uniforms),
  },{set(target,key,value){
    // The broken accessor wrapper repeatedly upgrades its own output and
    // exhausts V8. Fail early instead of letting the regression OOM the tests.
    if(key==='vertexShader'||key==='fragmentShader')assert.ok(++assignments<=4,'Recursive Troika shader upgrade')
    target[key]=value;return true
  }})
  material.onBeforeCompile(shader,{})
  assert.equal(shader.uniforms.uRW,RW.uRW,'Text still participates in the exact HEX mask')
  assert.match(shader.vertexShader,/troika/)
  assert.equal(shader.vertexShader.split('uniform vec4 uRW;').length-1,1,'HEX inserted once')
  return [shader.vertexShader,shader.fragmentShader,material.customProgramCacheKey()]
}
for(const outline of [0,.006]){
  const text=new Text();text.outlineWidth=outline
  const materials=Array.isArray(text.material)?text.material:[text.material]
  const hooks=materials.map(m=>m.onBeforeCompile)
  patchOld(text.material)
  const first=materials.map(compile)
  for(let i=0;i<100;i++){
    patchOld(text.material)
    materials.forEach((m,j)=>{
      assert.equal(m.onBeforeCompile,hooks[j],'Never replace a derived-material accessor callback')
      assert.deepEqual(compile(m),first[j],'Shader strings/cache keys must not grow between passes')
    })
  }
  assert.ok(first.every(([vs,fs,key])=>vs.length<50000&&fs.length<50000&&key.length<256))
  text.dispose()
}
const text=new Text()
patchNew(text.material,{growLen:22,wind:.08})
compile(text.material)
text.dispose()
console.log('HEX_DERIVED_MATERIAL_PASS: real outlined/fill/new Troika passes, stable GLSL and cache keys across 100 repeats')
