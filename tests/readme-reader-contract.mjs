import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {currentReadmeReference,RIPPLE_RETIRED_PATHS,RIPPLE_REPOSITORY} from '../assets/immersive/src/readme-link-policy.js';
const dir='assets/immersive/portfolio/deck/';
const manifest=JSON.parse(readFileSync('docs/integration/README_UPSTREAM_SYNC.json','utf8'));
const expected={heroes:[92,9,5,0,1,2],ripple:[28,6,5,3,4,16],apex:[2,5,2,0,0,0],ragnarok:[11,8,0,0,3,8]};
const local=new Set(),links=[];
for(const repo of manifest.repositories){
 const data=JSON.parse(readFileSync(dir+'full-readme-'+repo.key+'.json','utf8'));
 assert.equal(data.version,2);assert.equal(data.commit,repo.commit);assert.equal(data.sha256,repo.readmeSha256);
 const raw=readFileSync(repo.original);assert.equal(createHash('sha256').update(raw).digest('hex'),data.sha256);
 const blob=createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${raw.length}\0`),raw])).digest('hex');assert.equal(blob,repo.readmeBlobSha);
 const hits=[0,0,0,0,0,0];
 function walk(n){
  if(typeof n==='string')return;
  assert(!/^(script|iframe|object|embed|form|style|input|button)$/.test(n.t));
  if(n.src){
   if(n.src.startsWith('https:'))assert.match(n.src,/^https:\/\/img\.shields\.io\/badge\//);
   else{assert.match(n.src,/^\.\/reader-media\/[a-f0-9]{16}\.(?:jpg|webp|svg|png|jpeg|gif)$/);assert(existsSync(dir+n.src.slice(2)));local.add(n.src);}
  }
  if(n.href){assert(!/^javascript:|^data:/i.test(n.href));links.push(n.href);}
  if(n.t==='img')hits[0]++;if(/^h[1-6]$/.test(n.t))hits[1]++;if(n.t==='table')hits[2]++;if(n.t==='pre')hits[3]++;if(n.t==='details')hits[4]++;if(n.t==='picture')hits[5]++;
  n.children?.forEach(walk);
 }
 data.tree.forEach(walk);assert.deepEqual(hits,expected[repo.key],repo.key+' retains full current source structure');
}
assert.equal(manifest.assets.length,150);
const reader=readFileSync('assets/immersive/src/readme-reader.js','utf8');
assert(reader.includes("README_SNAPSHOT_REVISION='"+manifest.readerRevision+"'"));
assert(reader.includes("+'?v='+README_SNAPSHOT_REVISION"));
for(const file of ['exhibition.js','spatial-deck.js','editorial-instruments.js'])assert(readFileSync('assets/immersive/src/'+file,'utf8').includes('?v=readme-'+manifest.readerRevision));assert.equal(local.size,150);
for(const asset of manifest.assets){
 const bytes=readFileSync(dir+asset.local.slice(2));assert(bytes.equals(readFileSync('dist-pages/'+dir+asset.local.slice(2))),'Published media must match original source');assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);assert.equal(createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`),bytes])).digest('hex'),asset.blobSha);
}
for(const path of RIPPLE_RETIRED_PATHS){const u='https://github.com/Khanh-glitch/RIPPLE/blob/main/'+path;assert.equal(currentReadmeReference(u),RIPPLE_REPOSITORY);assert(!links.includes(u),'Newest README must not retain broken archived references');}
assert.equal(currentReadmeReference('https://github.com/Khanh-glitch/RIPPLE/blob/main/README.md'),'https://github.com/Khanh-glitch/RIPPLE/blob/main/README.md');
console.log('README_READER_CONTRACT_PASS: 4 pinned originals, current full structure, 150 byte-exact local upstream assets, safe links, six explicit RIPPLE repairs');
