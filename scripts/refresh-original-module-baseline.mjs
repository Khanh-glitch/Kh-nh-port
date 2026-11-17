// Rebuild the frozen embedded-module baseline from the actual latest
// repository-wide commit, not from a stale JSON file carried by an older branch.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=process.argv[2]||'0b99b1279799e4f003fc3ed1256e09fb21ea3499';
const html=execFileSync('git',['show',base+':index.html'],{encoding:'utf8',maxBuffer:16*1024*1024});
const tag='<script id="orbita-embedded-map" type="application/json">';
const begin=html.indexOf(tag),end=html.indexOf('</script>',begin+tag.length);
assert(begin>=0&&end>begin,'Baseline commit does not contain the expected standalone ESM map');
const map=JSON.parse(html.slice(begin+tag.length,end));
const path='tests/integration-original-modules.json';
const baseline=JSON.parse(readFileSync(path,'utf8'));
let refreshed=0;
for(const key of Object.keys(baseline)){
 assert(typeof map[key]==='string'&&map[key].startsWith('data:'),'Baseline embedded module missing: '+key);
 baseline[key]=createHash('sha256').update(map[key]).digest('hex');
 refreshed++;
}
writeFileSync(path,JSON.stringify(baseline,null,2)+'\n');
console.log('FROZEN_MODULE_BASELINE_REFRESHED',refreshed,'FROM',base);
