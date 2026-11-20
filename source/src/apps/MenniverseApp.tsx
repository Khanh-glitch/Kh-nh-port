import { useState, type CSSProperties } from 'react'
import { STUDIO, PANELS } from '../content'

/**
 * MENNIVERSE — bản chạy trên phone là chính HUD của hồ sơ HX—9: dữ liệu
 * đọc trực tiếp từ STUDIO + PANELS của source, không hardcode lại. Ba tab:
 * HỒ SƠ (định danh thật) · DỰ ÁN (index hồ sơ thật) · KÊNH (copy liên hệ thật).
 */
type Tab = 'about' | 'apps' | 'links'
const box: CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%', background: '#071022', color: '#dceaff', fontFamily: 'system-ui,sans-serif' }
const head: CSSProperties = { padding: '10px 14px 8px', background: 'linear-gradient(180deg,#0e1e3d,#071022)', borderBottom: '1px solid rgba(93,255,176,.3)' }
const tabBtn = (on: boolean): CSSProperties => ({ flex: 1, border: 0, borderRadius: 7, background: on ? '#5dffb0' : 'rgba(93,255,176,.12)', color: on ? '#04241a' : '#5dffb0', fontSize: 9.5, fontWeight: 900, padding: '6px 0', cursor: 'pointer', letterSpacing: 0.6 })

export function MenniverseApp() {
  const [tab, setTab] = useState<Tab>('about')
  const [copied, setCopied] = useState('')
  const copy = async (text: string, key: string) => {
    try { await navigator.clipboard.writeText(text) } catch { /* clipboard chưa cấp quyền */ }
    setCopied(key)
    window.setTimeout(() => setCopied(''), 1300)
  }
  const products = PANELS.products.items.filter((i) => i.name !== 'MENNIVERSE')
  const channels = PANELS.beacon.items

  return (
    <div style={box}>
      <div style={head}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span style={{ width: 7, height: 7, borderRadius: 99, background: '#5dffb0', boxShadow: '0 0 7px #5dffb0' }} />
          <div style={{ fontSize: 13, fontWeight: 900, color: '#d9ffe9', letterSpacing: 0.4 }}>MENNIVERSE</div>
          <span style={{ fontSize: 7, color: 'rgba(150,255,205,.5)', letterSpacing: 1 }}>HX—9 · TRỰC TIẾP</span>
        </div>
        <div style={{ fontSize: 7.5, color: 'rgba(190,215,255,.55)', marginTop: 2 }}>Hồ sơ 3D tương tác — dữ liệu sống từ source portfolio</div>
        <div style={{ display: 'flex', gap: 5, marginTop: 7 }}>
          <button style={tabBtn(tab === 'about')} onClick={() => setTab('about')}>HỒ SƠ</button>
          <button style={tabBtn(tab === 'apps')} onClick={() => setTab('apps')}>DỰ ÁN</button>
          <button style={tabBtn(tab === 'links')} onClick={() => setTab('links')}>KÊNH</button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 13px', scrollbarWidth: 'thin' }}>
        {tab === 'about' && (
          <>
            <div style={{ fontSize: 15.5, fontWeight: 900, lineHeight: 1.25 }}>{STUDIO.name}</div>
            <div style={{ fontSize: 10, color: '#38d9ff', fontWeight: 800, marginTop: 2 }}>{STUDIO.role}</div>
            <div style={{ borderTop: '1px solid rgba(93,255,176,.2)', margin: '9px 0', paddingTop: 9, fontSize: 9.5, lineHeight: 1.9, color: '#bcd2ea' }}>
              <div><span style={{ color: 'rgba(150,255,205,.6)' }}>NƠI Ở</span><br />{STUDIO.city}</div>
              <div style={{ marginTop: 6 }}><span style={{ color: 'rgba(150,255,205,.6)' }}>ĐIỆN THOẠI</span><br />{STUDIO.phone}</div>
              <div style={{ marginTop: 6 }}><span style={{ color: 'rgba(150,255,205,.6)' }}>EMAIL</span><br />{STUDIO.email}</div>
            </div>
            <button onClick={() => copy(`${STUDIO.name} · ${STUDIO.role} · ${STUDIO.phone} · ${STUDIO.email}`, 'card')} style={{ border: 0, borderRadius: 8, background: '#5dffb0', color: '#04241a', fontWeight: 900, width: '100%', padding: '8px', fontSize: 10.5, cursor: 'pointer' }}>{copied === 'card' ? 'ĐÃ COPY ✓' : 'COPY THẺ LIÊN HỆ'}</button>
          </>
        )}
        {tab === 'apps' && (
          <>
            <div style={{ fontSize: 8, letterSpacing: 1.2, color: 'rgba(150,255,205,.5)', fontWeight: 800, marginBottom: 5 }}>HỒ SƠ DỰ ÁN · {products.length} MỤC</div>
            {products.map((i) => (
              <button key={i.name} onClick={() => i.url && window.open(i.url, '_blank', 'noopener')} style={{ display: 'block', textAlign: 'left', width: '100%', background: 'rgba(255,255,255,.035)', border: '1px solid rgba(56,217,255,.18)', borderRadius: 8, padding: '6px 9px', marginBottom: 6, color: '#dceaff', cursor: i.url ? 'pointer' : 'default' }}>
                <div style={{ fontSize: 10.5, fontWeight: 800 }}>{i.name}</div>
                <div style={{ fontSize: 7.5, color: 'rgba(140,220,255,.6)', letterSpacing: 0.7, marginTop: 1 }}>{i.meta}{i.url ? ' ↗' : ''}</div>
              </button>
            ))}
            <div style={{ fontSize: 6.5, color: 'rgba(190,215,255,.35)', textAlign: 'center' }}>MENNIVERSE = chính trang portfolio này · dữ liệu lấy từ PANELS.products</div>
          </>
        )}
        {tab === 'links' && (
          <>
            <div style={{ fontSize: 8, letterSpacing: 1.2, color: 'rgba(150,255,205,.5)', fontWeight: 800, marginBottom: 5 }}>KÊNH LIÊN HỆ</div>
            {channels.map((i) => (
              <div key={i.name} style={{ border: '1px solid rgba(93,255,176,.18)', borderRadius: 8, padding: '7px 9px', marginBottom: 6, background: 'rgba(93,255,176,.03)' }}>
                <div style={{ fontSize: 9, fontWeight: 800, wordBreak: 'break-all' }}>{i.name}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 }}>
                  <span style={{ fontSize: 7, color: 'rgba(140,255,200,.55)', letterSpacing: 0.8 }}>{i.meta}</span>
                  <button onClick={() => copy(i.url ?? i.name, i.name)} style={{ background: 'rgba(93,255,176,.12)', border: '1px solid rgba(93,255,176,.4)', color: '#5dffb0', borderRadius: 6, fontSize: 8, padding: '2px 8px', cursor: 'pointer' }}>{copied === i.name ? 'ĐÃ COPY ✓' : 'COPY'}</button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
