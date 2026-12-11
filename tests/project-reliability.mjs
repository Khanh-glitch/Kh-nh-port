import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {makeCatalog} from '../assets/immersive/src/recruiter-catalog.js';
const read=p=>readFileSync(p,'utf8'),require=createRequire(import.meta.url),ts=require('../source/node_modules/typescript');
const works=makeCatalog(JSON.parse(read('assets/immersive/portfolio/cockpit_content.json')),{},new URLSearchParams());
const js=ts.transpileModule(read('source/src/content.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {ISLAND_PROJECTS,PANELS,PROJECT_ZONE}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
assert.equal(ISLAND_PROJECTS.length,works.length);assert.equal(new Set(ISLAND_PROJECTS.map(p=>p.id)).size,works.length);
for(const w of works){const p=ISLAND_PROJECTS.find(p=>p.id===w.id);assert(p,w.id);assert.equal(p.role,w.role||'');assert.deepEqual(p.points,w.points||[]);assert(PANELS[PROJECT_ZONE[w.id]].items.some(i=>i.projectId===w.id),'Missing native island dossier '+w.id);assert(PANELS.about.items.some(i=>i.projectId===w.id));}
for(const id of ['motivational-voiceover','historical-voiceover']){const w=works.find(w=>w.id===id);assert(w.embed?.endsWith('/preview'),id+' must expose its supplied recording, not a text-only slate');assert.equal(w.mediaKind,'audio');}
await import('./product-live-previews.mjs');
assert.match(read('source/src/scene/PanelText.tsx'),/material-depthWrite=\{false\}/);assert.match(read('source/src/scene/Label.tsx'),/mesh.material.depthWrite = false/);
assert.match(read('source/src/ui/Overlay.tsx'),/useDossierContent\(\)/);
const dossier=read('source/src/scene/EditorialDossier.tsx');assert.match(dossier,/export function useDossierContent/);assert.match(dossier,/item.projectId \? setSelectedProject/);assert.match(dossier,/story\[storyPage\]/);assert.doesNotMatch(dossier,/<SpatialGlass/);
assert.match(read('source/src/scene/Station.tsx'),/station-halo-screen/);assert.match(read('source/src/scene/Station.tsx'),/HALO_R,HALO_R,1.40,128/);
assert.match(read('assets/immersive/src/spatial-deck.js'),/image.src=frames\[at\].src/);assert.match(read('assets/immersive/src/spatial-deck.js'),/if\(photoLayer\)/);
console.log('PROJECT_RELIABILITY_PASS: canonical project parity, all island dossiers reachable, audio originals, phone projection and explicit ownership, reliable exit, no text depth writes, native dossier reading, restored halo, original photo reader');
