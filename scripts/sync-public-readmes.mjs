// Explicit, pinned upstream sync. Never run implicitly at visitor load or build.
// npm install --prefix .cache/readme-deps --no-save marked@15 parse5@7
// node scripts/sync-public-readmes.mjs [.cache/readme-deps]
import fs from 'node:fs/promises';
import P from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {translateReadme} from './localize-readme-tree.mjs';
import {currentReadmeReference} from '../assets/immersive/src/readme-link-policy.js';
const exec=promisify(execFile),deps=P.resolve(process.argv[2]||'.cache/readme-deps');
const {marked}=await import(pathToFileURL(P.join(deps,'node_modules/marked/lib/marked.esm.js')));
const {parseFragment}=await import(pathToFileURL(P.join(deps,'node_modules/parse5/dist/index.js')));
const repos={heroes:'HEROES-ASSEMBLE-SHOWCASE',ripple:'RIPPLE',apex:'APEX-CHAOS-SHOWCASE',ragnarok:'RAGNAROK-THE-LAST-ISLAND'};
const root='assets/immersive/portfolio/deck',manifestPath='docs/integration/README_UPSTREAM_SYNC.json';
const hash=x=>createHash('sha256').update(x).digest('hex');
const api=async path=>JSON.parse((await exec('gh',['api',path],{maxBuffer:45*1024*1024})).stdout);
const allowed=new Set('p hr h1 h2 h3 h4 h5 h6 a img picture source div b strong em i s del sub sup span pre code ul ol li dl dt dd blockquote details summary table thead tbody tr th td br kbd'.split(' '));
const text=n=>typeof n==='string'?n:(n?.children??[]).map(text).join('');
const slug=s=>s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-');
await fs.mkdir('docs/integration/readme-upstream',{recursive:true});
await fs.mkdir(root+'/reader-media',{recursive:true});await fs.mkdir('.cache/readme-sync',{recursive:true});
const manifest={schema:1,policy:'Pinned upstream README and original image bytes. Preserve structure/dimensions/picture/details/code. Six owner-approved RIPPLE redirects; selected final Heroes trailer remains runtime override. VI translates the current source through a hash-pinned, complete dictionary; EN retains original source. Missing or outdated translation fails sync.',repositories:[],assets:[]};
for(const [key,repo] of Object.entries(repos)){
 const commit=(await api(`repos/Khanh-glitch/${repo}/commits/main`)).sha;
 const entries=(await api(`repos/Khanh-glitch/${repo}/git/trees/${commit}?recursive=1`)).tree;
 const tree=new Map(entries.map(x=>[x.path,x]));
 const entry=tree.get('README.md');if(!entry)throw Error('Missing README '+repo);
 const bytes=Buffer.from((await api(`repos/Khanh-glitch/${repo}/git/blobs/${entry.sha}`)).content,'base64');
 await fs.writeFile(`.cache/readme-sync/${key}.md`,bytes);
 await fs.writeFile(`docs/integration/readme-upstream/${key}.md`,bytes);
 const assets=new Map(),counts={images:0,headings:0,tables:0,codes:0,removedLinks:0,rewrittenLinks:0,details:0,pictures:0};
 function image(src){
  if(!src)return '';
  const u=new URL(src,`https://raw.githubusercontent.com/Khanh-glitch/${repo}/main/`);
  // Preserve the eight authored technology badges, not invented replacements.
  if(u.hostname==='img.shields.io'&&u.protocol==='https:'&&u.pathname.startsWith('/badge/'))return u.href;
  const prefix=`/Khanh-glitch/${repo}/main/`;
  if(u.origin!=='https://raw.githubusercontent.com'||!u.pathname.startsWith(prefix))throw Error('Unapproved image '+u.href);
  const path=decodeURIComponent(u.pathname.slice(prefix.length)),blob=tree.get(path);
  if(!blob||blob.type!=='blob')throw Error('Missing upstream image '+repo+'/'+path);
  const ext=P.extname(path).toLowerCase();if(!['.png','.webp','.jpg','.jpeg','.svg','.gif'].includes(ext))throw Error('Bad image kind');
  // Include Git blob identity so updating bytes at the same path cannot reuse stale media.
  const local='./reader-media/'+hash(repo+'/'+path+'@'+blob.sha).slice(0,16)+ext;
  assets.set(path,{repo,path,blobSha:blob.sha,bytes:blob.size,local});return local;
 }
 function href(raw){
  if(!raw)return '';
  if(raw.startsWith('#'))return raw;
  const u=new URL(raw,`https://github.com/Khanh-glitch/${repo}/blob/main/`);
  if(!['https:','mailto:'].includes(u.protocol)||u.username||u.password){counts.removedLinks++;return '';}
  if(u.origin==='https://github.com'&&u.pathname.startsWith(`/Khanh-glitch/${repo}/blob/main/`)){
   const path=decodeURIComponent(u.pathname.split('/blob/main/')[1]);
   if(tree.get(path.replace(/\/$/,''))?.type==='tree')u.pathname=u.pathname.replace('/blob/main/','/tree/main/');
  }
  const fixed=currentReadmeReference(u.href);if(fixed!==u.href)counts.rewrittenLinks++;return fixed;
 }
 const anchors=new Map();
 function sanitize(n){
  if(n.nodeName==='#text')return n.value;
  if(!allowed.has(n.tagName))return null;
  const a=Object.fromEntries((n.attrs??[]).map(x=>[x.name,x.value]));
  const o={t:n.tagName,children:(n.childNodes??[]).map(sanitize).filter(x=>x!==null)};
  if(o.t==='a'){if(a.name&&/^[\p{L}\p{N}_-]+$/u.test(a.name))o.anchor=a.name;if(a.href)o.href=href(a.href);}
  if(a.align&&/^(?:center|left|right)$/.test(a.align))o.align=a.align;
  for(const dim of ['width','height'])if(/^(?:[1-9]\d{0,3}|100|[1-9]\d?)%?$/.test(a[dim]||''))o[dim]=a[dim];
  if(a.title)o.title=a.title;
  if(o.t==='img'){o.src=image(a.src);o.alt=a.alt||'';o.badge=/^https:\/\/img.shields.io\//.test(a.src||'');counts.images++;if(!o.badge&&!counts.first)counts.first=o.src;}
  if(o.t==='source'){if(!/^\((?:max-width: 640px|prefers-reduced-motion: reduce)\)$/.test(a.media||''))throw Error('Unsupported picture query '+a.media);o.src=image(a.srcset);o.media=a.media;}
  if(/^h[1-6]$/.test(o.t)){const base=slug(text(o)),n=anchors.get(base)||0;anchors.set(base,n+1);if(base)o.anchor=base+(n?'-'+n:'');counts.headings++;}
  if(o.t==='details'){o.open='open' in a;counts.details++;}
  if(o.t==='code'&&/^language-[\w-]+$/.test(a.class||''))o.codeLanguage=a.class.slice(9);
  if(o.t==='table')counts.tables++;if(o.t==='pre')counts.codes++;if(o.t==='picture')counts.pictures++;
  return o;
 }
 const parsed=parseFragment(marked.parse(bytes.toString(),{gfm:true}));
 const doc={version:2,source:`https://github.com/Khanh-glitch/${repo}/blob/main/README.md`,commit,sha256:hash(bytes),language:'en',tree:parsed.childNodes.map(sanitize).filter(n=>n!==null),counts};
 const queue=[...assets.values()];
 await Promise.all(Array.from({length:5},async()=>{
  for(let asset;(asset=queue.shift());){
   const destination=P.join(root,asset.local.slice(2));let content=await fs.readFile(destination).catch(()=>null);
   const valid=b=>b&&createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`),b])).digest('hex')===asset.blobSha;
   if(!valid(content)){content=Buffer.from((await api(`repos/Khanh-glitch/${repo}/git/blobs/${asset.blobSha}`)).content,'base64');if(!valid(content))throw Error('Git blob mismatch '+asset.path);}
   if(!content.length||content.length>=25*1024*1024)throw Error('Invalid image weight '+asset.path);
   if(asset.path.endsWith('.svg')&&/<(?:script|foreignObject)|\bon[a-z]+\s*=|(?:href\s*=\s*["'](?:https?:)?\/\/)|@import/i.test(content.toString()))throw Error('Active SVG '+asset.path);
   await fs.writeFile(destination,content);asset.sha256=hash(content);manifest.assets.push(asset);
  }
 }));
 const dictionary=JSON.parse(await fs.readFile(`docs/integration/readme-translations/${key}-vi.json`,'utf8'));
 const vi=translateReadme(doc,dictionary);
 await fs.writeFile(`${root}/full-readme-${key}.json`,JSON.stringify(doc)+'\n');
 await fs.writeFile(`${root}/full-readme-${key}-vi.json`,JSON.stringify(vi)+'\n');
 manifest.repositories.push({key,repo,commit,readmeBlobSha:entry.sha,readmeSha256:doc.sha256,original:`docs/integration/readme-upstream/${key}.md`,counts,translationSha256:vi.translationSha256,localePolicy:'EN original; VIE fully translated current prose/alt/title. Images, structure, anchors, code, names and game UI labels retained.'});
 console.log('README_SYNCED',key,commit,counts);
}
manifest.assets.sort((a,b)=>(a.repo+'/'+a.path).localeCompare(b.repo+'/'+b.path));
// Bust the entire reader import chain and JSON snapshots without disabling
// long-lived caching of byte-identified images and unrelated media.
const revision=hash(JSON.stringify(manifest.repositories)).slice(0,16);
manifest.readerRevision=revision;
for(const path of ['assets/immersive/src/exhibition.js','assets/immersive/src/spatial-deck.js','assets/immersive/src/editorial-instruments.js']){
 let js=await fs.readFile(path,'utf8');
 for(const name of ['spatial-deck.js','editorial-instruments.js','readme-reader.js','editorial-instruments.css']){
  const escaped=name.replaceAll('.','\\.');
  js=js.replace(new RegExp('(\\./'+escaped+')(?:\\?[^\"\']*)?(?=[\"\'])','g'),'$1?v=readme-'+revision);
 }
 await fs.writeFile(path,js);
}
const readerPath='assets/immersive/src/readme-reader.js';
let reader=await fs.readFile(readerPath,'utf8');
reader=reader.replace(/export const README_SNAPSHOT_REVISION='[^']*';/,`export const README_SNAPSHOT_REVISION='${revision}';`);
await fs.writeFile(readerPath,reader);
await fs.writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');console.log('README_SYNC_COMPLETE',manifest.assets.length,'original media files');
