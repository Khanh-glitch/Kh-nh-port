import { engine, recordingPlayer } from '../lib/audio';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

type DuelState = {mode:string;phase:string;timer:number;round:number;wins:number[];hero:string;heroHP:number;heroMax:number;foe:string;foeHP:number;foeMax:number;winner:number|null};
type Duel = {roster:{id:string;name:string}[];levels:string[];configure:(hero:string,foe:string,level:number)=>boolean;canvas:HTMLCanvasElement;step:(dt:number)=>void;input:(code:string,down:boolean)=>void;clear:()=>void;restart:()=>void;state:()=>DuelState;sound:(on:boolean)=>void;dispose:()=>void};
const keys=['KeyW','KeyA','KeyS','KeyD','KeyJ','KeyK','Space','ShiftLeft','KeyF','KeyR'];
const controls=[['KeyW','↑'],['KeyA','←'],['KeyS','↓'],['KeyD','→'],['KeyJ','Đánh'],['KeyK','Kỹ năng'],['ShiftLeft','Né'],['Space','Nhảy'],['KeyF','Ōgi'],['KeyR','Tuyệt kỹ']] as const;

export default function HeroesDuel() {
  const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),game=useRef<Duel|null>(null),starting=useRef(false),mounted=useRef(true),visible=useRef(false),wakeGame=useRef<()=>void>(()=>{});
  const [status,setStatus]=useState<'ready'|'loading'|'play'|'error'>('ready'),[stats,setStats]=useState<DuelState|null>(null),[soundOn,setSoundOn]=useState(false),[roster,setRoster]=useState<{id:string;name:string}[]>([]),[levels,setLevels]=useState<string[]>([]),[hero,setHero]=useState('kaito'),[foe,setFoe]=useState('mihawk'),[level,setLevel]=useState(1);
  useEffect(()=>{mounted.current=true;let raf=0,last=0,lastHud=0;
    const wake=()=>{if(mounted.current&&game.current&&visible.current&&!document.hidden&&!raf)raf=requestAnimationFrame(frame)};
    const sleep=()=>{cancelAnimationFrame(raf);raf=0;last=0};
    const frame=(now:number)=>{raf=0;const g=game.current;if(!g||!visible.current||document.hidden)return;const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;g.step(dt);const c=canvas.current;if(c)c.getContext('2d')?.drawImage(g.canvas,0,0,c.width,c.height);if(now-lastHud>150){lastHud=now;setStats(g.state())}wake()};
    wakeGame.current=wake;
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting){sleep();game.current?.clear();game.current?.sound(false);setSoundOn(false)}else wake()},{threshold:.15});if(root.current)observer.observe(root.current);
    const hide=()=>{if(document.hidden){sleep();game.current?.clear();game.current?.sound(false);setSoundOn(false)}else wake()};document.addEventListener('visibilitychange',hide);
    return()=>{mounted.current=false;observer.disconnect();sleep();wakeGame.current=()=>{};document.removeEventListener('visibilitychange',hide);game.current?.dispose();game.current=null};
  },[]);
  const start=async()=>{if(starting.current||game.current)return;starting.current=true;recordingPlayer.pause();if(engine.playing)engine.stop();setStatus('loading');try{
    const href=new URL('../games/heroes-duel.js',import.meta.url).href;
    const module=await import(/* @vite-ignore */ href);const instance:Duel=module.createHeroesDuel();
    if(!mounted.current){instance.dispose();return}game.current=instance;wakeGame.current();setRoster(instance.roster);setLevels(instance.levels);setStats(instance.state());setStatus('play');root.current?.focus({preventScroll:true});
  }catch(error){console.error('Heroes Assemble:',error);if(mounted.current)setStatus('error')}finally{starting.current=false}};
  const keyboard=(e:KeyboardEvent<HTMLDivElement>,down:boolean)=>{if(!game.current||!keys.includes(e.code)||(e.target as HTMLElement).closest('button,select'))return;e.preventDefault();game.current.input(e.code,down)};
  const press=(e:PointerEvent<HTMLButtonElement>,code:string,down:boolean)=>{e.preventDefault();if(down){e.currentTarget.setPointerCapture(e.pointerId);root.current?.focus({preventScroll:true})}game.current?.input(code,down)};
  return <div ref={root} tabIndex={0} className="heroes-duel" onKeyDown={e=>keyboard(e,true)} onKeyUp={e=>keyboard(e,false)} onBlur={()=>game.current?.clear()} aria-label="Heroes Assemble. Chế độ đối kháng một đấu một với máy. Chọn bắt đầu, dùng WASD di chuyển, J đánh, K kỹ năng, Shift né, Space nhảy, F và R dùng tuyệt kỹ.">
    <div className="heroes-duel-head mono"><span><span className="text-c1">●</span> HEROES ASSEMBLE · 1V1 VỚI AI</span><span>BẢN XEM TRƯỚC · ĐANG PHÁT TRIỂN</span></div>
    <div className="heroes-duel-screen">
      <canvas ref={canvas} width={768} height={432} aria-hidden="true" />
      {status!=='play' && <div className="heroes-duel-cover"><div className="narrow heroes-duel-title">HEROES<br/>ASSEMBLE</div><p>Đối kháng 1v1 · đấu với máy</p>{status==='loading'?<span>Đang tải game…</span>:<button type="button" onClick={start}>{status==='error'?'Thử tải lại':'Bắt đầu trận'} →</button>}{status==='error'&&<p>Không tải được game. Hãy thử lại.</p>}</div>}
      {stats&&<div className="heroes-duel-hud" aria-hidden="true"><div><b>{stats.hero}</b><span className="heroes-hp"><i style={{width:`${Math.max(0,stats.heroHP/stats.heroMax)*100}%`}} /></span></div><div className="heroes-clock"><b>{stats.timer}</b><small>HIỆP {stats.round}</small></div><div className="heroes-foe"><b>{stats.foe}</b><span className="heroes-hp"><i style={{width:`${Math.max(0,stats.foeHP/stats.foeMax)*100}%`}} /></span></div></div>}
      {stats?.mode==='duelEnd'&&<div className="heroes-duel-result"><strong>{stats.wins[0]>stats.wins[1]?'CHIẾN THẮNG':'KẾT THÚC TRẬN'}</strong><button type="button" onClick={()=>game.current?.restart()}>Chơi lại</button></div>}
    </div>
    {status==='play'&&<div className="heroes-duel-setup" role="group" aria-label="Chọn trận đấu mới">
      <label>Đấu sĩ <select value={hero} onChange={e=>setHero(e.target.value)}>{roster.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label>Đối thủ <select value={foe} onChange={e=>setFoe(e.target.value)}>{roster.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label>Độ khó <select value={level} onChange={e=>setLevel(Number(e.target.value))}>{levels.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>
      <button type="button" onClick={()=>{game.current?.configure(hero,foe,level);root.current?.focus({preventScroll:true})}}>Bắt đầu trận mới ↻</button>
    </div>}
    <p className="mono heroes-duel-help">W A S D DI CHUYỂN · J ĐÁNH · K KỸ NĂNG · SHIFT NÉ · SPACE NHẢY · F / R TUYỆT KỸ</p>
    {status==='play'&&<div className="heroes-controls" role="group" aria-label="Điều khiển trận đấu">{controls.map(([code,label])=><button key={code} type="button" aria-label={label} onPointerDown={e=>press(e,code,true)} onPointerUp={e=>press(e,code,false)} onPointerCancel={e=>press(e,code,false)} onKeyDown={e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();game.current?.input(code,true)}}} onKeyUp={e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();game.current?.input(code,false)}}}>{label}</button>)}</div>}
    <p className="heroes-duel-note">Bản xem trước 1v1 với AI từ demo trước; không phải toàn bộ game. {status==='play' && <button type="button" onClick={()=>{const next=!soundOn;if(next){recordingPlayer.pause();if(engine.playing)engine.stop()}game.current?.sound(next);setSoundOn(next)}}>Âm thanh: {soundOn?'Bật':'Tắt'}</button>}</p>
  </div>;
}
