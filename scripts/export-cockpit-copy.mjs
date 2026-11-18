#!/usr/bin/env node
// Rebuilds the data block inside tools/cockpit-copy/index.html from the real
// sources, so the editor can never drift from what the cockpit actually draws.
//   node scripts/export-cockpit-copy.mjs           → refresh the editor
//   node scripts/export-cockpit-copy.mjs --check   → fail if it is stale
import { readFileSync, writeFileSync } from 'node:fs';
import { EDITOR, buildFields, buildStatic, readSources } from './cockpit-copy-fields.mjs';

const START = '/* GENERATED:START */';
const END = '/* GENERATED:END */';

const sources = readSources();
const payload = {
  generatedAt: new Date().toISOString().slice(0, 10),
  fields: buildFields(sources),
  static: buildStatic(sources),
};
const block = `${START}\nwindow.HX9_COPY = ${JSON.stringify(payload)};\n${END}`;

const html = readFileSync(EDITOR, 'utf8');
const from = html.indexOf(START);
const to = html.indexOf(END);
if (from < 0 || to < 0) throw new Error('generated markers missing in ' + EDITOR);
const next = html.slice(0, from) + block + html.slice(to + END.length);

if (process.argv.includes('--check')) {
  if (next !== html) {
    console.error('HX9_COPY_EDITOR_STALE: run node scripts/export-cockpit-copy.mjs');
    process.exit(1);
  }
  console.log(`HX9_COPY_EDITOR_IN_SYNC: ${payload.fields.length} fields`);
  process.exit(0);
}

writeFileSync(EDITOR, next);
console.log(`HX9_COPY_EDITOR_EXPORTED: ${payload.fields.length} fields → ${EDITOR}`);
