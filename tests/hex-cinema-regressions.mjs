import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(new URL('../source/package.json',import.meta.url))
const ts=require('typescript')
function load(path){
 const out={}
 new Function('require','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(require,out)
 return out
}
const {projectorAction,screenPlan}=load('source/src/scene/cinema/screenPlan.ts')
for(let film=0;film<8;film++)for(const seated of [true,false])for(const chooser of [true,false])for(const aim of [-1,0,7]){
 assert.equal(projectorAction(film,seated,chooser,aim),'resume','Clicking ANY running/buffering film must never select another clip')
}
for(let i=0;i<8;i++)assert.equal(projectorAction(null,true,true,i),'pick')
assert.equal(projectorAction(null,true,true,-1),'none')
assert.equal(projectorAction(null,false,false,-1),'sit')
for(const facing of [true,false]){
 const base={realityPhase:'idle',filmIndex:null,filmSrc:false,filmReady:false,seated:false,chooser:false,near:false,sincePaint:Infinity,facing}
 assert.equal(screenPlan(base).redraw,false,'Distant cinema does no hidden canvas repaint work')
 assert.equal(screenPlan({...base,filmIndex:1,filmSrc:true,near:true}).mode,'loading','No fake reel while a real video buffers')
}
const {frontThreshold,frontReached,RW}=load('source/src/reality/mask.ts')
for(const front of [0,1,40,90,180,330])for(const dist of [0,20,100,250])for(const y of [-10,0,30,100]){
 RW.uRW.value.x=front
 const old=front-dist-9-Math.max(y,0)*.55
 assert.ok(Math.abs(frontReached(dist,y)-old)<1e-10,'Cached CPU bounds must match the original conservative sweep')
 assert.ok(Math.abs(front-frontThreshold(dist,y)-old)<1e-10)
}
const experience=readFileSync('source/src/scene/Experience.tsx','utf8')
assert.doesNotMatch(experience,/campusUp|visible=\{!campus/,'Never hide the old exhibit parent at the first sweep frame')
const host=readFileSync('source/src/reality/RealityHost.tsx','utf8')
assert.match(host,/const x = rt.front - m.sweptAt!/,'Only fully swept old bounds may leave the draw list')
assert.match(host,/m.centerAt=frontThreshold\(dxz,m.c.y\)/,'Bounds are cached during the cooperative snapshot, not recomputed during the sweep')
assert.doesNotMatch(host.slice(host.indexOf('// --- 6.'),host.indexOf('// --- 7.')),/Math.hypot\(/,'No per-object square roots on the sweep hot path')
const cinema=readFileSync('source/src/scene/Cinema.tsx','utf8')
assert.doesNotMatch(cinema,/ambientFilm|startScore\(|\bnext\(\)/,'No synthetic film/score or implicit channel skipping')
assert.match(cinema,/const action=projectorAction\(projectFilm,seat.seated,seat.chooser,aimRow.current\)/)
assert.match(cinema,/frame.allow = 'autoplay; fullscreen'/,'External originals get autoplay permission, not a fake replacement')
assert.match(cinema,/NotAllowedError[\s\S]*Retain this exact selection/,'A browser autoplay denial cannot replace the selected film')
assert.match(cinema,/screenKey !== st.screenKey/)
console.log('HEX_CINEMA_REGRESSIONS_PASS: progressive parent visibility, identical bounds, 96 playback actions, no fake film, no offscreen canvas churn')
