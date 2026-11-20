import { useEffect, useState, type CSSProperties } from 'react'

/**
 * MathPath — bản chạy thu nhỏ, dựng từ spec gốc (06_MATHPATH.md ·
 * "Living Board", 7 chặng · K51). Đây là drill thật: sinh đề ngẫu nhiên,
 * chấm đáp án, tim 3 lượt, XP theo chặng, tiến độ lưu localStorage.
 */
const gcd = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t } return a || 1 }
const normFrac = (n: number, d: number) => { if (d < 0) { n = -n; d = -d } const g = gcd(n, d); return `${n / g}/${d / g}` }
const parseAnswer = (s: string): { n: number; d: number } | null => {
  const t = s.trim().replace(/\s+/g, '')
  if (!t) return null
  const m = /^(-?\d+)\/(\d+)$/.exec(t)
  if (m) return { n: Number(m[1]), d: Number(m[2]) }
  if (/^-?\d+$/.test(t)) return { n: Number(t), d: 1 }
  return null
}
const fracEq = (ans: string, n: number, d: number) => { const p = parseAnswer(ans); return !!p && normFrac(p.n, p.d) === normFrac(n, d) }

interface Problem { prompt: string; isFraction: boolean; n?: number; d?: number; integer?: number; choices?: string[]; truth?: string }
interface Stage { id: number; name: string; desc: string; gen: () => Problem }
const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))
const STAGES: Stage[] = [
  { id: 1, name: 'Chặng 1 · Phân số', desc: 'Cộng, trừ phân số tối giản', gen: () => {
    const b = rnd(2, 9), d = rnd(2, 9), a = rnd(1, b - 1), c = rnd(1, d - 1)
    return { prompt: `Tính tối giản: ${a}/${b} + ${c}/${d} = ?/?`, isFraction: true, n: a * d + c * b, d: b * d } } },
  { id: 2, name: 'Chặng 2 · Đa thức', desc: 'Giá trị biểu thức bậc hai', gen: () => {
    const p = rnd(-6, 4), q = rnd(-5, 6), x = rnd(2, 4)
    return { prompt: `f(x) = x² ${p >= 0 ? '+' : ''}${p}x ${q >= 0 ? '+' : ''}${q}.  f(${x}) = ?`, isFraction: false, integer: x * x + p * x + q } } },
  { id: 3, name: 'Chặng 3 · Phân thức', desc: 'Rút gọn phân thức đại số', gen: () => {
    const a = rnd(2, 8), b = rnd(2, 8), k = rnd(2, 6)
    return { prompt: `Rút gọn: (${a * k}x) / (${b * k}x) = ?/?  (x ≠ 0)`, isFraction: true, n: a, d: b } } },
  { id: 4, name: 'Chặng 4 · Hệ phương trình', desc: 'Nghiệm nguyên của hệ 2 ẩn', gen: () => {
    const x0 = rnd(-4, 5), y0 = rnd(-4, 5), a1 = rnd(1, 4), b1 = rnd(1, 4), a2 = rnd(1, 4), b2 = rnd(1, 4), det = a1 * b2 - a2 * b1
    if (!det) return STAGES[3].gen()
    const c1 = a1 * x0 + b1 * y0, c2 = a2 * x0 + b2 * y0
    return { prompt: `Giải: ${a1}x + ${b1}y = ${c1} ;  ${a2}x + ${b2}y = ${c2}.  x = ?`, isFraction: false, integer: x0 } } },
  { id: 5, name: 'Chặng 5 · Hàm số bậc nhất', desc: 'Hệ số góc qua 2 điểm', gen: () => {
    const x1 = rnd(-6, 6), dx = rnd(1, 4), m = rnd(-5, 5), b0 = rnd(-8, 8)
    const y1 = m * x1 + b0, y2 = m * (x1 + dx) + b0
    return { prompt: `Đường thẳng qua (${x1}, ${y1}) và (${x1 + dx}, ${y2}) có hệ số góc m = ?`, isFraction: false, integer: m } } },
  { id: 6, name: 'Chặng 6 · Đường tròn', desc: 'Vị trí điểm với đường tròn', gen: () => {
    const R = rnd(3, 9), d = [R - rnd(1, 2), R, R + rnd(1, 3)][rnd(0, 2)]
    const truth = d < R ? 'trong đường tròn' : d === R ? 'trên đường tròn' : 'ngoài đường tròn'
    return { prompt: `(O) bán kính ${R}. M cách O một khoảng ${d} → M ở đâu?`, isFraction: false, choices: ['trong đường tròn', 'trên đường tròn', 'ngoài đường tròn'], truth } } },
  { id: 7, name: 'Chặng 7 · Xác suất', desc: 'Tổng hai xúc xắc', gen: () => {
    const k = rnd(2, 12)
    const ways = [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [3, 2], [4, 2], [5, 2], [6, 2], [3, 3], [3, 4], [3, 5], [3, 6], [4, 3], [5, 3], [6, 3], [4, 4], [4, 5], [4, 6], [5, 4], [6, 4], [5, 5], [5, 6], [6, 5], [6, 6]].filter(([a, b]) => a + b === k).length
    return { prompt: `Tung 2 xúc xắc. P(tổng = ${k}) = ?/36`, isFraction: true, n: ways, d: 36 } } },
]

const box: CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%', background: '#0b1410', color: '#d8ffe9', fontFamily: 'system-ui,sans-serif' }
const head: CSSProperties = { padding: '10px 14px 8px', background: 'linear-gradient(180deg,#123324,#0b1410)', borderBottom: '1px solid rgba(56,217,255,.35)' }
const chip = (on: boolean): CSSProperties => ({ textAlign: 'left', border: '1px solid rgba(93,255,176,.35)', borderRadius: 8, background: on ? 'rgba(93,255,176,.18)' : 'rgba(255,255,255,.03)', color: '#d8ffe9', padding: '6px 8px', cursor: 'pointer', fontSize: 10 })

export function MathPathApp() {
  const [stageId, setStageId] = useState<number | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [input, setInput] = useState('')
  const [hearts, setHearts] = useState(3)
  const [xp, setXp] = useState(() => Number(localStorage.getItem('mp-xp') ?? 0))
  const [streak, setStreak] = useState(0)
  const [qNum, setQNum] = useState(1)
  const [score, setScore] = useState(0)
  const [feedback, setFeedback] = useState<'ok' | 'no' | null>(null)
  const [done, setDone] = useState(false)
  const [progress, setProgress] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem('mp-progress') ?? '{}') } catch { return {} } })
  useEffect(() => { localStorage.setItem('mp-xp', String(xp)) }, [xp])
  useEffect(() => { localStorage.setItem('mp-progress', JSON.stringify(progress)) }, [progress])

  const stage = STAGES.find((s) => s.id === stageId) ?? null
  const truth = problem?.truth
  const start = (id: number) => { setStageId(id); setHearts(3); setQNum(1); setScore(0); setStreak(0); setDone(false); setFeedback(null); setInput(''); setProblem(STAGES[id - 1].gen()) }
  const next = () => { if (qNum >= 8 || hearts <= 0) { setDone(true); return } setQNum((q) => q + 1); setInput(''); setFeedback(null); setProblem(stage!.gen()) }
  const check = () => {
    if (!problem) return
    let ok = false
    if (problem.choices && truth) ok = input === truth
    else if (problem.isFraction) ok = fracEq(input, problem.n!, problem.d!)
    else ok = Number(input) === problem.integer
    if (ok) { setFeedback('ok'); setXp((v) => v + 10 + streak * 2); setStreak((s) => s + 1); setScore((s) => s + 1) }
    else { setFeedback('no'); setHearts((h) => h - 1); setStreak(0) }
    window.setTimeout(next, ok ? 650 : 1400)
  }
  const finish = () => { if (stage) setProgress((p) => ({ ...p, [stage.id]: Math.max(p[stage.id] ?? 0, score) })); setStageId(null) }

  if (!stage) {
    return (
      <div style={box}>
        <div style={head}>
          <div style={{ fontSize: 13.5, fontWeight: 900, color: '#baffdd' }}>Math<span style={{ color: '#38d9ff' }}>Path</span></div>
          <div style={{ fontSize: 8, color: 'rgba(190,255,222,.55)' }}>Living Board · 7 chặng · K51 — chọn chặng</div>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {STAGES.map((s) => {
            const best = progress[String(s.id)]
            return (
              <button key={s.id} style={chip(false)} onClick={() => start(s.id)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}><span>{s.name}</span><span style={{ color: '#38d9ff' }}>{best != null ? `${best}/8 ✓` : ''}</span></div>
                <div style={{ fontSize: 8.5, opacity: 0.6, marginTop: 1 }}>{s.desc}</div>
              </button>
            )
          })}
          <div style={{ fontSize: 8, color: 'rgba(190,255,222,.4)', textAlign: 'center', marginTop: 2 }}>XP tích lũy: <b style={{ color: '#ffd23d' }}>{xp}</b> · tim ×3 mỗi lượt · tiến độ lưu trên máy bạn</div>
          <div style={{ fontSize: 6.5, color: 'rgba(190,255,222,.3)', textAlign: 'center' }}>Bản thu nhỏ chạy thật · dựng từ spec MathPath (Living Board, K51)</div>
        </div>
      </div>
    )
  }

  return (
    <div style={box}>
      <div style={head}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 900, color: '#baffdd' }}>{stage.name}</div>
          <button onClick={finish} style={{ background: 'none', border: 0, color: 'rgba(190,255,222,.55)', fontSize: 9, cursor: 'pointer' }}>← CHẶNG</button>
        </div>
        <div style={{ display: 'flex', gap: 10, fontSize: 9, marginTop: 3, color: '#ffd23d' }}>
          <span>{'♥'.repeat(hearts)}{'♡'.repeat(3 - hearts)}</span>
          <span>Câu {qNum}/8</span>
          <span style={{ color: '#38d9ff' }}>{score} đúng</span>
        </div>
      </div>
      {done ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20, textAlign: 'center' }}>
          <div style={{ fontSize: 30 }}>{score >= 6 ? '🏆' : score >= 4 ? '📘' : '🔁'}</div>
          <div style={{ fontSize: 14, fontWeight: 900 }}>Kết quả: {score}/8</div>
          <div style={{ fontSize: 9.5, color: 'rgba(190,255,222,.65)' }}>+{score * 10 + Math.max(0, streak) * 0} XP lượt này · tổng {xp} XP</div>
          <button onClick={() => start(stage.id)} style={{ border: 0, borderRadius: 8, background: '#38d9ff', color: '#04222e', fontWeight: 900, padding: '8px 16px', cursor: 'pointer' }}>LÀM LẠI CHẶNG NÀY</button>
          <button onClick={finish} style={{ background: 'none', border: '1px solid rgba(93,255,176,.4)', color: '#5dffb0', borderRadius: 8, padding: '7px 14px', fontSize: 10, cursor: 'pointer' }}>VỀ BẢNG CHẶNG</button>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '14px 14px' }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.45, minHeight: 56 }}>{problem?.prompt}</div>
          {problem?.choices
            ? problem.choices.map((c) => (
                <button key={c} onClick={() => setInput(c)} style={{ ...chip(input === c), marginTop: 6 }}>{c}</button>
              ))
            : <input autoFocus value={input} inputMode="text" placeholder={problem?.isFraction ? 'vd: 13/36 hoặc 3/4' : 'Đáp án (số nguyên)'} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && check()} style={{ marginTop: 10, background: 'rgba(255,255,255,.05)', border: `1.5px solid ${feedback === 'ok' ? '#5dffb0' : feedback === 'no' ? '#ff6b6b' : 'rgba(56,217,255,.4)'}`, borderRadius: 8, color: '#eafff3', fontSize: 15, padding: '9px 10px', outline: 'none' }} />}
          {feedback === 'ok' && <div style={{ color: '#5dffb0', fontSize: 11, marginTop: 8, fontWeight: 800 }}>Chính xác — +{10 + streak * 2} XP</div>}
          {feedback === 'no' && <div style={{ color: '#ff8f8f', fontSize: 10, marginTop: 8 }}>Chưa đúng. Đáp án: <b>{problem?.isFraction ? normFrac(problem.n!, problem.d!) : truth ?? problem?.integer}</b></div>}
          <button onClick={check} disabled={!input || feedback !== null} style={{ marginTop: 'auto', border: 0, borderRadius: 8, background: '#38d9ff', color: '#04222e', fontWeight: 900, padding: '10px', fontSize: 11.5, cursor: 'pointer', opacity: !input || feedback !== null ? 0.45 : 1 }}>KIỂM TRA (Enter)</button>
        </div>
      )}
    </div>
  )
}
