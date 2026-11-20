import { useEffect, useMemo, useState, type CSSProperties } from 'react'

/**
 * EventFlow Pro — bản chạy thu nhỏ, dựng trực tiếp từ tài liệu spec gốc
 * (02_EVENTFLOW_PRO.md · Drive). Đây là công cụ thật: nhập brief → hạng mục
 * → tự tính BOQ → VAT → phí quản lý → đặt cọc → copy báo giá ra clipboard.
 * Trạng thái lưu trong localStorage của trình duyệt.
 */
interface Row { id: string; name: string; qty: number; price: number }
const seed: Row[] = [
  { id: 's1', name: 'Sân khấu + khung backdrop', qty: 1, price: 18_000_000 },
  { id: 's2', name: 'Âm thanh ánh sáng cơ bản', qty: 1, price: 12_000_000 },
  { id: 's3', name: 'Nhân sự vận hành (người/ngày)', qty: 2, price: 1_500_000 },
]
const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN') + '₫'
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : d } catch { return d } }

const box: CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%', background: '#160b14', color: '#f3d9e8', fontFamily: 'system-ui,sans-serif' }
const head: CSSProperties = { padding: '10px 14px 8px', background: 'linear-gradient(180deg,#2a1224,#160b14)', borderBottom: '1px solid rgba(255,79,216,.35)' }
const label: CSSProperties = { fontSize: 8.5, letterSpacing: 1, color: 'rgba(255,180,230,.55)', fontWeight: 800, marginBottom: 2 }
const input: CSSProperties = { width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,79,216,.28)', borderRadius: 6, color: '#ffe9f6', fontSize: 10.5, padding: '4px 6px', outline: 'none' }
const btn: CSSProperties = { border: 0, borderRadius: 6, background: '#ff4fd8', color: '#22081c', fontSize: 10, fontWeight: 800, padding: '5px 10px', cursor: 'pointer' }
const ghost: CSSProperties = { ...btn, background: 'rgba(255,79,216,.14)', color: '#ff9ae4', border: '1px solid rgba(255,79,216,.4)' }

export function EventFlowApp() {
  const [client, setClient] = useState(() => load('ef-client', 'Sen Việt Agency'))
  const [event, setEvent] = useState(() => load('ef-event', 'Ra mắt BST Thu 2026'))
  const [pax, setPax] = useState(() => load('ef-pax', 150))
  const [rows, setRows] = useState<Row[]>(() => load('ef-rows', seed))
  const [fee, setFee] = useState(() => load('ef-fee', 10))
  const [copied, setCopied] = useState(false)

  useEffect(() => { localStorage.setItem('ef-client', JSON.stringify(client)) }, [client])
  useEffect(() => { localStorage.setItem('ef-event', JSON.stringify(event)) }, [event])
  useEffect(() => { localStorage.setItem('ef-pax', JSON.stringify(pax)) }, [pax])
  useEffect(() => { localStorage.setItem('ef-rows', JSON.stringify(rows)) }, [rows])
  useEffect(() => { localStorage.setItem('ef-fee', JSON.stringify(fee)) }, [fee])

  const sub = rows.reduce((a, r) => a + r.qty * r.price, 0)
  const feeVal = sub * fee / 100
  const vat = (sub + feeVal) * 0.08
  const total = sub + feeVal + vat
  const deposit = total * 0.4
  const mu = pax > 0 ? total / pax : 0

  const proposal = useMemo(() => [
    `BÁO GIÁ — ${event || 'Sự kiện'}`,
    `Khách: ${client || '—'} · ${pax} khách`,
    '',
    ...rows.map((r, i) => `${i + 1}. ${r.name || 'Hạng mục'} — ${r.qty} × ${fmt(r.price)} = ${fmt(r.qty * r.price)}`),
    '',
    `Tạm tính: ${fmt(sub)}`,
    `Phí quản lý (${fee}%): ${fmt(feeVal)}`,
    `VAT (8%): ${fmt(vat)}`,
    `TỔNG: ${fmt(total)}  (${fmt(mu)}/khách)`,
    `Đặt cọc 40%: ${fmt(deposit)} · phần còn lại sau nghiệm thu.`,
  ].join('\n'), [client, event, pax, rows, sub, fee, feeVal, vat, total, mu, deposit])

  const copy = async () => {
    try { await navigator.clipboard.writeText(proposal) } catch { /* clipboard chưa cấp quyền */ }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }
  const setRow = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  return (
    <div style={box}>
      <div style={head}>
        <div style={{ fontSize: 13.5, fontWeight: 900, color: '#ffd7f1', letterSpacing: 0.2 }}>Event<span style={{ color: '#ff4fd8' }}>Flow</span> <span style={{ fontSize: 8, color: 'rgba(255,180,230,.5)' }}>PRO</span></div>
        <div style={{ fontSize: 8, color: 'rgba(255,200,235,.55)', marginTop: 1 }}>Brief → phạm vi → BOQ → báo giá</div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px 10px', scrollbarWidth: 'thin' }}>
        <div style={label}>KHÁCH / SỰ KIỆN / QUY MÔ</div>
        <input style={{ ...input, marginBottom: 5 }} value={client} onChange={(e) => setClient(e.target.value)} placeholder="Tên khách" />
        <input style={{ ...input, marginBottom: 5 }} value={event} onChange={(e) => setEvent(e.target.value)} placeholder="Tên chương trình" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 9 }}>
          <input style={{ ...input, width: 64 }} type="number" min={0} value={pax} onChange={(e) => setPax(Number(e.target.value) || 0)} />
          <span style={{ fontSize: 9.5, color: 'rgba(255,200,235,.6)' }}>khách · chi phí/khách tự tính</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
          <div style={label}>BẢNG DỰ TOÁN (BOQ)</div>
          <button style={ghost} onClick={() => setRows((rs) => [...rs, { id: String(Date.now()), name: '', qty: 1, price: 0 }])}>+ HẠNG MỤC</button>
        </div>
        {rows.map((r) => (
          <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '1fr 34px 66px 16px', gap: 4, marginBottom: 4, alignItems: 'center' }}>
            <input style={input} value={r.name} placeholder="Hạng mục" onChange={(e) => setRow(r.id, { name: e.target.value })} />
            <input style={input} type="number" min={0} value={r.qty} onChange={(e) => setRow(r.id, { qty: Number(e.target.value) || 0 })} />
            <input style={input} type="number" min={0} step={100000} value={r.price} onChange={(e) => setRow(r.id, { price: Number(e.target.value) || 0 })} />
            <button aria-label="Xóa" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} style={{ background: 'none', border: 0, color: '#ff7ad9', fontSize: 13, cursor: 'pointer', padding: 0 }}>×</button>
          </div>
        ))}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0 4px' }}>
          <div style={label}>PHÍ QUẢN LÝ</div>
          <div style={{ display: 'flex', gap: 4 }}>
            {[5, 10, 15].map((f) => (
              <button key={f} onClick={() => setFee(f)} style={{ ...ghost, padding: '3px 7px', fontSize: 9, ...(fee === f ? { background: '#ff4fd8', color: '#22081c' } : {}) }}>{f}%</button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: '1px solid rgba(255,79,216,.3)', paddingTop: 7, fontSize: 9.5, color: '#f8cdea' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tạm tính</span><span>{fmt(sub)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Phí quản lý ({fee}%)</span><span>{fmt(feeVal)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>VAT 8%</span><span>{fmt(vat)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, color: '#fff', fontSize: 11.5, borderTop: '1px dashed rgba(255,79,216,.4)', marginTop: 4, paddingTop: 4 }}><span>TỔNG</span><span>{fmt(total)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'rgba(255,200,235,.75)', marginTop: 2 }}><span>Đặt cọc 40%</span><span>{fmt(deposit)}</span></div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <button style={{ ...btn, flex: 1 }} onClick={copy}>{copied ? 'ĐÃ COPY ✓' : 'COPY BÁO GIÁ'}</button>
          <button style={ghost} onClick={() => { setRows(seed); }}>RESET</button>
        </div>
        <div style={{ fontSize: 7, color: 'rgba(255,200,235,.35)', marginTop: 7, textAlign: 'center' }}>Bản thu nhỏ chạy thật · dựng từ spec EventFlow Pro · dữ liệu lưu trên máy bạn</div>
      </div>
    </div>
  )
}
