import { Suspense } from 'react'
import { PROFILES, EXHIBIT_LIST, EXHIBITS, openExternal } from '../layout'
import { openPanel } from './Player'
import { useStation } from './Station'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { SpatialGlass, SpatialAction } from './SpatialGlass'
import type { PanelId } from '../content'

const panels:Record<string,PanelId>={orb:'orb',piano:'piano',rubik:'rubik',robot:'robot',cinema:'cinema',stage:'stage',products:'products',beacon:'beacon',station:'about'}
const nodes=EXHIBIT_LIST.filter(e=>e.id!=='station')

/** Shared with the stage-inspired dossier: floating editorial glass, not desks. */
export function StationConsoles(){
 const focus=useStation(s=>s.focus)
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
 return <group name="station-editorial-panels">{cards.map((card,index)=><group key={card.title} position={[Math.sin(card.angle)*4.7,2.25,Math.cos(card.angle)*4.7]} rotation={[0,card.angle+Math.PI,0]}>
  <SpatialGlass width={2.8} height={1.9} accent={card.color}/>
  <Suspense fallback={null}>
   <PanelText width={2.2} height={.1} font={SPATIAL_FONT} fontSize={.06} anchorX="left" position={[-1.12,.73,.025]} color={card.color}>{'0'+(index+1)+' / '+card.title}</PanelText>
   <PanelText width={2.2} height={.30} font={SPATIAL_FONT} fontSize={.17} anchorX="left" textAlign="left" position={[-1.12,.45,.025]} color="#f1f7fc">{card.heading}</PanelText>
   <PanelText width={2.2} height={.16} font={SPATIAL_FONT} fontSize={.073} anchorX="left" textAlign="left" position={[-1.12,.18,.025]} color="#b5cbd8">{card.detail}</PanelText>
   {card.actions.map((action,i)=><SpatialAction key={action.label} id={'station-console-'+index+'-'+i} label={action.label} x={0} y={-.09-i*(card.actions.length>3?.145:.25)} width={2.23} accent={card.color} onClick={action.run}/>)}
  </Suspense>
 </group>)}</group>
}
