import { useEffect, useRef, useState } from 'react'
import { Piano } from './Piano'
import { Rubik } from './Rubik'
import { Orb } from './Orb'
import { Robot } from './Robot'
import { Cinema } from './Cinema'
import { Stage } from './Stage'
import { Products } from './Products'
import { Beacon } from './Beacon'
import { VngGallery } from './VngGallery'
import { Station } from './Station'

// The island is hidden behind HX-9 until every original exhibit has mounted.
// Give each complete exhibit its own idle opportunity; no mesh, shader,
// texture or effect is omitted or replaced with a placeholder.
export function Exhibits({staged=false,onAllMounted}:{
  staged?:boolean;onAllMounted?:()=>void
}) {
  const [count,setCount]=useState(()=>staged?1:10)
  const notified=useRef(false)
  const callback=useRef(onAllMounted)
  callback.current=onAllMounted
  useEffect(()=>{
    ;(window as unknown as {__orbitaExhibitPrep?:{mounted:number;total:number}})
      .__orbitaExhibitPrep={mounted:count,total:10}
    if(!staged && count<10){setCount(10);return}
    if(count>=10){
      const r=window.requestAnimationFrame(()=>{
        if(notified.current)return
        notified.current=true
        callback.current?.()
      })
      return ()=>window.cancelAnimationFrame(r)
    }
    let idle=0,raf=0,timer=0
    const next=()=>{
      const w=window as unknown as {__orbitaShipGpuReleased?:boolean;__orbitaIslandLaunchRequested?:boolean;__orbitaSpaceFrameHealth?:{averageMs:number;maxMs:number;at:number}}
      const health=w.__orbitaSpaceFrameHealth
      const busy=!w.__orbitaShipGpuReleased&&!w.__orbitaIslandLaunchRequested&&health&&performance.now()-health.at<3000&&(health.averageMs>27||health.maxMs>90)
      if(document.hidden){timer=window.setTimeout(next,500);return}
      if(busy){timer=window.setTimeout(()=>{if(document.hidden)next();else setCount(v=>Math.min(10,v+1))},450);return}
      setCount(v=>Math.min(10,v+1))
    }
    if(typeof window.requestIdleCallback==='function')
      idle=window.requestIdleCallback(next,{timeout:300})
    else raf=window.requestAnimationFrame(()=>{timer=window.setTimeout(next,0)})
    return ()=>{
      if(idle)window.cancelIdleCallback(idle)
      if(raf)window.cancelAnimationFrame(raf)
      if(timer)window.clearTimeout(timer)
    }
  },[count,staged])
  return (
    <group>
      <Station />
      {count>=2 && <Orb />}
      {count>=3 && <Piano />}
      {count>=4 && <Rubik />}
      {count>=5 && <Robot />}
      {count>=6 && <VngGallery />}
      {count>=7 && <Cinema />}
      {count>=8 && <Stage />}
      {count>=9 && <Products />}
      {count>=10 && <Beacon />}
    </group>
  )
}
