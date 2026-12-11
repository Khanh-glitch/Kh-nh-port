import assert from 'node:assert/strict'
import {test} from 'node:test'
import {assertPhysicalDisplays} from '../scripts/physical-display-audit.mjs'

const valid = () => ['2','0','3'].map((screen,i) => ({
  screen, visible:true, transform:'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)',
  quad:[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}],
  text:["LÊ QUỐC KHÁNH · Creator profile and consolidated university facts", "Heroes Assemble · selected project with real project preview controls", "Original README · complete project evidence and contributions"][i],
  profileFacts:i===0?'University · Major · GPA · Graduated':'',
  selectedProject:i===1?'heroes-assemble':null,
  readme:i===2?'Original project README content. '.repeat(8):'',
}))
test('current physical panels pass, without legacy mirror labels',()=>assertPhysicalDisplays(valid(),'fixture'))
for(const [name,change] of [
  ['hidden panel',d=>{d[0].visible=false}],
  ['missing panel',d=>{d.pop()}],
  ['unprojected DOM',d=>{d[1].transform=''}],
  ['missing glass corners',d=>{d[1].quad=null}],
  ['invalid glass corners',d=>{d[1].quad[0].x=NaN}],
  ['empty profile',d=>{d[0].text=''}],
  ['missing education',d=>{d[0].profileFacts=''}],
  ['wrong project',d=>{d[1].selectedProject='other'}],
  ['unloaded README',d=>{d[2].readme=''}],
])test(`rejects ${name}`,()=>{const d=valid();change(d);assert.throws(()=>assertPhysicalDisplays(d,'fixture'))})
