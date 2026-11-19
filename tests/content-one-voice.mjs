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
// ── the copy talks about the work, never about "I" ─────────────────────────
// The owner read the dossiers and said it plainly: a heap of "tôi", each one
// saying nothing. The register he asked for is the one his own overview uses —
// "Đưa mọi ý tưởng từ nháp thành trải nghiệm thật nơi người dùng": the work is
// the subject, and the line says what it turns into what. So the first person
// is now banned across every shipped string, not required in two of them.
const FIRST_PERSON_VI = /(^|[^\p{L}])tôi([^\p{L}]|$)|chúng tôi|của tôi/iu
const FIRST_PERSON_EN = /(^|[^\w-])I([^\w-]|$)|\bmy\b|\bwe\b|\bour\b|\bI'/
const shipped = []
const collect = (where, pair) => {
  for (const [lang, text] of Object.entries(pair ?? {})) {
    if (typeof text === 'string') shipped.push({where: `${where}.${lang}`, lang, text})
  }
}
collect('person.lead', content.person.lead)
collect('person.intro', content.person.intro)
collect('person.role', content.person.role)
for (const section of content.sections) collect('section ' + section.id, section.intro)
for (const work of content.works) {
  for (const field of ['title', 'tagline', 'headline', 'summary', 'role']) collect(`${work.id}.${field}`, work[field])
  for (const [i, item] of work.contributions.entries()) collect(`${work.id}.contrib.${i}`, item)
  if (work.outcome) collect(`${work.id}.outcome`, work.outcome.text)
}
assert.ok(shipped.length >= 120, 'the sweep must look at the whole dossier, not a sample')
const speaking = shipped.filter(({lang, text}) => lang === 'en' ? FIRST_PERSON_EN.test(text) : FIRST_PERSON_VI.test(text))
assert.deepEqual(speaking.map((s) => s.where + ': ' + s.text), [],
  'a dossier line speaks in the first person again — the work is the subject')

// The island's own copy follows the same rule: one product, one voice.
for (const file of ['source/src/content.ts', 'source/src/stage/shows.ts', 'assets/immersive/src/exhibition.js']) {
  const source = readFileSync(file, 'utf8')
  const lines = source.split('\n').map((line, i) => ({line, at: i + 1})).filter(({line}) => FIRST_PERSON_VI.test(line))
  assert.deepEqual(lines.map((l) => `${file}:${l.at} ${l.text ?? l.line.trim()}`), [],
    'first person crept back into the island copy')
}

// The cockpit's own labels follow the rule too: "PHẦN ĐÃ LÀM" was paired with
// "MY PART", which put the first person back on every dossier.
const exhibition = readFileSync('assets/immersive/src/exhibition.js', 'utf8')
assert.ok(!/'MY PART'|\bmy part\b/i.test(exhibition), 'the cockpit labels speak in the first person')
assert.match(exhibition, /contribution: \{ vi: 'PHẦN ĐÃ LÀM', en: 'PART DONE' \}/)

// ── every line has the shape he asked for: from X, to Y ───────────────────
// "Đưa một bài tập học phần thành phim quảng bá: dẫn nhóm, viết lời bình, diễn
// trước máy quay." was rejected on sight: it lists the tasks and never says what
// the thing *became*, so nothing in it shows the strength to an employer. The
// samples he gave all have one shape — the humble input on the left, the
// finished thing on the right. That shape is what the test now asks for.
const ARROW_VI = /thành|từ |vào |sang |lên /i
const ARROW_EN = /\bturns?\b|\bturned\b|\bputs?\b|\btakes?\b|\bbrings?\b|\bpushes?\b|\bled\b|\bcut\b/i
for (const work of content.works) {
  assert.match(work.headline.vi, ARROW_VI,
    `${work.id}: the line must say what it became (X → Y), not what was done — ${work.headline.vi}`)
  assert.match(work.headline.en, ARROW_EN,
    `${work.id}: the English line must say what it became (X → Y) — ${work.headline.en}`)
  assert.doesNotMatch(work.headline.vi, /phần việc|đảm nhận việc/i,
    `${work.id}: headline reads like a CV form field — ${work.headline.vi}`)
  assert.doesNotMatch(work.summary.vi, /^Phần việc/i,
    `${work.id}: summary opens like a CV form field — ${work.summary.vi}`)
}

// The lines he rejected, by name. A shape rule cannot measure whether a sentence
// is compelling — that is his judgement — but it can hold the exact sentences he
// sent back, so no later edit quietly restores one of them.
const REJECTED = [
  'Đưa một bài tập học phần thành phim quảng bá: dẫn nhóm, viết lời bình, diễn trước máy quay.',
  'Kênh video ngắn vận hành trọn một vòng: chọn đề, viết, dựng, lồng tiếng, đăng bài.',
  'Giữ hậu cần và xử lý rủi ro cho một live concert của UEH.',
  'Điều phối cánh sân khấu và phối hợp cue trong một chương trình nhiều lớp vận hành.',
  'Ghi lại các lần hát trên sân khấu bằng một tuyển tập ảnh.',
]
const headlines = content.works.map((w) => w.headline.vi)
for (const line of REJECTED) {
  assert.ok(!headlines.includes(line), 'câu đã bị chủ dự án bác đã quay lại: ' + line)
}

// ── a line that carries no fact is filler, and filler is what he called it ──
const FILLER = ['thật sự', 'vô cùng', 'hết mình', 'đam mê', 'tâm huyết', 'một cách', 'những điều', 'mang đến']
for (const work of content.works) {
  const line = work.headline.vi.toLowerCase()
  for (const word of FILLER) {
    assert.ok(!line.includes(word), `${work.id}: headline is filler (${word}) — ${work.headline.vi}`)
  }
  // The one-line telling opens on a verb or a noun, never on a pronoun and
  // never on "Những"/"Một hành trình"-style throat-clearing.
  assert.ok(!/^(tôi|chúng tôi|những|một hành trình|hãy)\b/i.test(work.headline.vi),
    `${work.id}: headline opens like a slogan — ${work.headline.vi}`)
  assert.ok(/^[A-ZÀ-Ỹ]/.test(work.headline.vi), `${work.id}: headline starts lower-case`)
}
// The samples the owner wrote are the contract: the two that name a work are
// in the file verbatim, so a later edit cannot quietly soften them.
const apex = content.works.find((w) => w.id === 'apex-chaos')
const math = content.works.find((w) => w.id === 'mathpath')
assert.equal(apex.headline.vi, 'Một ý tưởng đơn giản hình thành nên một trải nghiệm hoàn chỉnh và bùng nổ.')
assert.equal(math.headline.vi, 'Biến kiến thức thành trải nghiệm học tập mang tính trò chơi.')

console.log('HX9_CONTENT_ONE_VOICE_PASS')
