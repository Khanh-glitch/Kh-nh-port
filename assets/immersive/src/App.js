import { portfolio } from 'ship/portfolioData';
import { jsx as h, jsxs } from 'react/jsx-runtime';
import { useState, useEffect, useCallback } from 'react';
import SpaceScene from 'ship/components/SpaceScene';
import { flight } from 'ship/lib/flight';
export default function App() {
  const [status,setStatus]=useState('Đang mở không gian…');
  const [painted,setPainted]=useState(false);
  const [cockpitReady,setCockpitReady]=useState(false);
  const [gate,setGate]=useState(false);
  const [jump,setJump]=useState('idle');
  const [spooled,setSpooled]=useState(false);
  const [selection,setSelection]=useState('');
  const [reading,setReading]=useState(false);
  const [cameraMode,setCameraMode]=useState('dock');
  useEffect(()=>{const change=e=>setCameraMode(e.detail);window.addEventListener('orbita-camera-mode',change);return ()=>window.removeEventListener('orbita-camera-mode',change)},[]);
  useEffect(()=>{const change=e=>setReading(e.detail);window.addEventListener('orbita-reading-state',change);return ()=>window.removeEventListener('orbita-reading-state',change)},[]);
  const [journey,setJourney]=useState({progress:0,stage:'Đang mở không gian'});
  useEffect(()=>{window.dispatchEvent(new CustomEvent('orbita-exhibition-flight',{detail:jump}));},[jump]);
  useEffect(()=>{
    const progress=e=>{setStatus(e.detail);setPainted(true)};
    const msg=e=>{
      if(e.origin!==location.origin || e.source!==parent || e.data?.type!=='ORBITA_SPACE_READY')return;
      setGate(e.data.ready===true);
      const p=Number(e.data.progress);
      if(Number.isFinite(p))setJourney(previous=>{
        const progress=e.data.ready===true?100:Math.min(99,Math.max(previous.progress,Math.max(0,p)));
        const stage=typeof e.data.stage==='string'?e.data.stage:previous.stage;
        return progress===previous.progress&&stage===previous.stage?previous:{progress,stage};
      });
    };
    const ready=()=>setCockpitReady(true);
    window.addEventListener('orbita-hx9-progress',progress);window.addEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);window.addEventListener('message',msg);
    if(window.__orbitaSpacePainted)ready();
    return ()=>{window.removeEventListener('orbita-hx9-progress',progress);window.removeEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);window.removeEventListener('message',msg)};
  },[]);
  useEffect(()=>{
    if (jump !== 'charging') return;
    const timer=setTimeout(()=>setSpooled(true),flight.reduced?250:1900);
    return ()=>clearTimeout(timer);
  },[jump]);
  useEffect(()=>{
    // Elapsed wall time alone does not mean the flight has accelerated: the
    // simulation clamps its time step when frames are late. Require the real
    // animated speed as well as the genuine island frame and original lead.
    if (jump === 'charging' && gate && spooled) {
      let frame;
      const waitForSpeed=()=>{
        if (flight.reduced || flight.speed >= 9) setJump('flash');
        else frame=requestAnimationFrame(waitForSpeed);
      };
      waitForSpeed();
      return ()=>cancelAnimationFrame(frame);
    }
    if (jump === 'flash' && !gate) setJump('charging');
  },[jump,gate,spooled]);
  useEffect(()=>{
    if (jump !== 'flash' || !gate) return;
    const timer=setTimeout(()=>{
      flight.warp=false;
      // Stop ship rendering before the island's first continuous frame.
      // Resource destruction is a separate, deferred parent handshake.
      window.dispatchEvent(new Event('ORBITA_SPACE_PARK'));
      parent.postMessage({type:'ORBITA_SPACE_WARP_COMPLETE'},location.origin);
    },flight.reduced?20:520);
    return ()=>clearTimeout(timer);
  },[jump,gate]);
  useEffect(()=>()=>{flight.warp=false},[]);
  const engage=useCallback(()=>{
    if(!cockpitReady||jump!=='idle')return;
    setSpooled(false);setJump('charging');setStatus('Đang tăng tốc · chuẩn bị đảo Orbita…');flight.warp=true;
    parent.postMessage({type:'ORBITA_SPACE_ENGAGE'},location.origin);
  },[cockpitReady,jump]);
  useEffect(()=>{ window.addEventListener('orbita-hx9-enter',engage); return ()=>window.removeEventListener('orbita-hx9-enter',engage); },[engage]);
  useEffect(()=>{const change=e=>setSelection(e.detail.title);window.addEventListener('orbita-exhibition-selection',change);return ()=>window.removeEventListener('orbita-exhibition-selection',change)},[]);
  const command=value=>window.dispatchEvent(new CustomEvent('orbita-exhibition-command',{detail:value}));
  return jsxs('div',{className:'app hx9-app','data-reading':reading?'true':'false','data-space-painted':painted?'true':'false','data-jump':jump,'data-island-ready':gate?'true':'false',children:[
    h(SpaceScene,{}),
    jsxs('div',{className:'hx9-status'+(cockpitReady?' hx9-status-ready':''),role:'status','aria-live':cockpitReady?'off':'polite',children:[
      h('div',{className:'hx9-eyebrow',children:'ORBITA · HX-9'}),
      h('div',{className:'hx9-title',children:cockpitReady?'Một góc nhìn về Khánh.':'Hành trình đang hình thành'}),
      h('div',{className:'hx9-copy',children:jump === 'charging' ? 'Đang tăng tốc · chuẩn bị đảo Orbita…' : gate?'Phi thuyền sẵn sàng · Không gian Orbita đã mở':status}),
      cockpitReady && jsxs('div',{className:'hx9-journey',children:[
        h('strong',{children:((12000*(1-journey.progress/100))/1000).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1})+' km'}),
        h('span',{children:journey.stage})
      ]}),
      cockpitReady && h('div',{className:'hx9-line',role:'progressbar','aria-label':'Chuẩn bị đảo ORBITA','aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':Math.floor(journey.progress),children:h('span',{style:{width:journey.progress+'%'}})}),
      cockpitReady && h('button',{type:'button',className:'hx9-enter',disabled:jump!=='idle',onClick:engage,children:jump!=='idle'?'ĐANG KHỞI HÀNH':'BƯỚC VÀO ORBITA'})
    ]}),
    cockpitReady && h('p',{className:'hx9-sr-only','aria-live':'polite',children:selection||portfolio.person.name+'. '+portfolio.person.role.vi+'. '+portfolio.person.lead.vi}),
    cockpitReady && jump === 'idle' && jsxs('nav',{className:'hx9-actions','aria-label':'Điều khiển triển lãm trong cockpit',children:[
      h('button',{type:'button',className:'hx9-reading-toggle','aria-pressed':reading,onClick:()=>window.dispatchEvent(new Event('orbita-reading-toggle')),children:cameraMode==='all'?'E · GHẾ LÁI':'E · BA MÀN HÌNH'}),
      ...[[2,'HỒ SƠ'],[0,'TÁC PHẨM'],[3,'BẰNG CHỨNG']].map(([index,label])=>h('button',{type:'button','aria-pressed':cameraMode===index,onClick:()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:index})),children:label},String(index))),
      h('button',{type:'button',onClick:()=>command('reset'),children:'BỎ GHIM · ESC'}),
      h('button',{type:'button',onClick:()=>command('language'),children:'VI / EN'})
    ]}),
    h('div',{className:'flash','aria-hidden':'true'})
  ]});
}
