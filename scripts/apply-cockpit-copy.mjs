#!/usr/bin/env node
// Applies a patch exported by tools/cockpit-copy/index.html back into the real
// sources, then rebuilds the runtime and re-runs the gates.
//   node scripts/apply-cockpit-copy.mjs hx9-copy-2026-11-18.json
//   node scripts/apply-cockpit-copy.mjs patch.json --dry
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const dry = args.includes('--dry');
const skipVerify = args.includes('--no-verify');
if (!file) {
  console.error('usage: node scripts/apply-cockpit-copy.mjs <patch.json> [--dry] [--no-verify]');
  process.exit(2);
}

const { CONTENT, EXHIBITION, buildFields, objectLiteral, readSources } = await import('./cockpit-copy-fields.mjs');
let patch;
try { patch = JSON.parse(readFileSync(file, 'utf8')); }
catch (error) { console.error(`cannot read patch ${file}: ${error.message}`); process.exit(2); }
if (patch?.schema !== 'hx9-copy-patch@1') {
  console.error(`unsupported patch schema: ${patch?.schema}`);
  process.exit(2);
}

const sources = readSources();
const fields = new Map(buildFields(sources).map((f) => [f.id, f]));
const content = sources.content;
const ui = sources.ui;
const statuses = sources.statuses;

const applied = [];
const skipped = [];

function setWork(id, key, lang, value) {
  const work = content.works.find((w) => w.id === id);
  if (!work) return false;
  if (key === 'outcome') {
    if (!work.outcome?.text) return false;
    work.outcome.text[lang] = value;
    return true;
  }
  if (key.startsWith('contrib.')) {
    const index = Number(key.slice(8));
    if (!work.contributions?.[index]) return false;
    work.contributions[index][lang] = value;
    return true;
  }
  if (!work[key]) return false;
  work[key][lang] = value;
  return true;
}

for (const [path, raw] of Object.entries(patch.changes ?? {})) {
  const value = String(raw);
  const dot = path.lastIndexOf('.');
  const lang = path.slice(dot + 1);
  const id = path.slice(0, dot);
  const field = fields.get(id);
  if (!field || (lang !== 'vi' && lang !== 'en') || field.single) { skipped.push(path); continue; }
  let ok = false;
  if (field.kind === 'ui') {
    if (ui[field.key]) { ui[field.key][lang] = value; ok = true; }
  } else if (field.kind === 'status') {
    if (statuses[field.key]) { statuses[field.key][lang === 'vi' ? 0 : 1] = value; ok = true; }
  } else if (field.kind === 'name') {
    if (!content.person.name || typeof content.person.name !== 'object') {
      const current = String(content.person.name ?? '');
      content.person.name = { vi: current, en: current };
    }
    content.person.name[lang] = value;
    ok = true;
  } else if (field.kind === 'person') {
    if (content.person[field.key]) { content.person[field.key][lang] = value; ok = true; }
  } else if (field.kind === 'work' || field.kind === 'contrib') {
    ok = setWork(field.workId, field.kind === 'contrib' ? `contrib.${field.index}` : field.key, lang, value);
  }
  if (ok) applied.push({ path, value }); else skipped.push(path);
}

if (!applied.length) {
  console.log('nothing to apply');
  process.exit(skipped.length ? 1 : 0);
}

const quote = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const uiBody = '{\n' + Object.entries(ui).map(([k, v]) => `    ${k}: { vi: ${quote(v.vi)}, en: ${quote(v.en)} },`).join('\n') + '\n}';
const statusBody = '{\n' + Object.entries(statuses).map(([k, v]) => `    ${k}: [${quote(v[0])}, ${quote(v[1])}],`).join('\n') + '\n}';

let src = sources.src;
const uiLiteral = objectLiteral(src, 'const ui = {');
src = src.slice(0, uiLiteral.start) + uiBody + src.slice(uiLiteral.end);
const statusLiteral = objectLiteral(src, 'const statuses = {');
src = src.slice(0, statusLiteral.start) + statusBody + src.slice(statusLiteral.end);

if (dry) {
  console.log(`DRY RUN · would apply ${applied.length} changes${skipped.length ? `, skip ${skipped.length}` : ''}`);
  for (const a of applied) console.log('  ·', a.path, '→', a.value);
  for (const s of skipped) console.log('  !', s, '(unknown)');
  process.exit(0);
}

writeFileSync(CONTENT, JSON.stringify(content, null, 2) + '\n');
writeFileSync(EXHIBITION, src);
console.log(`HX9_COPY_APPLIED: ${applied.length} strings${skipped.length ? ` · skipped ${skipped.length} unknown` : ''}`);

if (!skipVerify) {
  const run = (script, extra = []) => {
    process.stdout.write(`\n$ node ${script} ${extra.join(' ')}\n`);
    execFileSync(process.execPath, [script, ...extra], { stdio: 'inherit' });
  };
  run('scripts/export-cockpit-copy.mjs');
  run('scripts/sync-hx9-runtime.mjs');
  run('scripts/check-hx9-recruiter-triad.mjs');
  run('tests/hx9-recruiter-screens.mjs');
}
