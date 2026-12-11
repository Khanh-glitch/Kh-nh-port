import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const require=createRequire(import.meta.url), esbuild=require(process.env.MENNIVERSE_TEST_NODE_MODULES ? join(process.env.MENNIVERSE_TEST_NODE_MODULES,'esbuild') : '../source/node_modules/esbuild')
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
  await esbuild.build({entryPoints:[entry],outfile:files[name],bundle:true,nodePaths:process.env.MENNIVERSE_TEST_NODE_MODULES?[process.env.MENNIVERSE_TEST_NODE_MODULES]:[],format:'esm',banner:{js:''}})
 }
 const {pathToFileURL}=await import('node:url')
 const F=(n)=>import(pathToFileURL(files[n]))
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

 // ── the 2D card grid on the screen ─────────────────────────────────────────
 const {PICK_W,PICK_H,GRID_TOP,GRID_BOTTOM,gridLayout,tileRect,pickTileAt}=await F('picker')
 // One pixel of the picture is within a few percent of square on the panel, so
 // a card painted at 292x131 px reads and aims in the same proportions.
 const pxPerM=[PICK_W/(2*SCREEN_HALF_W),PICK_H/(2*SCREEN_HALF_H)]
 assert.ok(Math.abs(pxPerM[0]/pxPerM[1]-1)<0.05,'picture pixels stay square within 5%')
 assert.deepEqual(gridLayout(6),{cols:3,rows:2},'six films lay out as a 3x2 grid')
 assert.deepEqual(gridLayout(4),{cols:2,rows:2},'four films lay out as a 2x2 grid')
 assert.ok(GRID_TOP>=104 && GRID_BOTTOM<=PICK_H-42,'the grid sits cleanly between header and key hint')
 for (let i=0;i<6;i++){
  const r=tileRect(i,6)
  assert.ok(r.x>=56 && r.x+r.w<=PICK_W-56 && r.y>=GRID_TOP && r.y+r.h<=GRID_BOTTOM,'card '+i+' fits inside grid bounds')
  assert.equal(pickTileAt((r.x+r.w/2)/PICK_W,(r.y+r.h/2)/PICK_H,6),i,'the painted card center is the aimed card '+i)
  assert.equal(pickTileAt((r.x+2)/PICK_W,(r.y+2)/PICK_H,6),i,'card '+i+' starts where it is painted')
  assert.equal(pickTileAt((r.x+r.w-2)/PICK_W,(r.y+r.h-2)/PICK_H,6),i,'card '+i+' ends where it is painted')
 }
 // ── the crosshair, from every seat ─────────────────────────────────────────
 const {aimOnPicture}=await F('picker')
 const localDir=(seat)=>{
  const cp=Math.cos(seat.pitch)
  const wx=-Math.sin(seat.yaw)*cp, wy=Math.sin(seat.pitch), wz=-Math.cos(seat.yaw)*cp
  // world → room, the inverse of the group's own yaw
  return [wx*cy-wz*sy, wy, wx*sy+wz*cy]
 }
 const cardsSeen=new Set()
 for (const seat of SEATS){
  const dir=localDir(seat)
  const centre=aimOnPicture(seat.local,dir,6)
  assert.ok(Math.abs(centre.u-0.5)<0.02||Math.abs(centre.v-0.5)<0.02,
   'sitting down points the crosshair at the middle of the picture, seat '+seat.id)
  assert.equal(centre.row,pickTileAt(centre.u,centre.v,6),'the aimed card matches pickTileAt, seat '+seat.id)
  // Sweeping the head across yaw & pitch must reach every card in the 3x2 grid.
  for (let yawStep=-16;yawStep<=16;yawStep++){
   for (let pitchStep=-10;pitchStep<=10;pitchStep++){
    const yaw=seat.yaw+yawStep*0.025
    const pitch=seat.pitch+pitchStep*0.02
    const cp=Math.cos(pitch)
    const wx=-Math.sin(yaw)*cp, wy=Math.sin(pitch), wz=-Math.cos(yaw)*cp
    const aim=aimOnPicture(seat.local,[wx*cy-wz*sy, wy, wx*sy+wz*cy],6)
    if (aim.row>=0) cardsSeen.add(aim.row)
   }
  }
  // Turn far enough to the side and the crosshair leaves the picture entirely.
  const aside=seat.yaw+Math.PI/2, cp0=Math.cos(seat.pitch)
  const wx=-Math.sin(aside)*cp0, wy=Math.sin(seat.pitch), wz=-Math.cos(aside)*cp0
  assert.equal(aimOnPicture(seat.local,[wx*cy-wz*sy, wy, wx*sy+wz*cy],6).row,-1,
   'aiming off the side of the picture picks no card, seat '+seat.id)
  assert.equal(aimOnPicture(seat.local,[0,0,1],6).row,-1,'looking away from the screen picks no card')
  assert.equal(aimOnPicture([seat.local[0],seat.local[1],-30],[0,0,-1],6).row,-1,'behind the screen picks no card')
 }
 assert.deepEqual([...cardsSeen].sort(),[0,1,2,3,4,5],'every listed card can be reached by looking')
 assert.equal(pickTileAt(0.5,0,6),-1,'above the grid is no card')
 assert.equal(pickTileAt(0.5,1,6),-1,'below the grid is no card')
 assert.equal(pickTileAt(0.85,0.78,5),-1,'empty slot past the card count is no card')
 assert.equal(pickTileAt(0.5,0.5,0),-1,'empty list has no card')
 assert.equal(pickTileAt(Number.NaN,0.5,6),-1,'off-screen aim picks nothing')
 // ── the room's own rules, from the source that draws them ──────────────────
 // The geometry above is worthless if the screen starts a film behind the
 // chooser, or if standing up strands the visitor with a cursor that cannot
 // aim. These are the rules the owner asked for, asserted against the file
 // that has to keep them.
 const {readFileSync}=await import('node:fs')
 const cinema=readFileSync('source/src/scene/Cinema.tsx','utf8').replace(/\r\n/g,'\n')
 assert.doesNotMatch(cinema, /setProjectFilm\(0\)/, 'approaching the room must not start the first featured film')
 assert.match(cinema, /useSeat\.getState\(\)\.seated && useSeat\.getState\(\)\.chooser/,
  'keyboard films require a visitor in the seated chooser')
 assert.deepEqual(gridLayout(8),{cols:4,rows:2},'eight poster cards in two legible rows')
 for(let i=0;i<8;i++){
   const a=tileRect(i,8),px=a.x+a.w*.5,py=a.y+a.h*.5
   assert.equal(pickTileAt(px/PICK_W,py/PICK_H,8),i)
   assert.ok(a.y>=GRID_TOP&&a.y+a.h<=GRID_BOTTOM)
   assert.ok(a.w>200 && a.h>130,'all eight films retain legible hit areas')
 }
 assert.match(cinema, /seatNow\.seated && seatNow\.chooser/,
  'the list is painted only when the visitor is seated and choosing')
 assert.match(cinema, /setProjectFilm\(null\)\n\s*setPendingFilm\(null\)\n\s*if \(useSeat\.getState\(\)\.seated\) useSeat\.setState\(\{ chooser: true \}\)/,
  'a dedicated close action gives the list back to a seated visitor')
 assert.match(cinema,/const action=projectorAction\(projectFilm,seat.seated,seat.chooser,aimRow.current\)/,'picking uses current film/seat state')
 assert.match(cinema,/if\(action==='pick'\)pickFilm\(aimRow.current\)/,'a press starts exactly the aimed card')
 assert.match(cinema, /if \(!document\.pointerLockElement && !st\.touch\)/,
  'sitting keeps the pointer locked: there is no cursor in the cinema')
 const player=readFileSync('source/src/scene/Player.tsx','utf8')
 assert.match(player, /e\.code === 'Escape' && useSeat\.getState\(\)\.seated\) \{\s*seatStand\(\)/,
  'Escape stands the visitor up instead of dropping the pointer lock')
 assert.match(player, /orbita-seat-pick/, 'keys 1-6 reach the chooser without aiming')
 console.log('HX9_CINEMA_SEAT_AND_PICKER_PASS')
} finally {rmSync(dir,{recursive:true,force:true})}
