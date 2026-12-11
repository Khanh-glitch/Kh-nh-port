import { Suspense, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useStore } from '../store'
import { PANELS } from '../content'
import { openExternal } from '../layout'
import { closePanel } from './Player'
import { SpatialGlass, SpatialAction } from './SpatialGlass'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { Hit } from './Hit'

/** One anchored editorial composition, matching the stage's programme veil.
 * Opening it does not transfer the cursor: look, aim, click, E to return. */
export function EditorialDossier(){
 const id=useStore(s=>s.panel),{camera,size}=useThree(),root=useRef<THREE.Group>(null)
 const [page,setPage]=useState(0),[tab,setTab]=useState<'story'|'works'>('story')
 const panel=id?PANELS[id]:null,narrow=size.width/size.height<1.1
 const width=narrow?1.65:3.05,height=1.95
 useEffect(()=>{
  setPage(0);setTab('story')
  if(!panel||!root.current)return
  const direction=new THREE.Vector3();camera.getWorldDirection(direction)
  root.current.position.copy(camera.position).addScaledVector(direction,2.4)
  root.current.quaternion.copy(camera.quaternion)
 },[panel,camera])
 useFrame(()=>{
  if(!root.current)return
  const fov=camera instanceof THREE.PerspectiveCamera?camera.fov:58
  const viewH=4.8*Math.tan(THREE.MathUtils.degToRad(fov/2))
  root.current.scale.setScalar(Math.min(1,viewH*.88/height,viewH*size.width/Math.max(1,size.height)*.92/width))
 })
 const type=(text:string,x:number,y:number,w:number,h:number,fontSize:number,color='#e9f3f8')=><PanelText font={SPATIAL_FONT} fontSize={fontSize} width={w} height={h} anchorX="left" anchorY="top" textAlign="left" position={[x,y,.022]} color={color}>{text}</PanelText>
 if(!panel)return null
 const pages=Math.max(1,Math.ceil(panel.items.length/3)),left=narrow?-.66:-1.27,right=narrow?-.66:.27
 return <group ref={root} name="editorial-dossier">
  <SpatialGlass width={width} height={height} accent={panel.accent}/>
  <Suspense fallback={null}>
   {type(panel.kicker,left,.82,narrow?1.0:2.1,.09,.05,panel.accent)}
   <SpatialAction id="panel-close" label="Đóng ×" x={width/2-.28} y={.79} width={.30} accent={panel.accent} onClick={()=>closePanel(true)}/>
   {(!narrow||tab==='story')&&<>
    {type(panel.title,left,.62,narrow?1.30:1.34,.32,.17)}
    {type(panel.subtitle,left,.23,narrow?1.30:1.34,.24,.078,'#cee2eb')}
    {type(panel.body.join('\n\n'),left,-.055,narrow?1.30:1.34,.37,.061,'#a8c0cf')}
    {panel.stats.slice(0,3).map((s,i)=><group key={s.k}>
     {type(s.v,left+i*.455,-.51,.42,.13,.105,panel.accent)}
     {type(s.k,left+i*.455,-.65,.42,.10,.044,'#b7cbd8')}
    </group>)}
    {panel.action&&<SpatialAction id="panel-original" label={panel.action.label+' ↗'} x={left+.65} y={-.82} width={1.3} accent={panel.accent} onClick={()=>openExternal(panel.action!.url)}/>}
   </>}
   {(!narrow||tab==='works')&&<>
    {type('KHÁM PHÁ',right,.60,1.28,.10,.052,panel.accent)}
    {panel.items.slice(page*3,page*3+3).map((item,i)=><group key={page+':'+i} position={[0,-i*.39,0]}>
     {type(String(page*3+i+1).padStart(2,'0')+' / '+item.meta.replace(/^\d{2}\s*[·/\-]\s*/,''),right,.43,1.28,.08,.039,panel.accent)}
     {type(item.name+(item.url?' ↗':''),right,.325,1.28,.13,.079)}
     {type(item.desc||'',right,.17,1.28,.14,.047,'#adc3d1')}
     {item.url&&<Hit id={'panel-item-'+(page*3+i)} label={item.name} hint="Mở tư liệu" size={[1.28,.35,.035]} position={[right+.64,.25,.04]} maxDist={12} onClick={()=>openExternal(item.url!)}/>}

    </group>)}
    {pages>1&&<>
     <SpatialAction id="panel-prev" label="‹ Trước" x={right+.22} y={-.82} width={.43} accent={panel.accent} onClick={()=>setPage((page-1+pages)%pages)}/>
     {type(`${page+1} / ${pages}`,right+.57,-.79,.3,.08,.045,panel.accent)}
     <SpatialAction id="panel-next" label="Tiếp ›" x={right+1.07} y={-.82} width={.43} accent={panel.accent} onClick={()=>setPage((page+1)%pages)}/>
    </>}
   </>}
   {narrow&&<SpatialAction id="panel-tab" label={tab==='story'?'Khám phá →':'← Câu chuyện'} x={0} y={-.99} width={1.25} accent={panel.accent} onClick={()=>setTab(tab==='story'?'works':'story')}/>}
  </Suspense>
 </group>
}
