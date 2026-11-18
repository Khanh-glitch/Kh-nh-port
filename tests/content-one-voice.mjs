import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// One voice, one telling. The cockpit holds nineteen dossiers; the island shows
// twelve rooms. A work may stand in a room, but it is *described* in exactly one
// place, so an island row that names a dossier carries no second sentence about
// it. These assertions are the ones a reader would make with a pen, written so
// they run instead.
const content = JSON.parse(readFileSync('assets/immersive/portfolio/cockpit_content.json', 'utf8'))
const island = readFileSync('source/src/content.ts', 'utf8')

const norm = (text) => String(text)
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()

// ── the cockpit: nineteen dossiers, each one complete and inside its glass ──
assert.equal(content.works.length, 19, 'nineteen dossiers')
assert.equal(content.schema, 'cockpit.content.v2', 'schema marks the dossier field set')
// `detail` described every work a second time in another register and no screen
// ever drew it. It is gone from the data, so it cannot come back unnoticed.
assert.deepEqual(content.works.filter((w) => 'detail' in w).map((w) => w.id), [],
  'no unused second telling of a work')
assert.equal(new Set(content.works.map((w) => w.id)).size, 19, 'one dossier per work')
assert.equal(new Set(content.works.map((w) => w.title.vi)).size, 19, 'one title per work')

const BUDGET = {tagline: 44, headline: 92, role: 58}
for (const work of content.works) {
  for (const [field, limit] of Object.entries(BUDGET)) {
    assert.ok(work[field]?.vi && work[field]?.en, `${work.id}: ${field} in both languages`)
    for (const [lang, text] of Object.entries(work[field])) {
      assert.ok(text.length <= limit, `${work.id}: ${field}.${lang} is ${text.length} > ${limit}`)
    }
  }
  assert.ok(work.summary?.vi && work.summary?.en, `${work.id}: summary in both languages`)
  assert.ok(work.summary.vi.length <= 240, `${work.id}: summary.vi too long for four drawn lines`)
  assert.ok(work.contributions.length > 0, `${work.id}: at least one thing I actually did`)
  assert.ok(work.contributions.length <= 4, `${work.id}: the glass draws at most four rows`)
  for (const item of work.contributions) {
    assert.ok(item.vi && item.en, `${work.id}: contribution in both languages`)
    assert.ok(item.vi.length <= 62, `${work.id}: contribution.vi over 62 chars`)
  }
  if (work.outcome) {
    for (const [lang, text] of Object.entries(work.outcome.text)) {
      assert.ok(text.length <= 112, `${work.id}: outcome.${lang} over 112 chars`)
    }
    assert.ok(work.outcome.basis, `${work.id}: an outcome states its basis`)
  }
  // A headline that carries no fact is a slogan. These are the words that were
  // doing that job before the rewrite; none of them may come back.
  for (const word of ['hành trình', 'khoảnh khắc', 'tỏa sáng', 'đánh thức', 'chạm đến trái tim', 'khẳng định']) {
    assert.ok(!work.headline.vi.toLowerCase().includes(word), `${work.id}: headline is a slogan (${word})`)
  }
  assert.ok(work.headline.vi.trim().endsWith('.'), `${work.id}: headline is one sentence`)
}

// ── the island: rooms, not a second catalogue ──────────────────────────────
const panels = island.slice(island.indexOf('export const PANELS'))
const rows = [...panels.matchAll(/\{ name:'([^']*)', meta:'([^']*)', desc:'([^']*)'(, url:'([^']*)')? \}/g)]
  .map((m) => ({name: m[1], meta: m[2], desc: m[3], url: m[5]}))
assert.ok(rows.length >= 30, 'the island cards still carry their rows')

const byTitle = new Map(content.works.map((w) => [norm(w.title.vi), w.id]))
const retold = rows.filter((row) => byTitle.has(norm(row.name)) && row.desc)
assert.deepEqual(retold.map((r) => r.name), [],
  'a row that names a dossier must not describe it again — the description lives in the cockpit')

// Every work that a room offers must still be reachable: a pointer row keeps
// its public destination, so removing the second telling cost no link.
const pointers = rows.filter((row) => byTitle.has(norm(row.name)))
assert.ok(pointers.length >= 8, 'the island still points at the dossiers it used to retell')

// A pointer must lead to the same place the dossier publishes. If a room row
// sent the visitor somewhere the dossier does not mention, the two surfaces
// would be describing two different works with one name.
for (const row of pointers) {
  if (!row.url) continue
  const work = content.works.find((w) => norm(w.title.vi) === norm(row.name))
  const published = (work.links ?? []).map((l) => l.url)
  assert.ok(published.includes(row.url),
    `${row.name}: the island row opens ${row.url}, which the dossier does not publish`)
}

// ── both surfaces speak in the first person, or about the thing itself ─────
const bodies = [...panels.matchAll(/body:\[\s*'([^']+)'/g)].map((m) => m[1])
for (const line of bodies) {
  assert.ok(!/^(Những|Một hành trình|Hãy)/.test(line), 'island body line opens like a slogan: ' + line)
}
const person = content.person
assert.match(person.lead.vi, /tôi/i, 'the lead is written by the person, not about him')
assert.match(person.intro.vi, /tôi/i, 'the intro is written in the first person')

console.log('HX9_CONTENT_ONE_VOICE_PASS')
