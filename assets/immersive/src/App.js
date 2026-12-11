import {voice} from 'ship/voice';
import { portfolio } from 'ship/portfolioData';
import { jsx as h, jsxs } from 'react/jsx-runtime';
import { useState, useEffect, useCallback } from 'react';
import SpaceScene from 'ship/components/SpaceScene';
import { flight } from 'ship/lib/flight';

export default function App() {
  useEffect(()=>{
    const warn=()=>voice.request('island-loading',{repeat:true,ttl:6000});
    window.addEventListener('orbita-island-not-ready',warn);
    return()=>window.removeEventListener('orbita-island-not-ready',warn);
  },[]);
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
      // Once the island is really ready it stays ready: a transient message
      // must never eat a launch press.
      setGate(prev=>prev || e.data.ready===true);
    };
    const ready=()=>{setCockpitReady(true);voice.request('welcome-aboard',{priority:100,ttl:60000});};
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
  useEffect(()=>{if(gate&&cockpitReady)voice.request('island-ready',{ttl:60000});},[gate,cockpitReady]);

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
    if(jump==='flash' && !gate){voice.request('connection-interrupted',{priority:30});setJump('charging');}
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
    if(!cockpitReady || window.__orbitaHx9?.complete!==true)return;
    // Preparation starts automatically. An early press warns, never queues a surprise departure.
    if(!gate){window.dispatchEvent(new Event('orbita-island-not-ready'));parent.postMessage({type:'ORBITA_SPACE_PREPARE'},location.origin);return;}
    // Leaving a zoomed screen first, so the jump is always seen from the seat.
    window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'dock'}));
    if(jump==='idle'){
      voice.request('course-confirmed',{priority:20,ttl:8000});
      setSpooled(false);
      setJump('charging');
      flight.warp=true;
      parent.postMessage({type:'ORBITA_SPACE_ENGAGE'},location.origin);
    }else if(!flight.warp){
      // A press during a stalled charge re-arms the engine instead of being lost.
      flight.warp=true;
    }
  },[cockpitReady,gate,jump]);


  // Parent forwards J when keyboard focus has not yet entered the iframe.
  useEffect(()=>{
    const receive=e=>{
      if(e.origin===location.origin && e.source===parent && e.data?.type==='ORBITA_HX9_ENTER') engage();
    };
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[engage]);

  // The physical canopy control remains the primary touch/mouse action.
  // J (accelerate) and Enter are its keyboard equivalents; no floating DOM
  // button is needed.
  useEffect(()=>{
    window.addEventListener('orbita-hx9-enter',engage);
    return ()=>window.removeEventListener('orbita-hx9-enter',engage);
  },[engage]);

  useEffect(()=>{
    // Keep ship shortcuts off native controls: Enter must activate the focused
    // button/link in the accessibility mirror instead of launching the ship.
    const onKey=e=>{
      const target=e.target;
      const typing=!!target?.isContentEditable || !!target?.closest?.('input,textarea,select,button,a,[role="button"],[role="tab"],[role="slider"],video');
      if(e.code!=='Enter' && e.code!=='KeyJ') return;
      if(e.code==='KeyJ' && window.__orbitaHeroesDuelActive) return;
      if(e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || typing) return;
      e.preventDefault();
      engage();
    };
    window.addEventListener('keydown',onKey,true);
    return ()=>window.removeEventListener('keydown',onKey,true);
  },[engage]);

  useEffect(()=>{
    const change=e=>setSelection(e.detail.title);
    window.addEventListener('orbita-exhibition-selection',change);
    return ()=>window.removeEventListener('orbita-exhibition-selection',change);
  },[]);

  const accessibleText=gate
    ? [selection,portfolio.person.name?.vi,portfolio.person.role.vi,portfolio.person.lead.vi,
       'Phi thuyền đã sẵn sàng. Chọn màn hình điều hướng hoặc nhấn J để tăng tốc vào đảo MENNIVERSE.'].filter(Boolean).join('. ')
    : cockpitReady ? 'Buồng lái HX—9 đã sẵn sàng. Đảo MENNIVERSE đang tự chuẩn bị. Có thể tiếp tục xem tác phẩm. Khi ĐẢO đạt 100%, nhấn J để khởi hành.' : '';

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
