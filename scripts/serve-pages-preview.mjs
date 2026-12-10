// Small production-build preview with byte ranges for seeking local recordings.
import http from 'node:http'
import {createReadStream, statSync, readFileSync} from 'node:fs'
import {extname, resolve, sep} from 'node:path'
const root = resolve('dist-pages')
const audienceRoutes=JSON.parse(readFileSync('config/audience-routes.json','utf8'))
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf','.glb':'model/gltf-binary','.gz':'application/gzip','.mp3':'audio/mpeg','.mp4':'video/mp4','.webm':'video/webm','.pdf':'application/pdf'}
http.createServer((req,res)=>{
 try {
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end()}
  const pathname=decodeURIComponent(new URL(req.url,'http://preview').pathname)
  const mode=audienceRoutes[pathname.replace(/\/$/,'')];
  if(mode){const query=new URL(req.url,'http://preview').searchParams;query.set('for',mode);res.writeHead(302,{Location:'/?'+query.toString()});return res.end()}
  let file=resolve(root,'.'+pathname)
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);return res.end()}
  let stat=statSync(file)
  if(stat.isDirectory()){file=resolve(file,'index.html');stat=statSync(file)}
  if(!stat.isFile()){res.writeHead(404);return res.end()}
  const headers={'Content-Type':types[extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cache-Control':file.endsWith('.html')?'no-cache, must-revalidate':'public, max-age=3600'}
  let start=0,end=stat.size-1,status=200
  if(req.headers.range){
   const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
   if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`});return res.end()}
   if(!match[1]){const suffix=Number(match[2]);start=Math.max(0,stat.size-suffix)}
   else {start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]))}
   if(start>=stat.size||start>end){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`});return res.end()}
   status=206;headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`
  }
  headers['Content-Length']=end-start+1;res.writeHead(status,headers)
  if(req.method==='HEAD')return res.end()
  const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());stream.pipe(res)
 } catch {res.writeHead(404);res.end('Not found')}
}).listen(Number(process.env.PORT)||4182,'0.0.0.0',()=>console.log('Portfolio preview ready'))
