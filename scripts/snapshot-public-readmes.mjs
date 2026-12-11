// Legacy offline importer. For current pinned GitHub README sync, use
// scripts/sync-public-readmes.mjs (also refreshes images and locale fallbacks).
import fs from 'node:fs/promises';
import P from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const source=P.resolve(process.argv[2]||'.');
const {marked}=await import(pathToFileURL(P.join(source,'node_modules/marked/lib/marked.esm.js')));
const {parseFragment}=await import(pathToFileURL(P.join(source,'node_modules/parse5/dist/index.js')));
const repos={heroes:'HEROES-ASSEMBLE-SHOWCASE',ripple:'RIPPLE',apex:'APEX-CHAOS-SHOWCASE',ragnarok:'RAGNAROK-THE-LAST-ISLAND'};
const root='assets/immersive/portfolio/deck',media=root+'/reader-media';
const ok=new Set('p hr h1 h2 h3 h4 h5 h6 a img picture source div b strong em i s del sub sup span pre code ul ol li dl dt dd blockquote details summary table thead tbody tr th td br kbd'.split(' '));
const hash=x=>createHash('sha256').update(x).digest('hex');
const assets=new Map();
await fs.mkdir(media,{recursive:true});
function image(u,repo){if(!u)return '';
 const b=new URL(u,'https://raw.githubusercontent.com/Khanh-glitch/'+repo+'/main/');
 const pathname='/Khanh-glitch/'+repo+'/main/';
 if(b.protocol!=='https:'||!(b.hostname==='raw.githubusercontent.com'&&b.pathname.startsWith(pathname)||b.hostname==='img.shields.io'&&b.pathname.startsWith('/badge/')))throw Error('Unexpected image origin '+b.href);
 const kind=b.hostname==='img.shields.io'?'.svg':P.extname(b.pathname).toLowerCase();
 if(!['.jpg','.jpeg','.png','.webp','.svg','.gif'].includes(kind))throw Error('Unexpected image kind '+kind);
 const name=hash(b.href).slice(0,16)+kind;
 assets.set(b.href,name);
 return './reader-media/'+name;
}
function href(raw,repo){
 if(!raw)return '';
 if(raw[0]==='#')return /^#[\p{L}\p{N}_-]+$/u.test(raw)?raw:'';
 const b=new URL(raw,'https://github.com/Khanh-glitch/'+repo+'/blob/main/');
 if(b.protocol!=='https:'||/^(?:soul-of-hero\.vercel\.app|localhost|127(?:\.\d{1,3}){3})$/i.test(b.hostname)||
  /(?:github\.com|raw\.githubusercontent\.com)\/Khanh-glitch\/(?:APEX-CHAOS|Heroes-Assemble|Soul-of-Hero)(?:\/|$)/i.test(b.href)||
  /khanh-glitch\.github\.io\/Soul-of-Hero/i.test(b.href)||b.username||b.password)return '';
 if(/\.(?:webp|png|jpg|jpeg|svg)$/i.test(raw)&&!/^https:/i.test(raw))return image(raw,repo);
 return b.href;
}
const content=(x)=>typeof x==='string'?x:(x?.children??[]).map(content).join('');
const id=s=>s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-');
function sanitize(n,repo,c){
 if(n.nodeName==='#text')return n.value;
 if(!ok.has(n.tagName))return null;
 const t=n.tagName,a=Object.fromEntries((n.attrs??[]).map(v=>[v.name,v.value])),o={t,children:(n.childNodes??[]).map(x=>sanitize(x,repo,c)).filter(x=>x!==null)};
 if(t==='a'){if(a.name&&/^[\w-]+$/.test(a.name))o.anchor=a.name;if(a.href){o.href=href(a.href,repo);if(!o.href)c.removedLinks++;}}
 if(a.align&&/^(center|left|right)$/.test(a.align))o.align=a.align;
 if(t==='img'){o.src=image(a.src,repo);o.alt=a.alt??'';o.badge=/^https:\/\/img\.shields\.io/.test(a.src??'');c.images++;if(!o.badge&&!c.first)c.first=o.src;}
 if(t==='source'){o.src=image(a.srcset,repo);o.media=/^\((?:max-width: 640px|prefers-reduced-motion: reduce)\)$/.test(a.media??'')?a.media:'';}
 if(/^h[1-6]$/.test(t)){o.anchor=id(content(o));c.headings++;}
 if(t==='table')c.tables++;
 if(t==='pre')c.codes++;
 return o;
}
const data={};
for(const [k,repo] of Object.entries(repos)){
 const md=await fs.readFile(P.join(source,k+'.md'),'utf8');
 const doc=parseFragment(marked.parse(md,{gfm:true}));
 const counts={images:0,headings:0,tables:0,codes:0,removedLinks:0};
 const tree=doc.childNodes.map(n=>sanitize(n,repo,counts)).filter(n=>n!==null);
 data[k]={version:2,source:'https://github.com/Khanh-glitch/'+repo+'/blob/main/README.md',sha256:hash(md),tree,counts};
}
const queue=[...assets];
await Promise.all(Array.from({length:6},async()=>{
 for(let item;(item=queue.shift());){const [url,name]=item,destination=P.join(media,name);
  let bytes=await fs.readFile(destination).catch(()=>null);
  if(!bytes){await exec('curl.exe',['-fLsS','--retry','2','--max-time','45',url,'-o',destination],{windowsHide:true});bytes=await fs.readFile(destination);}
  if(!bytes.length||bytes.length>=25*1024*1024)throw Error('Invalid public image weight '+name);
  if(name.endsWith('.svg')&&/<(?:script|foreignObject)|\bon[a-z]+\s*=|href\s*=\s*["'](?:https?:)?\/\//i.test(bytes.toString()))throw Error('Active SVG forbidden '+name);
 }
}));
for(const [k,d]of Object.entries(data)){await fs.writeFile(root+'/full-readme-'+k+'.json',JSON.stringify(d)+'\n');console.log(k,d.counts,d.sha256);}
console.log('Snapshot assets:',assets.size);