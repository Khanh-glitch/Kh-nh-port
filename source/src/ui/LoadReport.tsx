import { useCallback, useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import { formatLoadReport, type ResourceRow } from './loadReport'

/**
 * A load report the owner can read on his own machine and screenshot.
 *
 * `?loadreport=1` opens it at start; `Shift+L` opens and closes it at any time.
 * Everything in it is measured by the browser: connection estimate, the moment
 * each preparation phase finished, and every request it made with the bytes on
 * the wire next to the bytes after decompression. Nothing here estimates an ETA.
 *
 * It is loaded lazily: the panel, and the formatting module behind it, are only
 * fetched when someone asks for a report. The entry path pays nothing.
 */

const PHASE_POLL_MS = 400

function readGlobal<T>(name: string): T | undefined {
  return (window as unknown as Record<string, T | undefined>)[name]
}

function shipStages(): Record<string, number> | null {
  const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Buồng lái HX—9"]')
  const win = frame?.contentWindow as unknown as { __orbitaShipStages?: Record<string, number> } | null
  return win?.__orbitaShipStages ?? null
}

function gatherResources(): ResourceRow[] {
  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
  return entries.map((e) => ({
    name: e.name,
    transferSize: e.transferSize,
    decodedBodySize: e.decodedBodySize || (e as unknown as { encodedBodySize?: number }).encodedBodySize || 0,
    duration: e.duration,
  }))
}

export function LoadReport() {
  const [open, setOpen] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('loadreport') === '1')
  const [text, setText] = useState('Đang đo…')
  const [copied, setCopied] = useState(false)
  const phases = useMemo<Record<string, number | null>>(() => ({}), [])

  // Phase marks: taken from the store and from the globals the scene writes,
  // never from a timer. A phase that never happened stays `—`.
  useEffect(() => {
    const record = (name: string, value: number) => {
      if (typeof value === 'number' && Number.isFinite(value) && phases[name] === undefined) {
        phases[name] = value
      }
    }
    const now = () => performance.now()
    const off = useStore.subscribe((state) => {
      if (state.phase === 'playing') record('đảo chạy (playing)', now())
    })
    const timer = window.setInterval(() => {
      const paint = readGlobal<{ status?: string }>('__orbitaIslandFirstPaint')
      if (paint?.status === 'ready') record('đảo vẽ khung đầu', now())
      const gate = readGlobal<{ ready?: boolean; shipRendered?: boolean }>('__orbitaEntryGate')
      if (gate?.shipRendered) record('buồng lái vẽ khung đầu', now())
      if (gate?.ready) record('cổng vào báo sẵn sàng', now())
    }, PHASE_POLL_MS)
    return () => { off(); window.clearInterval(timer) }
  }, [phases])

  const measure = useCallback(() => {
    const nav = navigator as unknown as {
      connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean }
    }
    const stages = shipStages()
    const notes: Record<string, string | number | boolean | null> = {}
    for (const [key, value] of Object.entries(stages || {})) notes['ship.' + key] = Math.round(value)
    const paint = readGlobal<{ status?: string; goodFrames?: number }>('__orbitaIslandFirstPaint')
    const prep = readGlobal<{ mounted?: number; total?: number }>('__orbitaExhibitPrep')
    const sky = readGlobal<{ status?: string; done?: number; total?: number }>('__orbitaSkyBake')
    const shaders = readGlobal<{ status?: string; preparedObjects?: number; totalObjects?: number }>('__orbitaEntryShaders')
    if (paint?.status) notes['đảo.firstPaint'] = paint.status
    if (prep) notes['hạng mục đã dựng'] = `${prep.mounted ?? 0}/${prep.total ?? 0}`
    if (sky) notes['bầu trời'] = `${sky.status ?? '?'} ${sky.done ?? 0}/${sky.total ?? 0}`
    if (shaders) notes['shader'] = `${shaders.status ?? '?'} ${shaders.preparedObjects ?? 0}/${shaders.totalObjects ?? 0}`
    notes['nạp xong trang'] = document.readyState
    notes['giờ máy'] = new Date().toLocaleString('vi-VN')
    setText(formatLoadReport({
      at: performance.now(),
      userAgent: navigator.userAgent,
      connection: nav.connection ?? null,
      resources: gatherResources(),
      phases,
      notes,
    }))
  }, [phases])

  useEffect(() => { if (open) measure() }, [open, measure])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'KeyL' && event.shiftKey && !event.repeat) {
        event.preventDefault()
        setOpen((v) => !v)
      }
      if (event.code === 'Escape' && open) setOpen(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  if (!open) return null
  return (
    <div
      role="dialog"
      aria-label="Báo cáo tải của hòn đảo"
      style={{
        position: 'absolute', right: 16, bottom: 16, zIndex: 90,
        width: 'min(92vw, 560px)', maxHeight: '70vh', overflow: 'auto',
        padding: '14px 16px 16px', borderRadius: 14,
        border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(4,7,16,0.94)',
        color: 'rgba(255,255,255,0.92)', fontSize: 11.5, lineHeight: 1.5,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        boxShadow: '0 18px 60px rgba(0,0,0,0.6)',
      }}
    >
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginBottom: 8 }}>
        <button
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => {
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1600)
            }).catch(() => setCopied(false))
          }}
          style={{ ...BTN, padding: '6px 12px' }}
        >
          {copied ? 'ĐÃ CHÉP' : 'CHÉP'}
        </button>
        <button onClick={measure} style={{ ...BTN, padding: '6px 12px' }}>ĐO LẠI</button>
        <button onClick={() => setOpen(false)} style={{ ...BTN, padding: '6px 12px' }}>ĐÓNG</button>
      </div>
      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{text}</pre>
      <p style={{ margin: '10px 0 0', color: 'rgba(255,255,255,0.55)', fontFamily: 'inherit' }}>
        Mở bằng <b>Shift + L</b> (hoặc thêm <code>?loadreport=1</code> vào địa chỉ).
      </p>
    </div>
  )
}

const BTN: React.CSSProperties = {
  borderRadius: 999,
  border: '1px solid rgba(255,255,255,0.28)',
  background: 'rgba(255,255,255,0.08)',
  color: 'rgba(255,255,255,0.92)',
  padding: '6px 12px',
  fontSize: 11,
  letterSpacing: '0.12em',
  cursor: 'pointer',
}
