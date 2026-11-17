import { portfolio } from 'ship/portfolioData';
import { jsx as h, jsxs } from 'react/jsx-runtime';
import { useState, useEffect, useCallback } from 'react';
import SpaceScene from 'ship/components/SpaceScene';
import { flight } from 'ship/lib/flight';

export default function App() {
  const [painted,setPainted]=useState(false);
  const [cockpitReady,setCockpitReady]=useState(false);
  const [gate,setGate]=useState(false);
  const [jump,setJump]=useState('idle');
  const [spooled,setSpooled]=useState(false);
  const [selection,setSelection]=useState('');

  useEffect(()=>{
    // Keep the first-paint gate, but never cover the real ship with a DOM loader.
    const progress=()=>setPainted(true);
    const msg=e=>{
      if(e.origin!==location.origin || e.source!==parent || e.data?.type!=='ORBITA_SPACE_READY')return;
      setGate(e.data.ready===true);
    };
    const ready=()=>setCockpitReady(true);
    window.addEventListener('orbita-hx9-progress',progress);
    window.addEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);
    window.addEventListener('message',msg);
    if(window.__orbitaSpacePainted){progress();ready();}
    return ()=>{
      window.removeEventListener('orbita-hx9-progress',progress);
      window.removeEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);
      window.removeEventListener('message',msg);
    };
  },[]);

  useEffect(()=>{window.dispatchEvent(new CustomEvent('orbita-exhibition-flight',{detail:jump}));},[jump]);

  useEffect(()=>{
    if(jump!=='charging')return;
    const timer=setTimeout(()=>setSpooled(true),flight.reduced?250:1900);
    return ()=>clearTimeout(timer);
  },[jump]);

  useEffect(()=>{
    // Wall time alone is not readiness: require the real animated speed and
    // the genuine island-ready gate before the visual handoff.
    if(jump==='charging' && gate && spooled){
      let frame;
      const waitForSpeed=()=>{
        if(flight.reduced || flight.speed>=9)setJump('flash');
        else frame=requestAnimationFrame(waitForSpeed);
      };
      waitForSpeed();
      return ()=>cancelAnimationFrame(frame);
    }
    if(jump==='flash' && !gate)setJump('charging');
  },[jump,gate,spooled]);

  useEffect(()=>{
    if(jump!=='flash' || !gate)return;
    const timer=setTimeout(()=>{
      flight.warp=false;
      window.dispatchEvent(new Event('ORBITA_SPACE_PARK'));
      parent.postMessage({type:'ORBITA_SPACE_WARP_COMPLETE'},location.origin);
    },flight.reduced?20:520);
    return ()=>clearTimeout(timer);
  },[jump,gate]);

  useEffect(()=>()=>{flight.warp=false},[]);

  const engage=useCallback(()=>{
    if(!cockpitReady || !gate || window.__orbitaHx9?.complete!==true || jump!=='idle')return;
    setSpooled(false);
    setJump('charging');
    flight.warp=true;
    parent.postMessage({type:'ORBITA_SPACE_ENGAGE'},location.origin);
  },[cockpitReady,gate,jump]);

  // The physical canopy control remains the primary touch/mouse action.
  // J (accelerate) and Enter are its keyboard equivalents; no floating DOM
  // button is needed.
  useEffect(()=>{
    window.addEventListener('orbita-hx9-enter',engage);
    return ()=>window.removeEventListener('orbita-hx9-enter',engage);
  },[engage]);

  useEffect(()=>{
    const onKey=e=>{
      const target=e.target;
      const editing=target?.isContentEditable || target?.closest?.('button,a,input,textarea,select,[role="button"]');
      if((e.code!=='Enter' && e.code!=='KeyJ') || e.repeat || e.defaultPrevented || e.isComposing ||
        e.altKey || e.ctrlKey || e.metaKey || editing || !cockpitReady || !gate || window.__orbitaHx9?.complete!==true || jump!=='idle')return;
      e.preventDefault();
      engage();
    };
    window.addEventListener('keydown',onKey,true);
    return ()=>window.removeEventListener('keydown',onKey,true);
  },[engage,cockpitReady,jump]);

  useEffect(()=>{
    const change=e=>setSelection(e.detail.title);
    window.addEventListener('orbita-exhibition-selection',change);
    return ()=>window.removeEventListener('orbita-exhibition-selection',change);
  },[]);

  const accessibleText=gate
    ? [selection,portfolio.person.name,portfolio.person.role.vi,portfolio.person.lead.vi,
       'Phi thuyền đã sẵn sàng. Chọn màn hình điều hướng hoặc nhấn J để tăng tốc vào đảo ORBITA.'].filter(Boolean).join('. ')
    : cockpitReady ? 'Buồng lái HX—9 đang hoàn tất trình tự khởi động.' : '';

  return jsxs('div',{
    className:'app hx9-app',
    'data-space-painted':painted?'true':'false',
    'data-jump':jump,
    'data-island-ready':gate?'true':'false',
    children:[
      h(SpaceScene,{}),
      h('p',{className:'hx9-sr-only',role:'status','aria-live':'polite',children:accessibleText}),
      h('div',{className:'flash','aria-hidden':'true'})
    ]
  });
}
