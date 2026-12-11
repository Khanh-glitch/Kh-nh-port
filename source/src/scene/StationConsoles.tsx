import { Suspense, useEffect, useMemo } from 'react'
import { PROFILES, EXHIBIT_LIST, EXHIBITS, openExternal } from '../layout'
import { openPanel } from './Player'
import { useStation } from './Station'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { Hit } from './Hit'
import { bevelBox } from './arch/geomBuilder'
import { getArchMaterials } from './arch/materials'
import type { PanelId } from '../content'

const panels:Record<string,PanelId>={orb:'orb',piano:'piano',rubik:'rubik',robot:'robot',cinema:'cinema',stage:'stage',products:'products',beacon:'beacon',station:'about'}
const nodes=EXHIBIT_LIST.filter(e=>e.id!=='station')

/** The same physical vocabulary as FOH: machined outer case, dark recessed
 * glass, swept tilt, raised cue keys, status pipes and measured scene type.
 * No curved sign behind a flat word, no billboard pinned to the camera.
 */
export function StationConsoles(){
 const arch=getArchMaterials(),focus=useStation(s=>s.focus)
 const geometry=useMemo(()=>({shell:bevelBox(2.74,1.68,.13,.07,.014),rim:bevelBox(2.61,1.55,.025,.05,.006),glass:bevelBox(2.53,1.47,.018,.04,.004),key:bevelBox(2.23,.185,.035,.025,.004),foot:bevelBox(1.75,.1,.8,.07,.01)}),[])
 useEffect(()=>()=>Object.values(geometry).forEach(g=>g.dispose()),[geometry])
 const cycle=(direction:number)=>{const i=nodes.findIndex(e=>e.id===useStation.getState().focus);useStation.getState().setFocus(nodes[(i+direction+nodes.length)%nodes.length].id)}
 const links=Object.entries(PROFILES).filter(([,p])=>p.confirmed)
 const cards=[
  {angle:Math.PI/2,title:'CREATOR',heading:'Lê Quốc Khánh',detail:'UX Creator · Game Product · Video Editor',color:'#8ff2d5',actions:[
   {label:'HỒ SƠ CÁ NHÂN',run:()=>openPanel('about')},{label:'TÁC PHẨM · PRODUCT LAB',run:()=>openPanel('products')},{label:'PHIM · MINI CINEMA',run:()=>openPanel('cinema')},
  ]},
  {angle:Math.PI/2+Math.PI*2/3,title:'EXPLORE',heading:focus?EXHIBITS[focus].name:'Bắt đầu khám phá',detail:'Bàn mô hình dùng chính đảo thật · chọn công trình',color:'#92d4ff',actions:[
   {label:'‹  CÔNG TRÌNH TRƯỚC',run:()=>cycle(-1)},{label:'CÔNG TRÌNH TIẾP  ›',run:()=>cycle(1)},{label:focus?'MỞ HỒ SƠ · '+EXHIBITS[focus].name:'MỞ TỔNG QUAN',run:()=>openPanel(focus?panels[focus]:'about')},
  ]},
  {angle:Math.PI/2+Math.PI*4/3,title:'CONNECT',heading:'Cùng làm điều tiếp theo',detail:'Liên kết gốc · mở khi bạn chọn',color:'#ffd396',actions:links.map(([name,p])=>({label:name.toUpperCase()+'  ↗',run:()=>openExternal(p.url)}))},
 ]
 return <group name="station-foh-consoles">{cards.map((card,index)=><group key={card.title} position={[Math.sin(card.angle)*4.7,0,Math.cos(card.angle)*4.7]} rotation={[0,card.angle+Math.PI,0]}>
  <mesh position={[0,.11,0]} geometry={geometry.foot} material={arch.anodizedSlate}/>
  {[-.65,.65].map(x=><mesh key={x} position={[x,.8,-.2]} material={arch.machinedAlloy}><boxGeometry args={[.045,1.4,.065]}/></mesh>)}
  <group position={[0,1.9,0]} rotation={[-.23,0,0]}>
   <mesh geometry={geometry.shell} material={arch.anodizedSlate} castShadow receiveShadow/>
   <mesh position={[0,0,.074]} geometry={geometry.rim} material={arch.machinedAlloy}/>
   <mesh position={[0,0,.095]} geometry={geometry.glass}><meshBasicMaterial color="#07121b"/></mesh>
   <mesh position={[-1.225,0,.114]}><boxGeometry args={[.015,1.22,.018]}/><meshBasicMaterial color={card.color} toneMapped={false}/></mesh>
   {[-1.29,1.29].flatMap(x=>[-.74,.74].map(y=><mesh key={x+':'+y} position={[x,y,.078]} rotation={[Math.PI/2,0,0]} material={arch.machinedAlloy}><cylinderGeometry args={[.021,.021,.014,12]}/></mesh>))}
   <Suspense fallback={null}>
    <PanelText width={2.22} height={.09} font={SPATIAL_FONT} fontSize={.065} position={[0,.66,.12]} color={card.color}>{'0'+(index+1)+' / MENNIVERSE · '+card.title}</PanelText>
    <PanelText width={2.22} height={.20} font={SPATIAL_FONT} fontSize={.13} position={[0,.46,.12]} color="#f1f7fc">{card.heading}</PanelText>
    <PanelText width={2.22} height={.14} font={SPATIAL_FONT} fontSize={.068} position={[0,.27,.12]} color="#a5bccb">{card.detail}</PanelText>
    {card.actions.map((action,i)=>{
     const y=.025-i*(card.actions.length>3?.165:.24)
     return <group key={action.label} position={[0,y,0]}>
      <mesh position={[0,0,.13]} geometry={geometry.key}><meshStandardMaterial color="#153140" emissive={card.color} emissiveIntensity={.07} roughness={.4} metalness={.45}/></mesh>
      <PanelText width={2.04} height={.135} font={SPATIAL_FONT} fontSize={.075} position={[0,0,.155]} color="#eaf5ff">{action.label}</PanelText>
      <Hit id={'station-console-'+index+'-'+i} label={action.label} hint="Chọn" maxDist={10} size={[2.23,.185,.065]} position={[0,0,.15]} onClick={action.run}/>
     </group>
    })}
   </Suspense>
  </group>
 </group>)}</group>
}
