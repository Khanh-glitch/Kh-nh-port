const mediaRoot = new URL('../portfolio/', import.meta.url);
export const file = n => new URL(n, mediaRoot).href;
export const projectEvidence = w => w.points?.[0]||w.outcome||w.summary||w.hook||'';
export const projectStage = w => {
 const match=w.matchReady===true&&w.id==='apex-chaos';
 if(w.kind==='play')return {tag:'CHƠI THỬ',heading:match?'Newbot đối đầu Hunter':w.hook||w.tagline||w.name,action:match?'Start · Newbot vs Hunter':'Chơi thử ngay →'};
 if(w.clip)return {tag:'VIDEO GAMEPLAY',heading:w.hook||w.tagline||w.name,action:'Xem video →'};
 if(w.source)return {tag:'TƯ LIỆU GỐC',heading:w.hook||w.tagline||w.name,action:'Mở tư liệu →'};
 if(w.image)return {tag:'ẢNH DỰ ÁN',heading:w.hook||w.tagline||w.name,action:'Xem ảnh →'};
 return {tag:'HỒ SƠ CHỮ',heading:'Không có bản trình chiếu công khai',action:''};
};
const vi = x => typeof x === 'string' ? x : x?.vi ?? x?.en ?? '';
export const labels = {
  'games-interactive': 'Trò chơi', 'film-content': 'Video & nội dung',
  'music-performance': 'Âm nhạc', 'live-production': 'Sân khấu',
  'digital-products': 'Sản phẩm số', 'research-experiments': 'Nghiên cứu'
};
const colors = {
 'games-interactive':'#b7dba5','film-content':'#ec957c','music-performance':'#a0cee5',
 'live-production':'#e5b983','digital-products':'#8fd9b9','research-experiments':'#b5a8e7'
};
const images = {
 'que-qua-quao':'que-qua-quao.webp','apex-chaos':'deck-apex.webp','mot-chut-yeu-thuong-3':'mot-chut-yeu-thuong-3.webp',
 'mathpath':'mathpath.webp','china-town':'china-town.webp','neu-ngay-mai':'neu-ngay-mai.webp',
 'live-performance':'live-performance.webp','prompt-to-play-vnggames':'prompt-to-play-vnggames.webp',
 'ragnarok-the-last-island':'deck-soul.webp'
};
const games = {
 'apex-chaos': {kind:'play',jacket:'theatre-apex-cover.webp', target:'https://apex-chaos.pages.dev/', readme:'apex',showcase:'https://github.com/Khanh-glitch/APEX-CHAOS-SHOWCASE'},
 'ragnarok-the-last-island': {kind:'video', clip:'deck-soul.mp4',silent:true,readme:'ragnarok',jacket:'theatre-ragnarok-cover.webp',showcase:'https://github.com/Khanh-glitch/RAGNAROK-THE-LAST-ISLAND'}
};
const newWorks = [
 {id:'heroes-assemble', name:'Heroes Assemble', type:'games-interactive', color:'#a5d99f', year:'2026',
  tagline:'Đấu trường 3D • 69 đấu sĩ', hook:'Quan Vũ đấu Lữ Bố',
  role:'Định hướng sáng tạo · Thiết kế chiến đấu · Dựng cinematic',
  summary:'Game đối kháng trên trình duyệt. Mỗi đấu sĩ có bộ chiêu, vai trò và cách thay đổi nhịp trận riêng.',
  points:['Thiết kế chuỗi đánh xác nhận đòn trúng để mở cửa sổ dùng tuyệt kỹ.',
  'Dựng góc máy và hiệu ứng để cú ra chiêu đọc được mà không tách rời trận đấu.',
  'Thử lại các nhịp đánh, góc quay và khả năng nhìn rõ hiệu ứng trên từng cảnh.'],
  image:'deck-heroes-duel.webp', jacket:'theatre-heroes-cover.webp', clip:'deck-heroes-duel.mp4', silent:true, kind:'video', readme:'heroes',showcase:'https://github.com/Khanh-glitch/HEROES-ASSEMBLE-SHOWCASE',
  source:'https://drive.google.com/file/d/1acxcQeQ_L-zYm1XWfazCddU6jsF8AefG/view', sourceLabel:'Xem trailer đầy đủ' },
 {id:'ripple', name:'RIPPLE', type:'games-interactive', color:'#8fd7ff', year:'2026',
  tagline:'Puzzle vật lý · Chơi trên trình duyệt', hook:'Một lần chạm. Cả mặt nước lên tiếng',
  role:'Thiết kế trải nghiệm · Phản hồi vật lý · Sản xuất hình và âm',
  summary:'Người chơi chọn nơi thả vật, đọc gợn sóng và dùng hệ quả của mỗi lần chạm để quyết định lượt tiếp theo.',
  points:['Lúc thả, vật bắt đầu rơi từ đúng vị trí đã thấy khi giữ để thao tác có thể dự đoán.',
  'Giữ chuyển động mặt nước và những lớp âm nhỏ để người chơi nghe, thấy được hệ quả.',
  'Tách trải nghiệm giữ–căn–thả khỏi phần trang trí: người chơi phải hiểu thao tác ngay lượt đầu.'],
  image:'deck-ripple.webp', cover:'deck-ripple-readme-cover.webp', kind:'play', target:'https://ripple-five-xi.vercel.app/', readme:'ripple',
  source:'https://github.com/Khanh-glitch/RIPPLE/blob/main/README.md',sourceLabel:'README gốc' }
];
export function makeCatalog(content, release={}) {
 const original = content.works.map(w=>{
   const allowed = (w.links??[]).filter(l => typeof l.url==='string' && /^https:\/\//.test(l.url) &&
       !(/github\.com\/Khanh-glitch\/(?:Soul-of-Hero|APEX-CHAOS)(?:\/|$)/i.test(l.url)) &&
       !(w.id==='ragnarok-the-last-island'&&l.kind==='playable_link'));
   const mode={...(games[w.id]??{})};
   if(w.id==='apex-chaos'&&release.apexDuel===true){mode.target='https://apex-chaos.pages.dev/?play=portfolio-duel';mode.matchReady=true;}
   const film=w.media?.find(m=>m.kind==='original_link'&&/^https:\/\//.test(m.url??''));
   return {id:w.id,name:vi(w.title),type:w.section,color:colors[w.section]??'#bbcdd4',
      year:String(w.year??''),tagline:vi(w.tagline),hook:vi(w.headline),role:vi(w.role),summary:vi(w.summary),
      points:(w.contributions??[]).map(vi),outcome:vi(w.outcome?.text),
      image:images[w.id],source:film?.url??allowed[0]?.url,sourceLabel:film?'Xem tư liệu gốc':allowed[0]?.label,
      links:allowed,kind:mode.kind??'feature',...mode};
 });
 let flavor=null;
 if(typeof window!=='undefined') flavor=deckQuery().get('for');
 return [...newWorks.map(x=>x.id==='ripple'&&flavor==='short'?{...x,kind:'video',clip:'deck-ripple-30s.mp4'}:
 x.id==='heroes-assemble'&&(flavor==='cinematic'||flavor==='trailer')?{...x,kind:'video',clip:'deck-heroes-cinematic.mp4',silent:false,hook:'Doomsday & Battle World · trích đoạn cinematic'}:{...x}),...original];
}
function deckQuery() {
 const query=new URL(location.href).searchParams;
 try {if(!query.has('project')&&!query.has('for')&&parent!==window)return new URL(parent.location.href).searchParams;}catch{}
 return query;
}
export const opening = (list, query=deckQuery()) => {
 const request=query.get('project');
 const priorities={vng:'ripple',product:'ripple',trailer:'heroes-assemble',cinematic:'heroes-assemble',short:'ripple',video:'que-qua-quao',music:'mua-ha-thu-18',live:'mot-chut-yeu-thuong-3'};
 return list.find(x=>x.id===request)?.id ?? priorities[query.get('for')] ?? 'heroes-assemble';
};
export function hrefFor(x) {
 const u=new URL('../../../',mediaRoot);
 if(x)u.searchParams.set('project',x);
 return u.href;
}
