
/* Local-only review fixture. No referenced master is copied into dist-pages. */
import http from 'node:http';
import {createHash} from 'node:crypto';
import {createReadStream, readFileSync, realpathSync, statSync} from 'node:fs';
import {extname, isAbsolute, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
const apex='http://127.0.0.1:4219/?play=portfolio-duel';
const assets='/assets/immersive/src/';
const masterSpecs={
 heroes:{bytes:101948151,sha:'28148bd1c93f78806a0d05cd86e508d4baad3e46a6c59df39815d1c1bc31dab1',seconds:118.800},
 'editing-heroes':{drive:'1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx',bytes:532251839,md5:'fec15cc156b60586ae068915f0826286',seconds:231.333},
 'editing-scammaze':{drive:'1DwwedjkDo5SOYvS_CAh1V-DJAe8lssAX',bytes:148356142,sha:'bae068d4ab6ba5ff20a9f0bf92cd9de828e2b33ae8db76b9d38342f6925f9e2c',seconds:178.933333},
};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf','.glb':'model/gltf-binary','.gz':'application/gzip','.mp3':'audio/mpeg','.mp4':'video/mp4','.ogg':'audio/ogg','.wav':'audio/wav','.webm':'video/webm','.pdf':'application/pdf','.wasm':'application/wasm'};
const inside=(base,path)=>{const part=relative(base,path);return part!==''&&part!== '..'&&!part.startsWith('..'+sep)&&!isAbsolute(part);};
const status=(res,n,headers={})=>{res.writeHead(n,headers);res.end();};
const utf8=(data)=>data.toString('utf8').replace(/\r\n/g,'\n');
function replaceOnce(source,old,next,n){const i=source.indexOf(old);if(i<0||source.indexOf(old,i+old.length)>=0)throw Error('Unexpected production '+n+' shape; rebuild or update this precise review rule');return source.slice(0,i)+next+source.slice(i+old.length);}
export function bytesFor(header,size){
 if(header==null)return {start:0,end:size-1,status:200};
 const m=/^bytes=(\d*)-(\d*)$/.exec(header);if(!m||(!m[1]&&!m[2])||!size)return null;
 const from=m[1]?Number(m[1]):0,to=m[2]?Number(m[2]):size-1;
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||(!m[1]&&!to))return null;
 const start=m[1]?from:Math.max(0,size-to),end=m[1]?Math.min(to,size-1):size-1;
 return start<size&&end>=start?{start,end,status:206}:null;
}
async function admit(id,file,sha,bytes,seconds,md5){
 if(!file||!isAbsolute(file)||!(sha?/^[0-9a-f]{64}$/i.test(sha):/^[0-9a-f]{32}$/i.test(md5??''))||extname(file).toLowerCase()!=='.mp4')throw Error(id+' needs an absolute MP4 path and its expected checksum');
 const path=realpathSync(file),st=statSync(path);
 if(!st.isFile()||st.size<1||(bytes&&st.size!==bytes))throw Error(id+' master size mismatch');
 const digest=createHash('sha256'),driveDigest=md5?createHash('md5'):null;
 for await(const b of createReadStream(path)){digest.update(b);driveDigest?.update(b);}
 const actualSha=digest.digest('hex');
 if(sha&&actualSha!==sha.toLowerCase())throw Error(id+' master SHA-256 mismatch');
 // Drive publishes MD5 for the new final. Do not invent a SHA or admit the old master.
 if(md5&&driveDigest.digest('hex')!==md5.toLowerCase())throw Error(id+' master Drive MD5 mismatch');
 return {id,path,sha:actualSha,seconds,size:st.size,mtime:st.mtimeMs,url:'/__review/media/'+id+'-'+actualSha.slice(0,12)+'.mp4'};
}
function headersFor(type,cache='no-store'){
 return {'Content-Type':type,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':cache};
}
function body(req,res,payload,headers={}){
 const b=Buffer.isBuffer(payload)?payload:Buffer.from(payload);res.writeHead(200,{...headers,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b);
}
function stream(req,res,file,stat,media){
 const range=bytesFor(req.headers.range,stat.size);
 if(!range)return status(res,416,{'Content-Range':'bytes */'+stat.size,'Accept-Ranges':'bytes'});
 const {start,end}=range,size=stat.size;
 const headers=headersFor(types[extname(file).toLowerCase()]??'application/octet-stream',media?'private, max-age=3600, immutable':'no-store');
 headers['Content-Length']=Math.max(0,end-start+1);
 if(media)headers['ETag']='"sha256-'+media.sha+'"';
 if(range.status===206)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 res.writeHead(range.status,headers);
 if(req.method==='HEAD'||size===0)return res.end();
 const f=createReadStream(file,{start,end});res.on('close',()=>f.destroy());f.on('error',()=>res.destroy());f.pipe(res);
}
async function main(){
 const {values:v}=parseArgs({options:{port:{type:'string',default:'4189'},heroes:{type:'string'},'editing-heroes':{type:'string'},'editing-scammaze':{type:'string'},ragnarok:{type:'string'},'ragnarok-sha':{type:'string'},'ragnarok-seconds':{type:'string'},'ragnarok-paused':{type:'boolean',default:false}}});
 const port=Number(v.port);
 if(!Number.isInteger(port)||port<1024||port>65535||port===4219)throw Error('Review port must be between 1024 and 65535, excluding the independent APEX fixture port');
 if(Boolean(v.ragnarok)===v['ragnarok-paused'])throw Error('Pass either a verified Ragnarok master or --ragnarok-paused, not both');
 if(v.ragnarok&&(!Number.isFinite(Number(v['ragnarok-seconds']))||Number(v['ragnarok-seconds'])<=0))throw Error('Pass the verified Ragnarok duration');
 const base=realpathSync(fileURLToPath(new URL('../dist-pages/',import.meta.url)));
 const h=masterSpecs.heroes;
 const heroes=await admit('heroes',v.heroes,h.sha,h.bytes,h.seconds);
 const ragnarok=v.ragnarok?await admit('ragnarok',v.ragnarok,v['ragnarok-sha']??'',undefined,Number(v['ragnarok-seconds'])):null;
 const reviewFilms=[];
 for(const id of ['editing-heroes','editing-scammaze']){
  if(v[id]){const spec=masterSpecs[id];reviewFilms.push(await admit(id,v[id],spec.sha,spec.bytes,spec.seconds,spec.md5));}
 }
 const masters=[heroes,ragnarok,...reviewFilms].filter(Boolean);
 if(masters.some(m=>inside(base,m.path)))throw Error('Master recordings must remain outside dist-pages');
 const response=await fetch(apex,{redirect:'error',signal:AbortSignal.timeout(7000)}).catch(()=>null);
 if(!response?.ok)throw Error('Start the separately owned loopback-only APEX fixture before this review');
 await response.body?.cancel();
 const read=(p)=>utf8(readFileSync(resolve(base,p.slice(1))));
 const js=new Map();
 for(const file of ['exhibition.js','recruiter-quick.js']){
  const p=assets+file;
  js.set(p,replaceOnce(read(p),'{apexDuel:false}','{apexDuel:true}',file));
 }
 const cat=assets+'recruiter-catalog.js';
 let source=replaceOnce(read(cat),"clip:'heroes-gameplay-v2.mp4', silent:false","clip:"+JSON.stringify(heroes.url)+", silent:true",'Heroes default clip');

 source=replaceOnce(source,'https://apex-chaos.pages.dev/?play=portfolio-duel',apex,'APEX local URL');
 source=replaceOnce(source,"{kind:'video', clip:'ragnarok-gameplay-v2.mp4',silent:false,readme:'ragnarok'",ragnarok?
  "{kind:'video', clip:"+JSON.stringify(ragnarok.url)+",silent:true,readme:'ragnarok'":
  "{kind:'feature',reviewStatus:'paused',readme:'ragnarok'",'Ragnarok replacement clip');
 if(!ragnarok){
  source=replaceOnce(source," 'ragnarok-the-last-island':'ragnarok-gameplay-v2.webp'"," 'ragnarok-the-last-island':null",'paused Ragnarok poster');
  source=replaceOnce(source," const match=w.matchReady===true&&w.id==='apex-chaos';",
   " if(w.reviewStatus==='paused')return {tag:l('HỒ SƠ DỰ ÁN','PROJECT DOSSIER'),heading:l('Video gameplay đang tạm dừng','Gameplay video paused'),action:''};\n const match=w.matchReady===true&&w.id==='apex-chaos';",'paused Ragnarok status');
 }
 js.set(cat,source);
 const ui=assets+'recruiter-ui.js';
 let uiSource=replaceOnce(read(ui),"u.protocol==='https:'||u.origin===location.origin","u.protocol==='https:'||u.origin===location.origin||u.href==="+JSON.stringify(apex),'safe URL');
 uiSource=replaceOnce(uiSource,"/^https:\\/\\//.test(w.target??'')","(/^https:\\/\\//.test(w.target??'')||w.target==="+JSON.stringify(apex)+")",'playable target');
 js.set(ui,uiSource);
 const entries=new Map(masters.map(m=>[m.url,m]));
 let reviewedIndex=null;
 if(reviewFilms.length){
  const binding=Object.fromEntries(reviewFilms.map(m=>[masterSpecs[m.id].drive,m.url]));
  const marker='const REVIEW_FILM_SOURCES = {};', replace='const REVIEW_FILM_SOURCES = '+JSON.stringify(binding)+';';
  const editable=assets+'editing-program.js';
  js.set(editable,replaceOnce(read(editable),marker,replace,'editing source registry'));
  const index=read('/index.html'), tag='<script id="orbita-embedded-map" type="application/json">';
  const i=index.indexOf(tag),end=index.indexOf('</script>',i+tag.length);
  if(i<0||end<=i)throw Error('Missing island module map for local-only editing sources');
  const map=JSON.parse(index.slice(i+tag.length,end)),name='orbita/scene/cinema/editing-program',prefix='data:text/javascript;base64,';
  if(!map[name]?.startsWith(prefix))throw Error('Build the editing programme before starting its local review');
  const code=replaceOnce(Buffer.from(map[name].slice(prefix.length),'base64').toString('utf8'),marker,replace,'island editing sources');
  map[name]=prefix+Buffer.from(code).toString('base64');
  reviewedIndex=index.slice(0,i+tag.length)+JSON.stringify(map)+index.slice(end);
 }
 const manifest=JSON.stringify({review:'local-only',complete:true,ragnarokStatus:ragnarok?'verified':'paused',apex:'native loopback fixture',heroesPreset:'normal',media:Object.fromEntries(masters.map(m=>[m.id,{url:m.url,sha256:m.sha,bytes:m.size,seconds:m.seconds}]))});
 const address='127.0.0.1:'+port;
 const server=http.createServer((req,res)=>{
  try{
   if(req.headers.host!==address)return status(res,421);
   if(!['GET','HEAD'].includes(req.method))return status(res,405,{Allow:'GET, HEAD'});
   if(!req.url?.startsWith('/')||req.url.startsWith('//'))return status(res,400);
   const raw=req.url.split('?')[0],path=decodeURIComponent(raw);
   if(path.includes('//')||path.includes('\\')||/[:\u0000-\u001f]/.test(path)||path.split('/').some(x=>x.startsWith('.')))return status(res,403);
   if(path==='/__review/manifest.json')return body(req,res,manifest,headersFor(types['.json']));
   if(path.startsWith('/__review/')){
    const master=entries.get(path);if(!master)return status(res,404);
    const st=statSync(master.path);if(st.size!==master.size||st.mtimeMs!==master.mtime)return status(res,409);
    return stream(req,res,master.path,st,master);
   }
   if(['/assets/immersive/portfolio/heroes-gameplay-v2.mp4','/assets/immersive/portfolio/ragnarok-gameplay-v2.mp4'].includes(path))return status(res,404);
   if(js.has(path))return body(req,res,js.get(path),headersFor(types['.js']));
   if(reviewedIndex&&(path==='/'||path==='/index.html'))return body(req,res,reviewedIndex,headersFor(types['.html']));
   let disk=resolve(base,'.'+path);
   if(!inside(base,disk)&&disk!==base)return status(res,403);
   let st=statSync(disk);
   if(st.isDirectory()){disk=resolve(disk,'index.html');st=statSync(disk);}
   const canonical=realpathSync(disk);if(!inside(base,canonical)||!st.isFile())return status(res,403);
   stream(req,res,canonical,st,null);
  }catch(e){if(!res.headersSent)status(res,e instanceof URIError?400:404);else res.destroy();}
 });
 server.on('error',e=>{console.error('[MENNIVERSE local review] '+e.message);process.exitCode=1;});
 server.listen(port,'127.0.0.1',()=>{
  console.log('[MENNIVERSE local review] '+(ragnarok?'Both exact masters':'Full cockpit review — Ragnarok video paused')+' / http://'+address+'/');
  console.log('  Normal full duel: /?project=heroes-assemble | VNG: /?for=vng | APEX: /?project=apex-chaos');
  console.log('  Ragnarok: /?project=ragnarok-the-last-island | Cinematic: /?for=cinematic | Short: /?for=short | Editing: /?for=editing');
  console.log('  Exact bytes: /__review/manifest.json');
 });

}
const inv=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(inv)main().catch(e=>{console.error('[MENNIVERSE local review] '+e.message);process.exitCode=1;});
