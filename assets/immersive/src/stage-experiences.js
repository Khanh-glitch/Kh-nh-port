import {file,localWork,projectStage} from './recruiter-catalog.js?v=orientation6';
import {say} from './deck-locale.js';

// Public media shipped alongside dist-pages / dist from source/public and assets/.
// Every optional asset gracefully hides/falls back via error handlers if unavailable.
const siteAsset=rel=>new URL('../../../'+rel,import.meta.url).href;
const stageAsset=rel=>new URL('../../stage/'+rel,import.meta.url).href;

const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const btn=(txt,fn,cls)=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b;};
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
const safeUrl=url=>{try{const u=new URL(url,location.href);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
const fmtTime=sec=>{
 if(!Number.isFinite(sec)||sec<0)return '0:00';
 const s=Math.floor(sec),m=Math.floor(s/60),r=s%60;
 return m+':'+String(r).padStart(2,'0');
};

const MUSIC_MEDIA={
 'mua-ha-thu-18':{
  audio:siteAsset('reality/mua-ha-thu-18.mp3'),
  video:siteAsset('portfolio/films/mua-ha.mp4'),
  cue:114,
  cueLabel:['1:54 · Điểm nhấn','1:54 · Highlight'],
  atmosphere:'rain',
  subtitle:['Bản thu & video tại UEH','Recording & video filmed at UEH'],
 },
 'neu-ngay-mai':{
  video:siteAsset('portfolio/films/ngay-mai.mp4'),
  cue:82,
  cueLabel:['1:22 · Điểm nhấn','1:22 · Highlight'],
  atmosphere:'ember',
  subtitle:['Hồ Đá Chà Gươm · Spotify · 2026','With Hồ Đá Chà Gươm · Spotify · 2026'],
 },
};

const LIVE_GALLERY_FRAMES=[
 {src:file('live-performance.webp'),label:'01'},
 ...Array.from({length:8},(_,i)=>{const n=String(i+1).padStart(2,'0');return {src:siteAsset(`portfolio/performance/stage-${n}-panel.jpg`),label:String(i+2).padStart(2,'0')};})
];

const VNG_GALLERY_FRAMES=[
 {src:file('prompt-to-play-vnggames.webp'),cap:['Tổng quan cuộc thi','Jam overview']},
 {src:siteAsset('portfolio/vng/5dm43165.jpg'),cap:['Khoảnh khắc tại sự kiện','On-site session']},
 {src:siteAsset('portfolio/vng/5dm43321.jpg'),cap:['Phát triển nguyên mẫu','Prototyping']},
 {src:siteAsset('portfolio/vng/imj_0055.jpg'),cap:['Trình bày ý tưởng','Pitch session']},
 {src:siteAsset('portfolio/vng/imj_1206.jpg'),cap:['Làm việc nhóm','Team collaboration']},
];

const GAME_AMBIENT={
 'ripple':file('deck-ripple-30s.mp4'),
 'heroes-assemble':file('heroes-gameplay-v2-preview.mp4'),
 'ragnarok-the-last-island':file('ragnarok-gameplay-v2-preview.mp4'),
 'prompt-to-play-vnggames':siteAsset('portfolio/films/coravamaris.mp4'),
};

const STAGE_DATES={
 'mot-chut-yeu-thuong-3':{num:'08.01',venue:'Nhà hát Bến Thành · 2026',photos:[
  {src:file('mot-chut-yeu-thuong-3.webp'),label:['Sân khấu','Stage']},
  {src:stageAsset('mcyt-crew-stage.jpg'),label:['Hậu trường','Crew & stage']},
 ]},
 'ban-giao-huong-xanh':{num:'28.04',venue:'Chương trình nghệ thuật · 2026',credit:['Ảnh bối cảnh lễ khai mạc: Hoàng Triều / NLĐ','Opening-ceremony context: Hoàng Triều / NLĐ'],photos:[
  {src:file('ban-giao-huong-xanh-context.jpg'),label:['Lễ khai mạc','Opening ceremony'],alt:'Lễ khai mạc Tháng Công nhân 28.04.2026 — ảnh bối cảnh sự kiện, không phải ảnh tiết mục Bản Giao Hưởng Xanh'},
 ]},
 'get-downtown-2023':{num:'09.12',venue:'Live concert · UEH · 2023',credit:['Ảnh tư liệu: Youth UEH','Photography: Youth UEH'],photos:[
  {src:file('get-downtown-2023.png'),label:['Sân khấu','Stage']},
  {src:file('get-downtown-2023-wide.jpg'),label:['Toàn cảnh','Wide shot']},
 ]},
};

function makeAmbientVideo(src,cls='sx-ambient-video'){
 const v=el('video',cls);
 v.muted=v.defaultMuted=true;v.loop=true;v.playsInline=true;v.preload='metadata';
 v.setAttribute('aria-hidden','true');
 v.addEventListener('error',()=>v.remove(),{once:true});
 v.addEventListener('canplay',()=>{v.dataset.ready='true';if(!reduced()&&!document.hidden)void v.play().catch(()=>{});},{once:true});
 v.src=src;
 return v;
}

function attachVisibilityPause(mediaList){
 const onVis=()=>{
  for(const m of mediaList){
   if(!m||!m.isConnected)continue;
   if(document.hidden){m.pause();}
   else if(m.dataset.ambient==='true'&&!reduced()){void m.play().catch(()=>{});}
  }
 };
 document.addEventListener('visibilitychange',onVis);
 return ()=>document.removeEventListener('visibilitychange',onVis);
}

/** Music experience for Mùa Hạ Thứ 18 and Nếu Ngày Mai:
 *  real audio/video playback, real Web Audio AnalyserNode harmonic bars,
 *  and direct jump to the owner's curated highlight cue. */
function mountMusicStage(container,w,spec,openExternalOrMedia,notice){
 const root=el('div','sx-stage sx-music sx-atmo-'+spec.atmosphere);
 const cleanups=[],mediaList=[];
 // Atmospheric moving or photographic layer.
 const backdrop=el('div','sx-music-backdrop');
 if(spec.atmosphere==='ember'&&w.image){
  const bg=el('img','sx-music-blur');bg.src=file(w.image);bg.alt='';bg.decoding='async';bg.draggable=false;backdrop.append(bg);
 }else if(spec.video&&!reduced()){
  const amb=makeAmbientVideo(spec.video,'sx-music-ambient');amb.dataset.ambient='true';backdrop.append(amb);mediaList.push(amb);
 }
 backdrop.append(el('div','sx-music-wash'));
 root.append(backdrop);

 const body=el('div','sx-music-body');
 // Optional artwork crest or vinyl resonance emblem.
 const emblem=el('div','sx-music-emblem');
 if(w.image){
  const art=el('img','sx-music-jacket');art.src=file(w.image);art.alt=w.name;art.decoding='async';art.draggable=false;
  art.addEventListener('error',()=>art.remove(),{once:true});
  emblem.append(art);
 }else{
  const disc=el('div','sx-resonance-disc');
  disc.setAttribute('aria-hidden','true');
  for(let r=0;r<4;r++)disc.append(el('span','sx-ring sx-ring-'+r));
  disc.append(el('span','sx-disc-num','18'));
  emblem.append(disc);
 }

 const info=el('div','sx-music-info');
 info.append(el('span','sx-tag',say('TÁC PHẨM ÂM NHẠC','ORIGINAL MUSIC')+(w.year?' · '+w.year:'')));
 const title=el('h3','sx-display-serif',w.name);
 const sub=el('p','sx-music-sub',say(spec.subtitle[0],spec.subtitle[1]));
 const lead=w.hook?el('p','sx-music-hook',w.hook):null;
 info.append(title,sub);
 if(lead)info.append(lead);

 // Mode switch: Audio/Spectrum ↔ Original local video.
 const modes=el('div','sx-music-modes');
 let mode='listen';
 let audioEl=null,audioCtx=null,analyser=null,freqData=null,rafId=0,playing=false,audioFailed=false;
 const BAR_COUNT=34;
 const spectrum=el('div','sx-spectrum');spectrum.setAttribute('aria-hidden','true');
 const bars=[];
 const idleCurve=i=>{
  const x=i/(BAR_COUNT-1),env=Math.sin(x*Math.PI);
  return .14+env*(.24+.14*Math.sin(x*13.5)+.09*Math.cos(x*7.2));
 };
 for(let i=0;i<BAR_COUNT;i++){
  const bar=el('i','sx-bar');
  bar.style.transform=`scaleY(${idleCurve(i).toFixed(3)})`;
  spectrum.append(bar);bars.push(bar);
 }

 const filmWrap=el('div','sx-music-film');filmWrap.hidden=true;
 const filmSlot=el('div','sx-music-film-slot');filmWrap.append(filmSlot);

 // Bottom tactile audio console (for MP3 or video-audio stream).
 const playerBar=el('div','sx-audio-bar');
 const playBtn=btn('▶',()=>togglePlay(),'sx-play-orb');
 playBtn.setAttribute('aria-label',say('Phát nhạc','Play audio'));
 const timeCur=el('span','sx-time','0:00');
 const timeDur=el('span','sx-time sx-time-dim','--:--');
 const rail=el('div','sx-rail');rail.setAttribute('role','slider');rail.tabIndex=0;
 rail.setAttribute('aria-label',say('Thanh tiến độ phát nhạc','Audio playback progress'));
 const railFill=el('span','sx-rail-fill');
 const cueDot=el('span','sx-rail-cue');cueDot.hidden=true;
 rail.append(railFill,cueDot);
 const cueBtn=btn(say(spec.cueLabel[0],spec.cueLabel[1]),()=>jumpToCue(),'sx-cue-pill');
 const statusNote=el('span','sx-music-status','');statusNote.setAttribute('role','status');
 playerBar.append(playBtn,timeCur,rail,timeDur,cueBtn);

 function ensureAudio(){
  if(audioEl||audioFailed)return audioEl;
  const src=spec.audio||spec.video;
  const m=document.createElement(spec.audio?'audio':'video');
  m.preload='metadata';m.playsInline=true;m.crossOrigin='anonymous';
  m.addEventListener('loadedmetadata',()=>{
   timeDur.textContent=fmtTime(m.duration);
   if(Number.isFinite(m.duration)&&m.duration>spec.cue){
    cueDot.hidden=false;
    cueDot.style.left=(spec.cue/m.duration*100).toFixed(2)+'%';
   }
  });
  m.addEventListener('timeupdate',()=>{
   timeCur.textContent=fmtTime(m.currentTime);
   const pct=m.duration>0?Math.max(0,Math.min(100,m.currentTime/m.duration*100)):0;
   railFill.style.width=pct.toFixed(2)+'%';
   rail.setAttribute('aria-valuenow',String(Math.round(pct)));
  });
  m.addEventListener('play',()=>{playing=true;root.dataset.playing='true';playBtn.textContent='❚❚';playBtn.setAttribute('aria-label',say('Tạm dừng','Pause'));startWave();});
  m.addEventListener('pause',()=>{playing=false;delete root.dataset.playing;playBtn.textContent='▶';playBtn.setAttribute('aria-label',say('Phát nhạc','Play'));stopWave();});
  m.addEventListener('ended',()=>{playing=false;delete root.dataset.playing;playBtn.textContent='▶';stopWave();});
  m.addEventListener('error',()=>{
   audioFailed=true;playing=false;delete root.dataset.playing;playBtn.textContent='▶';stopWave();
   statusNote.textContent=say('Không phát được tệp cục bộ. Mở liên kết gốc ở màn 03.','Local audio unavailable. Open the original link on screen 03.');
  },{once:true});
  m.src=src;
  audioEl=m;mediaList.push(m);
  return m;
 }
 function ensureAnalyser(){
  if(analyser||reduced()||!audioEl)return;
  try{
   const AC=window.AudioContext||window.webkitAudioContext;
   if(!AC)return;
   audioCtx=new AC();
   const source=audioCtx.createMediaElementSource(audioEl);
   analyser=audioCtx.createAnalyser();analyser.fftSize=128;analyser.smoothingTimeConstant=.82;
   source.connect(analyser);analyser.connect(audioCtx.destination);
   freqData=new Uint8Array(analyser.frequencyBinCount);
  }catch{analyser=null;}
 }
 function startWave(){
  if(rafId||reduced())return;
  const tick=()=>{
   rafId=0;
   if(!playing||!root.isConnected)return;
   if(analyser&&freqData){
    analyser.getByteFrequencyData(freqData);
    for(let i=0;i<BAR_COUNT;i++){
     const idx=Math.min(freqData.length-1,Math.floor(i*freqData.length*.72/BAR_COUNT)+1);
     const v=.12+(freqData[idx]/255)*.92;
     bars[i].style.transform=`scaleY(${v.toFixed(3)})`;
    }
   }else{
    const now=performance.now()*.003;
    for(let i=0;i<BAR_COUNT;i++){
     const v=idleCurve(i)+.16*Math.sin(now+i*.42);
     bars[i].style.transform=`scaleY(${Math.max(.1,Math.min(1,v)).toFixed(3)})`;
    }
   }
   rafId=requestAnimationFrame(tick);
  };
  rafId=requestAnimationFrame(tick);
 }
 function stopWave(){
  if(rafId){cancelAnimationFrame(rafId);rafId=0;}
  for(let i=0;i<BAR_COUNT;i++)bars[i].style.transform=`scaleY(${idleCurve(i).toFixed(3)})`;
 }
 function togglePlay(){
  const m=ensureAudio();if(!m)return;
  if(!m.paused){m.pause();return;}
  statusNote.textContent='';
  ensureAnalyser();
  if(audioCtx?.state==='suspended')void audioCtx.resume().catch(()=>{});
  void m.play().catch(()=>{
   statusNote.textContent=say('Trình duyệt chặn tự phát. Nhấn lại nút phát.','Playback blocked by browser. Tap play again.');
  });
 }
 function jumpToCue(){
  if(mode==='film'){
   const v=filmSlot.querySelector('video');
   if(v){try{v.currentTime=spec.cue;}catch{}void v.play().catch(()=>{});}
   return;
  }
  const m=ensureAudio();if(!m)return;
  const seek=()=>{try{if(!Number.isFinite(m.duration)||m.duration>spec.cue)m.currentTime=spec.cue;}catch{}};
  if(m.readyState>=1)seek();else m.addEventListener('loadedmetadata',seek,{once:true});
  if(m.paused)togglePlay();
 }
 rail.addEventListener('click',e=>{
  const m=ensureAudio();if(!m||!Number.isFinite(m.duration)||m.duration<=0)return;
  const r=rail.getBoundingClientRect();
  const frac=Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width)));
  m.currentTime=frac*m.duration;
 });
 rail.addEventListener('keydown',e=>{
  const m=ensureAudio();if(!m||!Number.isFinite(m.duration)||m.duration<=0)return;
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
   e.preventDefault();e.stopPropagation();
   m.currentTime=Math.max(0,Math.min(m.duration,m.currentTime+(e.code==='ArrowRight'?5:-5)));
  }
 });

 const btnListen=btn(say('♫ Nghe & sóng âm','♫ Listen'),()=>setMode('listen'),'sx-pill');
 const btnFilm=spec.video?btn(say('▶ Xem video gốc','▶ Original video'),()=>setMode('film'),'sx-pill'):null;
 const setMode=next=>{
  if(next===mode)return;
  mode=next;
  btnListen.setAttribute('aria-pressed',String(mode==='listen'));
  btnFilm?.setAttribute('aria-pressed',String(mode==='film'));
  if(mode==='film'){
   audioEl?.pause();
   body.hidden=true;playerBar.hidden=true;filmWrap.hidden=false;
   filmSlot.replaceChildren();
   const v=el('video','sd-player');
   v.controls=true;v.playsInline=true;v.preload='auto';
   if(w.image)v.poster=file(w.image);
   v.addEventListener('error',()=>{
    filmSlot.replaceChildren(el('p','sx-fallback-note',say('Không tải được video cục bộ. Quay lại chế độ nghe hoặc mở liên kết gốc ở màn 03.','Local video could not load. Return to listen mode or open the original link on screen 03.')));
   },{once:true});
   v.src=spec.video;
   const overlayBack=el('div','sx-film-bar');
   overlayBack.append(
    btn(say('← Sóng âm','← Listen view'),()=>setMode('listen'),'sx-pill'),
    btn(say(spec.cueLabel[0],spec.cueLabel[1]),()=>jumpToCue(),'sx-cue-pill')
   );
   filmSlot.append(v,overlayBack);
   mediaList.push(v);
   void v.play().catch(()=>{});
  }else{
   const v=filmSlot.querySelector('video');
   if(v){v.pause();v.removeAttribute('src');v.load();}
   filmSlot.replaceChildren();filmWrap.hidden=true;body.hidden=false;playerBar.hidden=false;
  }
 };
 btnListen.setAttribute('aria-pressed','true');
 btnFilm?.setAttribute('aria-pressed','false');
 modes.append(btnListen);if(btnFilm)modes.append(btnFilm);
 btnListen.title=say('Nghe bản thu · Có không gian UEH tại Cây Đàn trên đảo','Listen to recording · Full UEH scene at the Piano on the island');
 info.append(modes,spectrum);
 if(notice)info.append(el('p','sd-notice',notice));
 info.append(statusNote);

 body.append(emblem,info);
 root.append(body,playerBar,filmWrap);
 container.append(root);
 cleanups.push(attachVisibilityPause(mediaList));
 return ()=>{
  stopWave();
  for(const fn of cleanups)fn();
  for(const m of mediaList){try{m.pause();m.removeAttribute('src');m.load();}catch{}}
  if(audioCtx&&audioCtx.state!=='closed')void audioCtx.close().catch(()=>{});
  audioCtx=null;analyser=null;audioEl=null;
 };
}

/** Curated live concert contact sheet using real local performance photography. */
function mountPhotoSheetStage(container,w,notice,onPhoto){
 const root=el('div','sx-stage sx-gallery');
 let current=0;
 const mainImg=el('img','sx-gallery-hero');mainImg.alt=w.name;mainImg.decoding='async';mainImg.draggable=false;
 const scrim=el('div','sx-gallery-scrim');
 const caption=el('div','sx-gallery-copy');
 const counter=el('span','sx-tag','');
 caption.append(counter,el('h3','sx-display-serif',w.hook||w.name));
 if(notice)caption.append(el('p','sd-notice',notice));
 caption.append(el('p','sx-gallery-note',say('Trích tuyển khung hình thật · Toàn bộ 28 ảnh trưng bày tại Performance Gallery trên Đảo.','Selected live frames · All 28 photographs live in the Performance Gallery orb on the Island.')));

 const rail=el('div','sx-thumb-rail');rail.setAttribute('role','tablist');rail.setAttribute('aria-label',say('Khung ảnh biểu diễn','Performance frames'));
 const items=[];
 const select=idx=>{
  const live=items.filter(x=>!x.dead);if(!live.length)return;
  current=((idx%live.length)+live.length)%live.length;
  const target=live[current];
  mainImg.src=target.src;
  counter.textContent=say('ẢNH BIỂU DIỄN','LIVE FRAME')+` · ${String(current+1).padStart(2,'0')} / ${String(live.length).padStart(2,'0')}`;
  live.forEach((it,i)=>it.button.setAttribute('aria-selected',String(i===current)));
 };
 for(const frame of LIVE_GALLERY_FRAMES){
  const item={src:frame.src,dead:false,button:null};
  const b=el('button','sx-thumb');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-label',say('Ảnh ','Frame ')+frame.label);
  const im=el('img');im.src=frame.src;im.alt='';im.loading='lazy';im.decoding='async';im.draggable=false;
  im.addEventListener('error',()=>{item.dead=true;b.remove();select(current);},{once:true});
  b.addEventListener('click',()=>select(items.filter(x=>!x.dead).indexOf(item)));
  b.append(im);rail.append(b);item.button=b;items.push(item);
 }
 root.append(mainImg,scrim,caption,rail,btn(say('⤢ Xem ảnh','⤢ View photo'),()=>onPhoto?.(items.filter(x=>!x.dead).map(x=>({src:x.src,alt:w.name})),current),'sx-photo-open'));
 container.append(root);
 select(0);
 return ()=>{};
}

/** Theatrical live-production playbill inheriting the spirit of Một Chút Yêu Thương 3. */
function mountTheatreStage(container,w,notice,onPhoto){
 const meta=STAGE_DATES[w.id]||{num:w.year||'LIVE',venue:w.tagline||''};
 const root=el('div','sx-stage sx-theatre'+(meta.photos?' has-photo':' is-playbill'));
 const beam=el('div','sx-theatre-beam');beam.setAttribute('aria-hidden','true');
 root.append(beam);
 let heroImg=null,photoIndex=0;
 const switcher=el('div','sx-theatre-switch');
 if(meta.photos){
  heroImg=el('img','sx-theatre-photo');heroImg.alt=meta.photos[0].alt||w.name;heroImg.decoding='async';heroImg.draggable=false;
  heroImg.src=meta.photos[0].src;
  root.append(heroImg);
  meta.photos.forEach((p,i)=>{
   const b=btn(String(i+1).padStart(2,'0')+' '+say(p.label[0],p.label[1]),()=>{
    photoIndex=i;heroImg.src=p.src;heroImg.alt=p.alt||w.name;
    switcher.querySelectorAll('button').forEach((x,j)=>x.setAttribute('aria-pressed',String(j===i)));
   },'sx-pill');
   b.setAttribute('aria-pressed',String(i===0));
   const probe=new Image();probe.onerror=()=>b.remove();probe.src=p.src;
   switcher.append(b);
  });
 }else{
  const ghost=el('div','sx-playbill-num',meta.num);ghost.setAttribute('aria-hidden','true');
  root.append(ghost);
 }
 root.append(el('div','sx-theatre-veil'));
 const layout=el('div','sx-theatre-copy');
 const topRow=el('div','sx-theatre-meta');
 topRow.append(el('span','sx-tag',say('SÂN KHẤU & SỰ KIỆN','STAGE PRODUCTION')+' · '+meta.venue));
 if(meta.photos){if(meta.photos.length>1)topRow.append(switcher);root.append(btn(say('⤢ Xem ảnh','⤢ View photo'),()=>onPhoto?.(meta.photos.map(p=>({src:p.src,alt:p.alt||w.name})),photoIndex),'sx-photo-open'));}
 const heading=el('h3','sx-display-serif',w.name);
 const hook=w.hook?el('p','sx-theatre-hook',w.hook):null;
 const cues=el('div','sx-cue-strip');
 const points=(w.points||[]).slice(0,3);
 points.forEach((pt,i)=>{
  const cell=el('div','sx-cue-cell');
  cell.append(el('span','sx-cue-idx','CUE 0'+(i+1)),el('p',null,pt));
  cues.append(cell);
 });
 if(!meta.photos&&!points.length){
  cues.append(el('p','sx-archival-note',say('Hồ sơ lưu trữ đêm diễn · Chưa kèm ảnh tại buồng lái.','Archival stage programme · No photographs bundled in cockpit.')));
 }else if(!meta.photos){
  layout.append(topRow,heading);if(hook)layout.append(hook);
  layout.append(el('p','sx-archival-note',say('Playbill lưu trữ · Chưa kèm ảnh sân khấu tại buồng lái.','Archival playbill · Stage photography not bundled here.')));
  layout.append(cues);
 }
 if(meta.photos){
  layout.append(topRow,heading);if(hook)layout.append(hook);if(points.length)layout.append(cues);
 }
 if(notice)layout.append(el('p','sd-notice',notice));
 if(meta.credit)layout.append(el('p','sx-archival-note sx-photo-credit',say(...meta.credit)));
 root.append(layout);
 container.append(root);
 return ()=>{};
}

/** Interactive Game Stage with optional silent local ambient motion loop,
 *  authentic VNG jam filmstrip, and crisp playable/capture actions. */
function mountGameStage(container,w,onPlay,onPlayClip,notice){
 const s=projectStage(w);
 const root=el('div','sx-stage sx-game');
 const mediaList=[];
 const visual=el('div','sx-game-visual');
 const posterSrc=w.image||w.cover||w.jacket;
 const poster=posterSrc?el('img','sd-preview-image sx-game-poster'):null;
 if(poster){poster.src=file(posterSrc);poster.alt=w.name;poster.decoding='async';poster.draggable=false;poster.addEventListener('error',()=>poster.remove(),{once:true});visual.append(poster);}
 const ambientSrc=GAME_AMBIENT[w.id];
 if(ambientSrc&&!reduced()&&w.id!=='prompt-to-play-vnggames'){
  const amb=makeAmbientVideo(ambientSrc,'sx-game-ambient');amb.dataset.ambient='true';
  visual.append(amb);mediaList.push(amb);
 }
 const reticle=el('div','sx-frame-marks');reticle.setAttribute('aria-hidden','true');
 visual.append(reticle);

 const copy=el('div','sx-game-overlay');
 const left=el('div','sx-game-copy');
 const badges=el('div','sx-game-badges');
 badges.append(el('span','sx-tag',s.tag));
 if(w.tagline)badges.append(el('span','sx-meta-sep',w.tagline));
 left.append(badges,el('h3',null,s.heading||w.name));
 if(notice)left.append(el('p','sd-notice',notice));

 const actions=el('div','sx-game-actions');
 if(w.id==='ripple'){
  actions.append(btn(say('▷ Clip 30s','▷ 30s reel'),()=>onPlayClip(file('deck-ripple-30s.mp4'),w.name+' · 30s'),'sx-pill'));
 }
 if(w.id==='prompt-to-play-vnggames'){
  actions.append(btn(say('▶ Clip nguyên mẫu','▶ Prototype reel'),()=>onPlayClip(siteAsset('portfolio/films/coravamaris.mp4'),'CoravaMaris · VNGGames'),'sd-play sx-cta'));
  const strip=el('div','sx-vng-strip');
  VNG_GALLERY_FRAMES.forEach((f,i)=>{
   const b=el('button','sx-vng-dot');b.type='button';b.setAttribute('aria-pressed',String(i===0));
   b.title=say(f.cap[0],f.cap[1]);
   const th=el('img');th.src=f.src;th.alt='';th.loading='lazy';th.decoding='async';
   th.addEventListener('error',()=>b.remove(),{once:true});
   b.addEventListener('click',()=>{
    if(poster)poster.src=f.src;
    strip.querySelectorAll('button').forEach((x,j)=>x.setAttribute('aria-pressed',String(j===i)));
   });
   b.append(th);strip.append(b);
  });
  root.append(strip);
 }else if(w.kind==='play'&&safeUrl(w.target)){
  actions.append(btn(say('▶ Chơi trực tiếp','▶ Play live'),onPlay,'sd-play sx-cta'));
 }else if(w.clip||w.embed){
  const playUrl=safeUrl(w.playUrl);
  actions.append(btn(say('▶ Xem gameplay','▶ Watch gameplay'),onPlay,playUrl?'sx-pill':'sd-play sx-cta'));
  if(playUrl){
   const play=el('a','sd-play sx-cta',say('Chơi demo trên itch.io ↗','Play demo on itch.io ↗'));
   play.href=playUrl;play.target='_blank';play.rel='noopener noreferrer';actions.append(play);
  }
 }
 copy.append(left,actions);
 root.append(visual,copy);
 container.append(root);
 const offVis=attachVisibilityPause(mediaList);
 return ()=>{offVis();for(const m of mediaList){try{m.pause();m.removeAttribute('src');m.load();}catch{}}};
}

/** Digital Products & EventFlow interactive truthful workflow schematic. */
function mountProductStage(container,w,notice){
 if(w.id==='eventflow'){
  const root=el('div','sx-stage sx-blueprint');
  const nodes=[
   {n:'01',title:['Brief sự kiện','Event brief'],detail:['Thu thập yêu cầu, bối cảnh và mục tiêu từ khách hàng trước khi tách việc.','Capture client requirements, context and goals before scoping.']},
   {n:'02',title:['Phạm vi & BOQ','Scope & BOQ'],detail:['Chuyển brief thành nhu cầu sản xuất và danh mục hạng mục (BOQ) có cấu trúc.','Translate the brief into production needs and a structured BOQ.']},
   {n:'03',title:['Định giá có kiểm soát','Controlled pricing'],detail:['Kiểm soát cấu trúc chi phí gắn trực tiếp với từng hạng mục thực tế.','Keep costing directly anchored to each verified line item.']},
   {n:'04',title:['Rà soát & bàn giao','Review & handoff'],detail:['Kiểm tra lại toàn bộ phạm vi và báo giá trước khi gửi đi.','Audit scope and quotation prior to external handoff.']},
  ];
  let sel=0;
  root.append(el('span','sx-tag',say('KIẾN TRÚC QUY TRÌNH · ĐANG TÁI CẤU TRÚC','WORKFLOW ARCHITECTURE · IN REBUILD')));
  root.append(el('h3',null,w.name+' — '+(w.tagline||'')));
  const track=el('div','sx-bp-track');
  const detailBox=el('div','sx-bp-detail');
  const detailNum=el('span','sx-tag',''),detailCopy=el('p',null,'');
  detailBox.append(detailNum,detailCopy);
  const buttons=nodes.map((node,i)=>{
   const b=el('button','sx-bp-node');b.type='button';
   b.append(el('span','sx-bp-num',node.n),el('strong',null,say(node.title[0],node.title[1])));
   b.addEventListener('click',()=>pick(i));
   track.append(b);
   return b;
  });
  function pick(i){
   sel=i;
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
   detailNum.textContent=`${nodes[i].n} / ${say(nodes[i].title[0],nodes[i].title[1])}`;
   detailCopy.textContent=say(nodes[i].detail[0],nodes[i].detail[1]);
  }
  pick(0);
  root.append(track,detailBox);track.setAttribute('aria-description',say('Chọn từng bước để xem quy trình; chưa có bản chơi công khai.','Choose a step to inspect the workflow; no public build is embedded.'));
  if(notice)root.append(el('p','sd-notice',notice));
  container.append(root);
  return ()=>{};
 }
 // MathPath & photographed digital products: clean optical viewport card.
 const root=el('div','sx-stage sx-product');
 const frame=el('div','sx-browser-frame');
 const bar=el('div','sx-browser-bar');
 bar.append(el('i'),el('i'),el('i'),el('span','sx-browser-url',safeUrl(w.source)?new URL(w.source).host:w.name));
 frame.append(bar);
 if(w.image){
  const im=el('img','sx-browser-img');im.src=file(w.image);im.alt=w.name;im.decoding='async';im.draggable=false;
  frame.append(im);
 }
 const copy=el('div','sx-product-foot');
 const left=el('div');
 left.append(el('span','sx-tag',projectStage(w).tag),el('h3',null,w.hook||w.name));
 if(notice)left.append(el('p','sd-notice',notice));
 copy.append(left);
 if(safeUrl(w.source)){
  const a=el('a','sd-play sx-cta',say('Mở ứng dụng ↗','Open web app ↗'));
  a.href=safeUrl(w.source);a.target='_blank';a.rel='noopener noreferrer';
  copy.append(a);
 }
 root.append(frame,copy);
 container.append(root);
 return ()=>{};
}

/** Editorial monograph specimen for research & mentoring records. */
function mountResearchStage(container,w,notice){
 const root=el('div','sx-stage sx-research');
 root.append(el('span','sx-tag',say('NGHIÊN CỨU & HỆ PHƯƠNG PHÁP','RESEARCH & INQUIRY')+(w.year?' · '+w.year:'')));
 root.append(el('h3','sx-display-serif',w.hook||w.name));
 if(w.id==='ai-event-visual-research'){
  const tabs=el('div','sx-lens-tabs');
  const panel=el('p','sx-research-body','');
  const lenses=[
   {label:['Nhà sản xuất sự kiện','Event producers'],copy:['Cách đội ngũ sáng tạo & vận hành đánh giá hình ảnh quảng bá do AI tạo sinh trong quy trình truyền thông tại TP.HCM.','How production & creative teams evaluate generative AI event promotional visuals in Ho Chi Minh City workflows.']},
   {label:['Người tham dự','Event attendees'],copy:['Cách khán giả tiếp nhận, cảm nhận độ tin cậy và phản hồi trước cùng nhóm hình ảnh quảng bá sự kiện đó.','How audiences interpret, perceive credibility, and respond to the same promotional visuals.']},
  ];
  const btns=lenses.map((l,i)=>{
   const b=btn(say(l.label[0],l.label[1]),()=>{
    btns.forEach((x,j)=>x.setAttribute('aria-pressed',String(j===i)));
    panel.textContent=say(l.copy[0],l.copy[1]);
   },'sx-pill');
   b.setAttribute('aria-pressed',String(i===0));
   tabs.append(b);return b;
  });
  panel.textContent=say(lenses[0].copy[0],lenses[0].copy[1]);
  root.append(tabs,panel,el('p','sx-archival-note',say('Đề tài khóa luận đang triển khai · Chỉ trình bày phạm vi và khung so sánh hiện có.','Working thesis draft · Only current scope and comparative framing shown.')));
 }else{
  const steps=el('div','sx-study-arc');
  [['01',say('Kiến thức nền','Foundations')],['02',say('Kèm 1:1 theo tiến độ','1:1 paced practice')],['03',say('Đạt mục tiêu môn học','Course goal achieved')]].forEach(([n,t])=>{
   const c=el('div','sx-cue-cell');c.append(el('span','sx-cue-idx',n),el('strong',null,t));steps.append(c);
  });
  root.append(steps);
  if(w.summary)root.append(el('p','sx-research-body',w.summary));
 }
 if(notice)root.append(el('p','sd-notice',notice));
 container.append(root);
 return ()=>{};
}

/** Cinematic screening card for film, trailers, reels & honest archival slates. */
function mountCinemaStage(container,w,onPlay,notice){
 const s=projectStage(w);
 const hasVisual=Boolean(w.image||w.cover||w.jacket);
 const canScreen=Boolean(w.clip||w.embed||w.editing);
 const root=el('div','sx-stage sx-cinema'+(hasVisual?' has-still':' is-slate'));
 if(hasVisual){
  const still=el('img','sd-preview-image sx-cinema-still');
  still.src=file(w.image||w.cover||w.jacket);still.alt=w.name;still.decoding='async';still.draggable=false;
  still.addEventListener('error',()=>still.remove(),{once:true});
  root.append(still,el('div','sx-cinema-veil'));
 }else{
  const slate=el('div','sx-slate-grid');slate.setAttribute('aria-hidden','true');
  slate.append(el('span','sx-slate-cross'));
  root.append(slate);
 }
 const bar=el('div','sx-cinema-copy');
 const left=el('div','sx-cinema-meta');
 left.append(el('span','sx-tag',s.tag+(w.year?' · '+w.year:'')));
 left.append(el('h3',hasVisual?'':'sx-display-serif',hasVisual?(s.heading||w.name):w.name));
 if(!hasVisual&&w.summary)left.append(el('p','sx-archival-note',w.summary));
 else if(w.tagline&&w.tagline!==s.heading)left.append(el('p','sx-cinema-sub',w.tagline));
 if(notice)left.append(el('p','sd-notice',notice));

 const actions=el('div','sx-game-actions');
 if(canScreen){
  actions.append(btn(w.editing?say('▶ Chiếu trailer','▶ Screen trailer'):w.mediaKind==='audio'?say('▶ Nghe bản thu','▶ Listen to recording'):say('▶ Chiếu phim','▶ Screen film'),onPlay,'sd-play sx-cta'));
 }
 const ext=safeUrl(w.source);
 if(ext&&(!canScreen||w.embed||w.editing)){
  const a=el('a','sx-pill',say('Bản gốc ↗','Original ↗'));
  a.href=ext;a.target='_blank';a.rel='noopener noreferrer';
  actions.append(a);
 }
 bar.append(left,actions);
 root.append(bar);
 container.append(root);
 return ()=>{};
}

/** Dispatch the appropriate medium-native preview experience for the selected work. */
export function mountStagePreview({container,work,direction,onPlay,onPlayClip,onPhoto,notice}){
 const w=localWork(work);
 let dispose=()=>{};
 if(MUSIC_MEDIA[w.id])dispose=mountMusicStage(container,w,MUSIC_MEDIA[w.id],onPlay,notice);
 else if(w.id==='live-performance')dispose=mountPhotoSheetStage(container,w,notice,onPhoto);
 else if(w.type==='live-production')dispose=mountTheatreStage(container,w,notice,onPhoto);
 else if(w.type==='games-interactive')dispose=mountGameStage(container,w,onPlay,onPlayClip,notice);
 else if(w.type==='digital-products')dispose=mountProductStage(container,w,notice);
 else if(w.type==='research-experiments')dispose=mountResearchStage(container,w,notice);
 else dispose=mountCinemaStage(container,w,onPlay,notice);

 const surface=container.firstElementChild;
 if(surface&&!reduced()){
  const x=(direction||0)*28;
  surface.animate?.(
   [{opacity:.18,transform:`translateX(${x}px) scale(.992)`},{opacity:1,transform:'translateX(0) scale(1)'}],
   {duration:360,easing:'cubic-bezier(.16,1,.3,1)'}
  );
 }
 return dispose;
}
