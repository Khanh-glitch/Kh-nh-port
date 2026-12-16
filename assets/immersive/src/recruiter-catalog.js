import {applyDossier} from './project-dossiers.js?v=optical-media1';
import {language,say} from './deck-locale.js';
import {EDITING_TRAILERS,driveFilmUrl,nativeEditingFilm} from './editing-program.js';
const mediaRoot = new URL('../portfolio/', import.meta.url);
export const file = n => new URL(n, mediaRoot).href;
export const projectEvidence = w => w.points?.[0]||w.outcome||w.summary||w.hook||'';
export const projectStage = (source,locale=language()) => {
 const w=localWork(source,locale), l=(v,e)=>say(v,e,locale);
 const match=w.matchReady===true&&w.id==='apex-chaos';
 if(w.editing)return {tag:l('PHIM TUYỂN CHỌN '+w.editing.slot+'/02','FEATURED TRAILER '+w.editing.slot+'/02'),heading:w.hook,action:l('Xem trailer ›','Watch trailer ›')};
 if(w.kind==='play')return {tag:l('CHƠI THỬ','PLAYABLE'),heading:match?l('Newbot đối đầu Hunter','Newbot vs Hunter'):w.hook||w.tagline||w.name,action:match?'Start · Newbot vs Hunter':l('Chơi thử ngay →','Play now →')};
 if(w.clip)return {tag:l('VIDEO GAMEPLAY','GAMEPLAY VIDEO'),heading:w.hook||w.tagline||w.name,action:l('Xem video →','Watch video →')};
 if(w.source)return {tag:l('TƯ LIỆU GỐC','ORIGINAL WORK'),heading:w.hook||w.tagline||w.name,action:'Mở tư liệu →'};
 if(w.image)return {tag:l('ẢNH DỰ ÁN','PROJECT IMAGE'),heading:w.hook||w.tagline||w.name,action:'Xem ảnh →'};
 return {tag:l('HỒ SƠ CHỮ','READING ONLY'),heading:l('Không có bản trình chiếu công khai','No public preview available'),action:''};
};
export function localWork(w,locale=language()){
 if(!w||locale!=='en')return w;
 return {...w,...w.en,name:w.name,links:(w.links??[]).map(l=>({...l,label:linkCopy(l.label)}))};
}
function linkCopy(s){
 if(typeof s!=='string')return s?.en??'Open reference';
 const m={'Trang chính':'Official site','Bản chơi':'Play demo','Chơi demo trên itch.io':'Play demo on itch.io','Mã nguồn':'Repository','Kênh TikTok':'TikTok','Trang dự án':'Project page','Xem video':'Watch video','Xem tài liệu':'Open document'};
 return m[s]??(/[À-ỹ]/.test(s)?'Open reference':s);
}
const en = x => typeof x==='string'?x:x?.en??x?.vi??'';
const vi = x => typeof x === 'string' ? x : x?.vi ?? x?.en ?? '';
export const labels = {
  'games-interactive': 'Trò chơi', 'film-content': 'Video & nội dung',
  'music-performance': 'Âm nhạc', 'live-production': 'Sân khấu',
  'digital-products': 'Sản phẩm số', 'research-experiments': 'Nghiên cứu'
};
const labelsEn={'games-interactive':'Games & interaction','film-content':'Video & content','music-performance':'Music','live-production':'Stage','digital-products':'Digital products','research-experiments':'Research'};
export const categories=(locale=language())=>locale==='en'?labelsEn:labels;
const colors = {
 'games-interactive':'#b7dba5','film-content':'#ec957c','music-performance':'#a0cee5',
 'live-production':'#e5b983','digital-products':'#8fd9b9','research-experiments':'#b5a8e7'
};
const images = {
 'que-qua-quao':'que-qua-quao.webp','apex-chaos':'deck-apex.webp','mot-chut-yeu-thuong-3':'mot-chut-yeu-thuong-3.webp',
 'mathpath':'mathpath.webp','china-town':'china-town.webp','neu-ngay-mai':'neu-ngay-mai.webp',
 'live-performance':'live-performance.webp','prompt-to-play-vnggames':'prompt-to-play-vnggames.webp',
 'ragnarok-the-last-island':'ragnarok-gameplay-v2.webp'
};
const games = {
 'apex-chaos': {kind:'play',jacket:'theatre-apex-cover.webp', target:'https://apex-chaos.pages.dev/', readme:'apex',showcase:'https://github.com/Khanh-glitch/APEX-CHAOS-SHOWCASE'},
 'ragnarok-the-last-island': {kind:'video', clip:'ragnarok-gameplay-v2.mp4',silent:false,readme:'ragnarok',jacket:'theatre-ragnarok-cover.webp',showcase:'https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND'}
};
const heroesPlayUrl = 'https://realbae.itch.io/heroes-assemble';
const newWorks = [
 {id:'heroes-assemble', name:'Heroes Assemble', type:'games-interactive', color:'#a5d99f', year:'2026',
  tagline:'Đấu trường 3D • 69 đấu sĩ', hook:'Quan Vũ đấu Lữ Bố',
  role:'Định hướng sáng tạo · Thiết kế chiến đấu · Dựng cinematic',
  en:{role:'Creative direction · Combat design · Cinematics',tagline:'3D arena fighter · 69 fighters',hook:'Quan Vũ vs Lữ Bố',summary:'A browser-native arena fighting game.',points:[],sourceLabel:'Watch the full trailer'},
  summary:'Game đối kháng trên trình duyệt. Mỗi đấu sĩ có bộ chiêu, vai trò và cách thay đổi nhịp trận riêng.',
  points:['Thiết kế chuỗi đánh xác nhận đòn trúng để mở cửa sổ dùng tuyệt kỹ.',
  'Dựng góc máy và hiệu ứng để cú ra chiêu đọc được mà không tách rời trận đấu.',
  'Thử lại các nhịp đánh, góc quay và khả năng nhìn rõ hiệu ứng trên từng cảnh.'],
  image:'heroes-gameplay-v2.webp', jacket:'theatre-heroes-cover.webp', clip:'heroes-gameplay-v2.mp4', silent:false, kind:'video', readme:'heroes',
  source:driveFilmUrl(EDITING_TRAILERS[0].driveId), sourceLabel:'Xem trailer đầy đủ',
  playUrl:heroesPlayUrl, links:[{url:heroesPlayUrl,label:'Chơi demo trên itch.io',kind:'playable_link'}] },
 {id:'ripple', name:'RIPPLE', type:'games-interactive', color:'#8fd7ff', year:'2026',
  tagline:'Puzzle vật lý · Chơi trên trình duyệt', hook:'Một lần chạm. Cả mặt nước lên tiếng',
  role:'Thiết kế trải nghiệm · Phản hồi vật lý · Sản xuất hình và âm',
  en:{role:'Interaction design · Physics feedback · Sound design',tagline:'Browser physics puzzle',hook:'One touch. The whole pond responds',summary:'A browser-based physics toybox and puzzle game.',points:[],sourceLabel:'Original README'},
  summary:'Người chơi chọn nơi thả vật, đọc gợn sóng và dùng hệ quả của mỗi lần chạm để quyết định lượt tiếp theo.',
  points:['Lúc thả, vật bắt đầu rơi từ đúng vị trí đã thấy khi giữ để thao tác có thể dự đoán.',
  'Giữ chuyển động mặt nước và những lớp âm nhỏ để người chơi nghe, thấy được hệ quả.',
  'Tách trải nghiệm giữ–căn–thả khỏi phần trang trí: người chơi phải hiểu thao tác ngay lượt đầu.'],
  image:'deck-ripple.webp', cover:'deck-ripple-readme-cover.webp', kind:'play', target:'https://ripple-five-xi.vercel.app/', readme:'ripple',
  source:'https://github.com/Khanh-glitch/RIPPLE/blob/main/README.md',sourceLabel:'README gốc' }
];
function editorialWork(base,film,slot,other){
 const heading=film.title, source=driveFilmUrl(film.driveId);
 const role=slot==='01'?'Dựng trailer · Định hướng sáng tạo':'Trailer giới thiệu';
 const roleEn=slot==='01'?'Trailer editing · Creative direction':'Trailer showcase';
 return {...base,showcase:undefined,playUrl:undefined,links:undefined,id:film.project+'-cinematic', readme:undefined, name:film.screenTitle+' Cinematic Trailer', type:'film-content', color:base?.color??'#ef927c',year:base?.year??'',
   role,hook:heading,tagline:heading,summary:base?'Trailer cinematic của Heroes Assemble.':'Trailer gameplay của SCAMMAZE.',points:[],
   en:{...base?.en,role:roleEn,hook:heading,tagline:heading,summary:base?'The Heroes Assemble cinematic trailer.':'The SCAMMAZE gameplay trailer.',points:[],sourceLabel:'Open original trailer'},
   source,sourceLabel:'Mở trailer gốc', image:film.poster, jacket:base?.jacket??film.poster, clip:nativeEditingFilm(film.driveId),
   editing:{slot,id:film.driveId,codec:film.codec,preview:driveFilmUrl(film.driveId,'preview'),other:other.project+'-cinematic',otherName:other.screenTitle}, kind:'trailer',silent:false};
}
export function makeCatalog(content, release={}, query=typeof window==='undefined'?null:deckQuery()) {
 const original = content.works.map(w=>{
   const allowed = (w.links??[]).filter(l => typeof l.url==='string' && /^https:\/\//.test(l.url) &&
       !(/github\.com\/Khanh-glitch\/(?:Soul-of-Hero|APEX-CHAOS)(?:\/|$)/i.test(l.url)) &&
       !(w.id==='ragnarok-the-last-island'&&l.kind==='playable_link'));
   const mode={...(games[w.id]??{})};
   if(w.id==='apex-chaos'&&release.apexDuel===true){mode.target='https://apex-chaos.pages.dev/?play=portfolio-duel';mode.matchReady=true;}
   const film=w.media?.find(m=>['original_link','audio_link'].includes(m.kind)&&/^https:\/\//.test(m.url??''));
   return {id:w.id,name:vi(w.title),type:w.section,color:colors[w.section]??'#bbcdd4',
      en:{role:en(w.role),tagline:en(w.tagline),hook:en(w.headline),summary:en(w.summary),points:(w.contributions??[]).map(en),outcome:en(w.outcome?.text),sourceLabel:film?'Watch original work':linkCopy(allowed[0]?.label)},
      year:String(w.year??''),tagline:vi(w.tagline),hook:vi(w.headline),role:vi(w.role),summary:vi(w.summary),
      points:(w.contributions??[]).map(vi),outcome:vi(w.outcome?.text),
       status:w.status,mediaKind:film?.kind==='audio_link'?'audio':'video',image:images[w.id],embed:film?.url?.match(/^https:\/\/drive\.google\.com\/file\/d\/([^/]+)/)?.[1]?film.url.replace(/\/view(?:\?.*)?$/,'/preview'):undefined,source:film?.url??allowed[0]?.url,sourceLabel:film?'Xem tư liệu gốc':allowed[0]?.label,
       links:allowed,kind:mode.kind??'feature',...mode};
 });
 const [first,second]=EDITING_TRAILERS;
 const films=[editorialWork(newWorks[0],first,'01',second),editorialWork(null,second,'02',first)];
 // Titles are owner-selected. No invented responsibilities, metrics or media.
 const pendingAds={id:'bigbass-splash-ads',name:'BigBass Splash Ads',type:'film-content',kind:'feature',color:'#ec957c',
   summary:'Tư liệu dự án sẽ được bổ sung.',en:{summary:'Project materials will be added.'},points:[]};
 const peace={id:'thanh-am-cua-hoa-binh',name:'THANH ÂM CỦA HÒA BÌNH - Storytelling Vlog',type:'film-content',kind:'feature',color:'#ec957c',
   role:'Trưởng nhóm · Biên tập video',source:'https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/view',
   embed:'https://drive.google.com/file/d/1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko/preview',sourceLabel:'Xem phim gốc',en:{role:'Team lead · Video editing',sourceLabel:'Watch original film'},points:[]};
 return orderCatalog([...newWorks,...films,...original,pendingAds,peace].map(applyDossier),audienceMode(query));
}
export const AUDIENCES=['ux','product','editing'];
export function audienceMode(query){
 const value=query?.get('for');
 return ['editing','cinematic','trailer'].includes(value)?'editing':['product','vng','short'].includes(value)?'product':'ux';
}
export const FEATURED={
 ux:['heroes-assemble-cinematic','ripple','mot-chut-yeu-thuong-3','que-qua-quao'],
 product:['heroes-assemble','ragnarok-the-last-island','ripple','mathpath'],
 editing:['heroes-assemble-cinematic','scammaze-cinematic','veinora-interior-film','thanh-am-cua-hoa-binh','mot-chut-yeu-thuong-3']
};
export function orderCatalog(list,mode='ux'){
 const ids=FEATURED[mode]??FEATURED.ux,byId=new Map(list.map(w=>[w.id,w]));
 const featured=ids.map(id=>byId.get(id)).filter(Boolean),rest=list.filter(w=>!ids.includes(w.id)),result=[...featured];
 // A chapter is a sustained capability, not a shuffled list of media types.
 // Unfinished/no-evidence entries close the journey, never lead it.
 const chapters=['games-interactive','film-content','live-production','music-performance','digital-products','research-experiments'];
 const rank=w=>w.id==='bigbass-splash-ads'?100:chapters.includes(w.type)?chapters.indexOf(w.type):chapters.length;
 result.push(...rest.map((w,i)=>({w,i})).sort((a,b)=>rank(a.w)-rank(b.w)||a.i-b.i).map(x=>x.w));
 return result;
}

function deckQuery() {
 const query=new URL(location.href).searchParams;
 try {if(!query.has('project')&&!query.has('for')&&parent!==window)return new URL(parent.location.href).searchParams;}catch{}
 return query;
}
export const currentAudience=()=>audienceMode(typeof window==='undefined'?null:deckQuery());
export const opening = (list, query=deckQuery()) => {
 const request=query.get('project');
 return list.find(x=>x.id===request)?.id ?? FEATURED[audienceMode(query)][0];
};
export function hrefFor(x) {
 const u=new URL('../../../',mediaRoot);
 if(x)u.searchParams.set('project',x);
 return u.href;
}
