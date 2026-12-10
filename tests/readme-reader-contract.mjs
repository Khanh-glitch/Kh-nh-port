import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const dir='assets/immersive/portfolio/deck/';
const counts={heroes:[6,3,2,0],ripple:[3,3,0,1],apex:[2,5,2,0],ragnarok:[29,9,4,2]};
const names=new Set(),docs={};
for(const [id,expected] of Object.entries(counts)){
 const data=JSON.parse(readFileSync(dir+'full-readme-'+id+'.json','utf8'));docs[id]=data;
 assert.equal(data.version,2);assert.match(data.sha256,/^[a-f0-9]{64}$/);
 const hits=[0,0,0,0];
 const visit=n=>{
  if(typeof n==='string')return;
  assert.doesNotMatch(n.t,/script|iframe|object|embed|form|style|input|button/);
  if(n.src){assert.match(n.src,/^\.\/reader-media\/[a-f0-9]{16}\.(?:jpg|webp|svg|png|jpeg|gif)$/);assert.ok(existsSync(dir+n.src.slice(2)));names.add(n.src);}
  if(n.href?.startsWith("./reader-media/")){assert.ok(existsSync(dir+n.href.slice(2)));names.add(n.href);}
  if(n.href)assert.doesNotMatch(n.href,/soul-of-hero\.vercel\.app|\/Khanh-glitch\/(?:APEX-CHAOS|Heroes-Assemble|Soul-of-Hero)(?:\/|$)|^javascript:/i);
  if(n.t==='img')hits[0]++;if(/^h[1-6]$/.test(n.t))hits[1]++;if(n.t==='table')hits[2]++;if(n.t==='pre')hits[3]++;
  n.children?.forEach(visit);
 };data.tree.forEach(visit);assert.deepEqual(hits,expected,id);
}
const ripple=readFileSync(dir+docs.ripple.counts.first.slice(2));
assert.equal(createHash('sha256').update(ripple).digest('hex'),'781b86865edd002a2d681fcbed79d7e93453e760d09bb543b282932b7bfa5196');
assert.equal(names.size,45);
console.log('PASS full original README content trees and all 45 approved assets local; protected Ragnarok origins filtered');