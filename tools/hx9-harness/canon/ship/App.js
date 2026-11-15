import { portfolio } from 'ship/portfolioData';
import { jsx as h, jsxs } from 'react/jsx-runtime';
import { useState, useEffect, useCallback } from 'react';
import SpaceScene from 'ship/components/SpaceScene';
import { flight } from 'ship/lib/flight';
export default function App() {
  const [status,setStatus]=useState('Đang mở không gian…');
  const [painted,setPainted]=useState(false);
  const [cockpitReady,setCockpitReady]=useState(false);
  // `live` = the pilot is already IN the ship (first assembly present, canopy
  // closing) so the journey may start. `cockpitReady` = the whole fabrication
  // film and the powered HUD have finished, which is presentation only.
  // Gating the CTA on the film left a finished cockpit with a dead button for
  // as long as the largest assembly took to decode.
  const [live,setLive]=useState(false);
  // Two flags, two owners: clearToFly releases the ship's own warp, ready
  // releases the island reveal. The old single boolean made the ship wait for
  // a world it was itself responsible for mounting.
  const [gate,setGate]=useState({ready:false,clearToFly:false});
  const [jump,setJump]=useState('idle');
  const [spooled,setSpooled]=useState(false);
  const [briefOpen,setBriefOpen]=useState(false);
  useEffect(()=>{
    const progress=e=>{setStatus(e.detail);setPainted(true)};
    const msg=e=>{
      if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='ORBITA_SPACE_READY')return;
      const ready=e.data.ready===true, clearToFly=e.data.clearToFly===true;
      setGate(g=>(g.ready===ready&&g.clearToFly===clearToFly)?g:{ready,clearToFly});
    };
    const ready=()=>{setCockpitReady(true);setLive(true)};
    const liveNow=()=>setLive(true);
    window.addEventListener('orbita-hx9-progress',progress);window.addEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);window.addEventListener('ORBITA_SPACE_LOCAL_LIVE',liveNow);window.addEventListener('message',msg);
    if(window.__orbitaSpacePainted)ready();
    if(window.__orbitaSpaceLive)liveNow();
    return ()=>{window.removeEventListener('orbita-hx9-progress',progress);window.removeEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);window.removeEventListener('ORBITA_SPACE_LOCAL_LIVE',liveNow);window.removeEventListener('message',msg)};
  },[]);
  useEffect(()=>{
    if (jump !== 'charging') return;
    const timer=setTimeout(()=>setSpooled(true),flight.reduced?250:1900);
    return ()=>clearTimeout(timer);
  },[jump]);
  /**
   * The crossing is a flight, not a countdown.
   *
   * `flight.warp` drives a real acceleration curve and `flight.speed` reaches
   * 10 only if the main thread actually produced frames, because the
   * simulation clamps dt. "We are at warp" and "the island is renderable" are
   * therefore two independent clocks.
   *
   * The old machine demanded the island exactly when it wanted to flash and
   * otherwise dropped back to `charging`, which could hold a fully accelerated
   * ship in a state that never advanced. Now the ship always completes its own
   * acceleration; from there the approach holds a sustained, living flight
   * (the camera keeps closing, the destination keeps growing, the starfield
   * keeps streaming) until the parent confirms real island frames. The reveal
   * is then a single committed moment, never a rewind.
   */
  useEffect(()=>{
    if (jump !== 'charging' || !spooled) return;
    let frame;
    // Cross on a full acceleration ramp OR on the wall-clock commitment,
    // whichever lands first. The clock matters because a renderer that
    // presents one frame every eight seconds can only observe `speed` eight
    // seconds apart, so a speed threshold quietly becomes a frame count and
    // the ship sits at full throttle for minutes. See lib/flight.
    const waitForSpeed=()=>{
      if (flight.reduced || flight.speed >= 9 || flight.warpElapsed >= flight.rampSeconds)
        setJump('crossing');
      else frame=requestAnimationFrame(waitForSpeed);
    };
    waitForSpeed();
    return ()=>cancelAnimationFrame(frame);
  },[jump,spooled]);
  useEffect(()=>{
    if (jump !== 'crossing') return;
    // Sustained cruise at the crossing point while the world finishes.
    flight.approach = true;
    // Commit the moment the world is real — whether that arrived before this
    // effect ran, or while it was already holding. The check runs on every
    // animation frame during the hold as well as on the gate's own edge, so a
    // state update racing the effect cannot strand the ship in the approach.
    const commit=()=>{
      if(cancelled) return;
      if(gate.ready){ flight.approach=false; setJump('flash'); return }
      requestAnimationFrame(commit);
    };
    let cancelled=false;
    commit();
    return ()=>{ cancelled=true; flight.approach = false };
  },[jump,gate.ready]);
  // If the island is already renderable before the ship has finished
  // accelerating, shorten the ramp instead of making the visitor wait.
  useEffect(()=>{
    if (jump === 'charging' && gate.ready && spooled) flight.rampBoost = true;
  },[jump,gate.ready,spooled]);
  useEffect(()=>{
    if (jump !== 'flash') return;
    // The flash is a real moment, not a state-machine tick.
    //
    // It used to last a flat 520 ms of wall clock on a renderer that may take
    // seconds per frame: the ship committed to `flash`, the reveal happened on
    // the parent's heartbeat, and whether a single frame was ever painted in
    // that state was pure luck. On a slow machine the visitor could go from
    // "crossing" straight to the island with no flash at all.
    //
    // Now the hold is counted in PRESENTED frames: two full frames are painted
    // with the flash visible before the handoff is reported, so the beat exists
    // on every machine. The wall-clock floor keeps a fast machine from blinking.
    flight.warp=false;
    flight.rampBoost=false;
    let frames=0, cancelled=false;
    const tick=()=>{
      if(cancelled) return;
      frames++;
      if(frames>=2) return finish();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // Hard ceiling: never let a stalled renderer keep the visitor in the flash.
    const timer=setTimeout(finish,flight.reduced?20:1400);
    function finish(){
      if(cancelled) return;
      cancelled=true;
      clearTimeout(timer);
      parent.postMessage({type:'ORBITA_SPACE_WARP_COMPLETE'},location.origin);
    }
    return ()=>{cancelled=true;clearTimeout(timer)};
  },[jump]);
  useEffect(()=>()=>{flight.warp=false},[]);
  const engage=useCallback(()=>{
    // Commit on the visitor's intent, not on the renderer: any assembly still
    // decoding keeps arriving while the ship is already accelerating.
    if(!live||jump!=='idle')return;
    setSpooled(false);setJump('charging');setStatus('Đang tăng tốc · chuẩn bị đảo Orbita…');flight.warp=true;
    parent.postMessage({type:'ORBITA_SPACE_ENGAGE'},location.origin);
  },[live,jump]);
  useEffect(()=>{ window.addEventListener('orbita-hx9-enter',engage); return ()=>window.removeEventListener('orbita-hx9-enter',engage); },[engage]);
  useEffect(()=>{const open=()=>setBriefOpen(true);window.addEventListener('orbita-hx9-brief',open);return ()=>window.removeEventListener('orbita-hx9-brief',open)},[]);
  return jsxs('div',{className:'app hx9-app','data-space-painted':painted?'true':'false','data-jump':jump,'data-island-ready':gate.ready?'true':'false',children:[
    h(SpaceScene,{}),
    jsxs('div',{className:'hx9-status'+(live?' hx9-status-ready':''),role:'status','aria-live':'polite',children:[
      h('div',{className:'hx9-eyebrow',children:'ORBITA · HX-9'}),
      h('div',{className:'hx9-title',children:'Hành trình đang hình thành'}),
      h('div',{className:'hx9-copy',children:jump === 'charging' ? 'Đang tăng tốc · chuẩn bị đảo Orbita…' : (jump==='crossing'?'Đang bám theo đảo Orbita…':gate.ready?'Đảo Orbita đã sẵn sàng · tiến vào':status)}),
      h('div',{className:'hx9-line',children:h('span',{})}),
      live && h('button',{type:'button',className:'hx9-enter',disabled:jump!=='idle',onClick:engage,children:jump!=='idle'?'ĐANG KHỞI HÀNH':'BƯỚC VÀO ORBITA'})
    ]}),
    live && h('p',{className:'hx9-sr-only',children:portfolio.name+'. '+portfolio.focus+'. '+portfolio.summary.join('. ')+'. '+portfolio.corava.title+': '+portfolio.corava.role+'. '+portfolio.music.title+': '+portfolio.music.role+'.'}),
    live && jump === 'idle' && jsxs('details',{className:'hx9-mobile-brief',open:briefOpen,onToggle:e=>setBriefOpen(e.currentTarget.open),children:[
      h('summary',{children:'HỒ SƠ & TÁC PHẨM'}),
      jsxs('div',{className:'hx9-mobile-brief-body',children:[
        h('strong',{className:'hx9-brief-name',children:portfolio.name}),
        h('p',{children:portfolio.focus+' — '+portfolio.headline}),
        ...portfolio.highlights.map(item=>jsxs('section',{className:'hx9-brief-item',children:[
          h('span',{className:'hx9-brief-category',children:item.category}),
          h('strong',{children:item.title}),h('p',{children:item.role}),
          item.url ? h('a',{href:item.url,target:'_blank',rel:'noopener noreferrer',children:item.linkLabel+' ↗'}) : h('span',{className:'hx9-brief-note',children:item.linkLabel})
        ]},item.title)),
        h('a',{className:'hx9-brief-demo',href:portfolio.project.url,target:'_blank',rel:'noopener noreferrer',children:'Chơi APEX CHAOS ↗'})
      ]})
    ]}),
    cockpitReady && jump === 'idle' && jsxs('nav',{className:'hx9-actions','aria-label':'Liên kết portfolio và liên hệ',children:[
      h('a',{href:portfolio.project.url,target:'_blank',rel:'noopener noreferrer',children:'CHƠI APEX CHAOS ↗'}),
      h('a',{href:portfolio.links.linkedin,target:'_blank',rel:'noopener noreferrer',children:'LIÊN HỆ LINKEDIN ↗'}),
      h('a',{href:portfolio.links.github,target:'_blank',rel:'noopener noreferrer',children:'GITHUB ↗'})
    ]}),
    h('div',{className:'flash','aria-hidden':'true'})
  ]});
}
