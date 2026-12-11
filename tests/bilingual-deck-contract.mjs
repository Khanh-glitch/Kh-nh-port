import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeCatalog,projectStage,localWork} from '../assets/immersive/src/recruiter-catalog.js';
import {authorRoles} from '../assets/immersive/src/readme-reader.js';
import {translateReadme} from '../scripts/localize-readme-tree.mjs';
const where='assets/immersive/portfolio/deck/';
for(const id of ['heroes','ripple','apex','ragnarok']){
 const source=lang=>JSON.parse(readFileSync(where+'full-readme-'+id+(lang==='vi'?'-vi':'')+'.json','utf8'));
 const en=source('en'),vi=source('vi');
 A.equal(en.language,'en');A.equal(vi.language,'vi');A.equal(vi.sourceLanguage,'en');
 A.equal(en.sha256,vi.sha256);A.equal(en.commit,vi.commit);
 const dictionary=JSON.parse(readFileSync('docs/integration/readme-translations/'+id+'-vi.json','utf8'));
 A.deepEqual(vi,translateReadme(en,dictionary));
 A.throws(()=>translateReadme({...en,sha256:'stale'},dictionary),/out of date/);
 A.throws(()=>translateReadme({...en,tree:[...en.tree,'Unreviewed future README sentence.']},dictionary),/Untranslated/);
 let changed=0,diagrams=0;
 function node(a,b,hold=false){
  A.equal(typeof a,typeof b);
  if(typeof a==='string'){if(hold)A.equal(a,b);else if(a!==b)changed++;return;}
  A.equal(a.t,b.t);
  A.deepEqual({...a,children:[],alt:null,title:null,diagram:null},{...b,children:[],alt:null,title:null,diagram:null});
  A.equal(a.children.length,b.children.length);
  if(a.diagram){
   A.ok(b.diagram);
   for(const [x,lg]of [[a,'en'],[b,'vi']]){
    A.match(x.diagram.src,new RegExp('ragnarok-(?:loop|engine)-'+lg+'\\.svg$'));
    const svg=readFileSync(where+x.diagram.src.slice(2),'utf8');
    A.doesNotMatch(svg,/<(?:script|foreignObject)|\bon\w+\s*=|@import|href\s*=\s*["'](?:https?:)?\/\//i);
   } diagrams++;
  }
  const keep=hold||['pre','code','kbd'].includes(a.t);
  for(let i=0;i<a.children.length;i++)node(a.children[i],b.children[i],keep);
 }
 A.equal(en.tree.length,vi.tree.length);en.tree.forEach((n,i)=>node(n,vi.tree[i]));
 A.ok(changed>12,id);A.equal(diagrams,0,id); // Current README uses authentic upstream artwork, not old generated diagrams.
}
const data=JSON.parse(readFileSync('assets/immersive/portfolio/cockpit_content.json','utf8'));
const c=makeCatalog(data),h=c.find(x=>x.id==='heroes-assemble'),r=c.find(x=>x.id==='ripple');
A.equal(c.length,26);A.equal(localWork(h,'en').name,h.name);A.equal(localWork(r,'en').name,r.name);
A.deepEqual(authorRoles(h,'en'),['Combat design','Cinematic production']);A.deepEqual(authorRoles(r,'vi'),['Thiết kế tương tác','Vật lý & âm thanh']);
A.equal(projectStage(h,'en').action,'Watch video →');A.equal(projectStage(r,'vi').action,'Chơi thử ngay →');
console.log('BILINGUAL_DECK_PASS: all 4 CURRENT translated trees, complete hash-pinned dictionaries, identical structure/artwork/links/anchors/code, stale/incomplete translations rejected, 26 fixed project titles');