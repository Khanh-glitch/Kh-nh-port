import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const require=createRequire(import.meta.url), esbuild=require('../source/node_modules/esbuild')
const dir=mkdtempSync(join(tmpdir(),'hx9-cinema-'))
try {
 // Both halves are pure maths, so the whole sitting story can be checked
 // without a browser: the seats the room paints, and the rows the screen shows.
 const files={}
 for (const [name,entry] of Object.entries({
  layout:'source/src/layout.ts',
  seats:'source/src/scene/cinema/seats.ts',
  picker:'source/src/scene/cinema/pickList.ts',
 })) {
  files[name]=join(dir,name+'.mjs')
  await esbuild.build({entryPoints:[entry],outfile:files[name],bundle:true,format:'esm',banner:{js:''}})
 }
 const F=(n)=>import('file://'+files[n])
 const {EXHIBITS}=await F('layout')
 const {SEATS,DEFAULT_SEAT,SCREEN_LOCAL,SCREEN_HALF_W,SCREEN_HALF_H,SEAT_EYE_ABOVE_TIER}=await F('seats')
 // The room is a rotated group; seats speak the room's own space, the camera
 // speaks world space. Both must agree about where the picture hangs.
 const ex=EXHIBITS.cinema, cy=Math.cos(ex.rotY), sy=Math.sin(ex.rotY)
 const toWorld=([x,,z])=>[ex.x+x*cy+z*sy, ex.z-x*sy+z*cy]
 const screenWorld=toWorld(SCREEN_LOCAL)

 // ── the bank ───────────────────────────────────────────────────────────────
 assert.equal(SEATS.length,12,'twelve cushions, one per seat')
 assert.equal(new Set(SEATS.map(s=>s.local.join(','))).size,12,'every seat is its own place')
 assert.equal(SEATS[DEFAULT_SEAT].side,1,'the old seat is still the default one')
 for (const seat of SEATS){
  const [,eyeY]=seat.local
  assert.ok(Math.abs(eyeY-(0.1+ (seat.row===1?0.12:seat.row===2?0.24:0) + SEAT_EYE_ABOVE_TIER))<1e-9,'eye sits on its own tier')
  // Looking along the seat's heading must land on the middle of the picture.
  const seatWorld=toWorld(seat.local)
  const wx=-Math.sin(seat.yaw), wz=-Math.cos(seat.yaw)
  const len=Math.hypot(screenWorld[0]-seatWorld[0],screenWorld[1]-seatWorld[1])
  const want=[(screenWorld[0]-seatWorld[0])/len,(screenWorld[1]-seatWorld[1])/len]
  assert.ok(Math.abs(wx-want[0])<1e-6&&Math.abs(wz-want[1])<1e-6,'heading points at the screen')
  assert.ok(Math.abs(seat.pitch-Math.atan2(SCREEN_LOCAL[1]-eyeY,len))<1e-9,'pitch points at the screen')
  // Standing up must put the visitor in the aisle beside the row, never inside
  // the bank and never on the floor of another row.
  assert.ok(Math.abs(seat.aisle[2]-seat.local[2])<1e-9,'aisle is level with the row')
  assert.ok(Math.abs(seat.aisle[0])<Math.min(...SEATS.map(s=>Math.abs(s.local[0]))),'aisle is inside the bank')
  assert.ok(seat.aisle[1]>1.5&&seat.aisle[1]<1.9,'aisle keeps standing eye height')
 }
 // Rows further back sit higher: that is what the tiers are for.
 const rows=[0,1,2].map(r=>SEATS.find(s=>s.side===1&&s.row===r&&s.column===2.5).local[1])
 assert.ok(rows[0]<rows[1]&&rows[1]<rows[2],'each row behind is higher')

 // ── the list on the screen ─────────────────────────────────────────────────
 const {PICK_W,PICK_H,PICK_ROW_TOP,PICK_ROW_H,pickRowAt}=await F('picker')
 // One pixel of the picture is within a few percent of square on the panel, so
 // a row painted at 40 px reads at 40 px and is aimed at 40 px.
 const pxPerM=[PICK_W/(2*SCREEN_HALF_W),PICK_H/(2*SCREEN_HALF_H)]
 assert.ok(Math.abs(pxPerM[0]/pxPerM[1]-1)<0.05,'picture pixels stay square within 5%')
 assert.ok(PICK_ROW_TOP+PICK_ROW_H*6<=PICK_H-42,'six rows fit above the key hint')
 for (let i=0;i<6;i++){
  const mid=(PICK_ROW_TOP+i*PICK_ROW_H+PICK_ROW_H/2)/PICK_H
  assert.equal(pickRowAt(mid,6),i,'the painted row is the aimed row '+i)
  assert.equal(pickRowAt((PICK_ROW_TOP+i*PICK_ROW_H+2)/PICK_H,6),i,'row '+i+' starts where it is painted')
  assert.equal(pickRowAt((PICK_ROW_TOP+(i+1)*PICK_ROW_H-6)/PICK_H,6),i,'row '+i+' ends where it is painted')
 }
 // ── the crosshair, from every seat ─────────────────────────────────────────
 const {aimOnPicture}=await F('picker')
 const localDir=(seat)=>{
  const cp=Math.cos(seat.pitch)
  const wx=-Math.sin(seat.yaw)*cp, wy=Math.sin(seat.pitch), wz=-Math.cos(seat.yaw)*cp
  // world → room, the inverse of the group's own yaw
  return [wx*cy-wz*sy, wy, wx*sy+wz*cy]
 }
 const rowsSeen=new Set()
 for (const seat of SEATS){
  const dir=localDir(seat)
  const centre=aimOnPicture(seat.local,dir,6)
  assert.ok(Math.abs(centre.u-0.5)<0.02||Math.abs(centre.v-0.5)<0.02,
   'sitting down points the crosshair at the middle of the picture, seat '+seat.id)
  assert.equal(centre.row,pickRowAt(centre.v,6),'the aimed row is the painted row, seat '+seat.id)
  // Sweeping the head up and down the picture must reach every listed row, and
  // the row under the crosshair must shrink as the eye rises.
  let previous=99
  for (let step=-14;step<=14;step++){
   const pitch=seat.pitch+step*0.02
   const cp=Math.cos(pitch)
   const wx=-Math.sin(seat.yaw)*cp, wy=Math.sin(pitch), wz=-Math.cos(seat.yaw)*cp
   const aim=aimOnPicture(seat.local,[wx*cy-wz*sy, wy, wx*sy+wz*cy],6)
   if (aim.row>=0){
    assert.ok(aim.row<=previous,'row under the crosshair only shrinks as the eye rises')
    previous=aim.row
    rowsSeen.add(aim.row)
   }
  }
  // Turn far enough to the side and the crosshair leaves the picture entirely.
  const aside=seat.yaw+Math.PI/2, cp0=Math.cos(seat.pitch)
  const wx=-Math.sin(aside)*cp0, wy=Math.sin(seat.pitch), wz=-Math.cos(aside)*cp0
  assert.equal(aimOnPicture(seat.local,[wx*cy-wz*sy, wy, wx*sy+wz*cy],6).row,-1,
   'aiming off the side of the picture picks no row, seat '+seat.id)
  assert.equal(aimOnPicture(seat.local,[0,0,1],6).row,-1,'looking away from the screen picks no row')
  assert.equal(aimOnPicture([seat.local[0],seat.local[1],-30],[0,0,-1],6).row,-1,'behind the screen picks no row')
 }
 assert.deepEqual([...rowsSeen].sort(),[0,1,2,3,4,5],'every listed row can be reached by looking')
 assert.equal(pickRowAt(0,6),-1,'above the list is no row')
 assert.equal(pickRowAt(1,6),-1,'below the list is no row')
 assert.equal(pickRowAt(0.5,1),-1,'a row past the end is no row')
 assert.equal(pickRowAt(Number.NaN,6),-1,'off-screen aim picks nothing')
 // ── the room's own rules, from the source that draws them ──────────────────
 // The geometry above is worthless if the screen starts a film behind the
 // chooser, or if standing up strands the visitor with a cursor that cannot
 // aim. These are the rules the owner asked for, asserted against the file
 // that has to keep them.
 const {readFileSync}=await import('node:fs')
 const cinema=readFileSync('source/src/scene/Cinema.tsx','utf8')
 assert.match(cinema, /projectFilm === null && realityPhase === 'idle' && !useSeat\.getState\(\)\.seated/,
  'no film may start on its own while someone is seated')
 assert.match(cinema, /seatNow\.seated && seatNow\.chooser/,
  'the list is painted only when the visitor is seated and choosing')
 assert.match(cinema, /setProjectFilm\(null\)\n\s*useSeat\.setState\(\{ chooser: true \}\)/,
  'a film that ends gives the list back to a seated visitor')
 assert.match(cinema, /if \(seat\.seated && seat\.chooser\) \{[\s\S]{0,220}if \(aimRow\.current >= 0\) pickFilm/,
  'a press on the picture starts exactly the row under the crosshair')
 assert.match(cinema, /if \(!document\.pointerLockElement && !st\.touch\)/,
  'sitting keeps the pointer locked: there is no cursor in the cinema')
 const player=readFileSync('source/src/scene/Player.tsx','utf8')
 assert.match(player, /e\.code === 'Escape' && useSeat\.getState\(\)\.seated\) \{\s*seatStand\(\)/,
  'Escape stands the visitor up instead of dropping the pointer lock')
 assert.match(player, /orbita-seat-pick/, 'keys 1-6 reach the chooser without aiming')
 console.log('HX9_CINEMA_SEAT_AND_PICKER_PASS')
} finally {rmSync(dir,{recursive:true,force:true})}
