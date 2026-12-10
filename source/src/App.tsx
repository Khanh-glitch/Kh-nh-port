import { useCallback, useEffect, useRef, useState } from 'react'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { RealityHud } from './ui/RealityHud'
import { LiveApp } from './ui/LiveApp'
import { useStore } from './store'
import { startGame } from './scene/Player'

// The cockpit and island are different document lifetimes, not overlapping canvases.
function Arrival() {
  const [progress,setProgress]=useState(0)
  const [issue,setIssue]=useState('')
  const fired=useRef(false)
  const phase=useStore(s=>s.phase)
  const en=new URLSearchParams(location.search).get('lang')==='en'
  useEffect(()=>{
    const begin=performance.now()
    const tick=()=>{
      const w=window as unknown as {__orbitaIslandFirstPaint?:{status:string};__orbitaExhibitPrep?:{mounted:number;total:number};__orbitaSkyBake?:{status:string;done:number;total:number};__orbitaIslandContextLost?:boolean;__orbitaEntryGate?:unknown}
      if(w.__orbitaIslandContextLost){setIssue('context');return}
      const paint=w.__orbitaIslandFirstPaint?.status
      if(paint==='ready'&&!fired.current){
        fired.current=true
        w.__orbitaEntryGate={ready:true,progress:100,status:'ready',islandReady:true,shipGpuReleased:true}
        setProgress(100);startGame();return
      }
      const e=w.__orbitaExhibitPrep,s=w.__orbitaSkyBake
      const exhibits=e&&e.total>0?Math.min(1,e.mounted/e.total):0
      const sky=s?.status==='ready'?1:s&&s.total>0?Math.min(1,s.done/(s.total+1)):0
      setProgress(Math.floor(55*exhibits+25*sky+(paint==='preparing-visible-quality'||paint==='confirming-visible-quality'?15:0)))
      if(performance.now()-begin>90000)setIssue('timeout')
    }
    tick();const timer=window.setInterval(tick,150)
    return ()=>window.clearInterval(timer)
  },[])
  if(phase==='playing')return null
  return <div role="status" style={{position:'absolute',inset:0,zIndex:65,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,background:'#02040a',color:'#e5f3ff'}}>
    <p style={{fontSize:15,letterSpacing:'.08em'}}>{issue==='context'?(en?'Graphics context lost':'Mất kết nối đồ họa'):(en?'MENNIVERSE · LANDING':'MENNIVERSE · ĐANG TIẾP ĐẤT')}</p>
    <progress aria-label={en?'Building the 3D island':'Đang dựng đảo 3D'} value={progress} max={100} style={{width:'min(260px,65vw)',height:4,accentColor:'#7fdcff'}}/>
    <span style={{fontSize:12,opacity:.7}}>{progress}%</span>
    {issue&&<><button onClick={()=>location.reload()}>{en?'RETRY':'THỬ LẠI'}</button><button onClick={()=>{document.body.classList.add('orbita-basic-portfolio');window.dispatchEvent(new Event('orbita-open-basic'))}}>{en?'BASIC PORTFOLIO':'HỒ SƠ CƠ BẢN'}</button></>}
  </div>
}
export default function App(){
  const directIsland=new URLSearchParams(location.search).get('world')==='island'
  const [basicView,setBasicView]=useState(false)
  const prepare=useCallback(()=>{},[])
  const enter=useCallback(()=>{
    const early=(window as unknown as {__orbitaEarlyShip?:{launchIsland?:()=>void}}).__orbitaEarlyShip
    if(early?.launchIsland){early.launchIsland();return}
    const url=new URL(location.href);url.searchParams.set('world','island');location.replace(url.href)
  },[])
  useEffect(()=>{
    const openBasic=()=>setBasicView(true)
    window.addEventListener('orbita-open-basic',openBasic)
    return ()=>window.removeEventListener('orbita-open-basic',openBasic)
  },[])
  if(basicView)return null
  return <div data-orbita-island-entry={directIsland?'true':undefined} className="relative h-full w-full overflow-hidden bg-[#02040a] font-sans">
    <Overlay directIsland={directIsland} onSpacePresented={prepare} onSpaceUnavailable={enter}/>
    {directIsland&&<><Experience/><RealityHud/><Arrival/></>}
    <LiveApp/>
  </div>
}
