import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {makeCatalog} from '../assets/immersive/src/recruiter-catalog.js';
const require=createRequire(import.meta.url),ts=require('../source/node_modules/typescript');
const content=JSON.parse(readFileSync('assets/immersive/portfolio/cockpit_content.json','utf8'));
const works=makeCatalog(content,{},new URLSearchParams());
const module=ts.transpileModule(readFileSync('source/src/content.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {PANELS,ISLAND_PROJECTS,PROJECT_ZONE}=await import('data:text/javascript;base64,'+Buffer.from(module).toString('base64'));
const links=new Map();
for(const w of works)for(const url of [w.source,w.showcase,w.target,...(w.links||[]).map(l=>l.url)])if(url){if(!links.has(url))links.set(url,[]);links.get(url).push(w.id);}
const github=[...new Set([...links.keys()].map(u=>u.match(/^https:\/\/github\.com\/([^/]+\/[^/#?]+)/)?.[1]).filter(Boolean))];
let githubChecks=[];
if(process.argv.includes('--network'))githubChecks=github.map(repo=>{
 try{const result=JSON.parse(execFileSync('gh',['api','repos/'+repo],{encoding:'utf8'}));return {repo,public:result.private===false,url:result.html_url,defaultBranch:result.default_branch};}
 catch{return {repo,public:false,error:'Not accessible through configured GitHub connection; never assume public.'};}
});
const projects=works.map(w=>({id:w.id,name:w.name,zone:PROJECT_ZONE[w.id],islandPresent:ISLAND_PROJECTS.some(p=>p.id===w.id)&&PANELS[PROJECT_ZONE[w.id]]?.items.some(p=>p.projectId===w.id),role:!!w.role,summary:!!w.summary,contributions:w.points?.length||0,visual:!!(w.image||w.jacket||w.cover||w.clip),localReadme:w.readme||null,source:w.source||null,live:w.target||null,gaps:[...(!w.role?['vai trò']:[]),...(!w.summary?['bối cảnh/tóm tắt']:[]),...(!w.points?.length?['đóng góp cụ thể']:[])]}));
const driveGroups=new Map();for(const [url,ids] of links){const id=url.match(/drive\.google\.com\/file\/d\/([^/]+)/)?.[1];if(id){const a=driveGroups.get(id)||new Set();ids.forEach(x=>a.add(x));driveGroups.set(id,a);}}
const sharedDriveEvidence=[...driveGroups].filter(([,ids])=>ids.size>1).map(([driveId,ids])=>({driveId,projects:[...ids]}));
const report={catalogCount:works.length,islandCount:ISLAND_PROJECTS.length,missingOnIsland:projects.filter(p=>!p.islandPresent).map(p=>p.id),githubChecks,sharedDriveEvidence,projects,links:[...links].map(([url,projects])=>({url,projects:[...new Set(projects)],accessChecked:url.startsWith('https://github.com/')?'repository metadata only':'not permission/frame-policy verified'}))};
mkdirSync('docs/verification/project-reliability',{recursive:true});
writeFileSync('docs/verification/project-reliability/inventory.json',JSON.stringify(report,null,2)+'\n');
writeFileSync('docs/verification/project-reliability/PROJECT_MATRIX.md','# Ma trận dữ liệu dự án\n\nSinh từ danh mục thực tế; không coi URL có mặt là bằng chứng URL chạy/nhúng được. Cột ảnh/clip chỉ kiểm tra trường khai báo trực tiếp trong catalog, không kiểm kê toàn bộ tư liệu ở các renderer hoặc Drive. Audio, workflow và hồ sơ chữ không bắt buộc có ảnh.\n\n| Dự án | Khu đảo | Đóng góp đã ghi | Có ảnh/clip khai báo ở catalog | Khoảng trống cần bổ sung |\n|---|---|---:|---|---|\n'+projects.map(p=>`| ${p.name} | ${p.zone} | ${p.contributions} | ${p.visual?'Có':'Chưa'} | ${p.gaps.join(', ')||'—'} |`).join('\n')+'\n\nCác dự án dùng chung một tư liệu Drive (có thể là hai cách tuyển chọn, không tự ý xóa/gộp):\n'+sharedDriveEvidence.map(x=>'- '+x.projects.join(' / ')).join('\n')+'\n');
console.log(JSON.stringify({projects:projects.length,missingOnIsland:report.missingOnIsland,githubChecks,sharedDriveEvidence},null,2));
