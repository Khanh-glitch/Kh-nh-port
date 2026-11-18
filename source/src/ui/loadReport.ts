/**
 * What actually took the time on this machine.
 *
 * Every claim about speed in this project so far has come from a table this
 * repository builds by weighing files. That table says the island should be
 * usable in 10 seconds at 10 Mbps, and the owner's machine says a minute — so
 * the table is answering the wrong question. This module turns the browser's
 * own numbers into one short text: what arrived, how long each phase took, and
 * what the connection was. It is print-only and pure, so the formatting can be
 * walked in a test and the panel that shows it can stay dumb.
 */

export type ResourceRow = {
  name: string
  /** Bytes actually on the wire (0 when served from cache). */
  transferSize: number
  /** Decoded bytes, i.e. what the parser and the GPU had to chew through. */
  decodedBodySize: number
  /** Milliseconds, request start to response end. */
  duration: number
}

export type ResourceKind = 'model' | 'film' | 'module' | 'image' | 'document' | 'other'

const KiB = 1024

/** Classify by URL. No guessing from size: a 9 MB mp4 and a 9 MB glb cost very
 *  different things, and the report has to say which is which. */
export function kindOf(name: string): ResourceKind {
  const path = String(name || '').split('?')[0].toLowerCase()
  if (path.endsWith('.glb') || path.endsWith('.glb.gz')) return 'model'
  if (/\.(mp4|webm|m4v|mov)$/.test(path)) return 'film'
  if (/\.(m?js|mjs|ts)$/.test(path) || path.includes('esm.sh') || path.includes('data:')) return 'module'
  if (/\.(png|jpe?g|webp|avif|ktx2|svg)$/.test(path)) return 'image'
  if (/\.(html|htm)$/.test(path)) return 'document'
  return 'other'
}

const finite = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0)

/** Sort by wire cost, keep the expensive tail, and total it by kind. */
export function summariseResources(entries: readonly ResourceRow[], limit = 12) {
  const rows = (entries || [])
    .map((e) => ({
      name: String(e?.name ?? ''),
      transferSize: finite(e?.transferSize),
      decodedBodySize: finite(e?.decodedBodySize),
      duration: finite(e?.duration),
      kind: kindOf(String(e?.name ?? '')),
    }))
    .filter((r) => r.name.length > 0)
    .sort((a, b) => b.transferSize - a.transferSize)
  const byKind: Record<string, number> = {}
  let totalTransfer = 0
  let totalDecoded = 0
  for (const row of rows) {
    byKind[row.kind] = (byKind[row.kind] || 0) + row.transferSize
    totalTransfer += row.transferSize
    totalDecoded += row.decodedBodySize
  }
  return {
    rows: rows.slice(0, Math.max(1, Math.min(64, Number.isFinite(limit) ? Math.floor(limit) : 12))),
    totalTransfer,
    totalDecoded,
    byKind,
    /** Requests the browser answered from cache: 0 bytes on the wire. */
    cached: (entries || []).filter((e) => Number(e?.transferSize) === 0).length,
  }
}

export type LoadReportInput = {
  at: number
  userAgent: string
  connection: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } | null
  resources: readonly ResourceRow[]
  /** Milliseconds since navigation start, one entry per phase that happened. */
  phases: Record<string, number | null | undefined>
  /** Free-form notes from the running app (`__orbitaEntryGate` etc.). */
  notes?: Record<string, string | number | boolean | null | undefined>
}

const mb = (bytes: number) => (finite(bytes) / (KiB * KiB)).toFixed(2)
const secs = (ms: number) => (finite(ms) / 1000).toFixed(1)

/** One short text, in the order a person reads it: connection, phases, bytes. */
export function formatLoadReport(input: LoadReportInput): string {
  const out: string[] = []
  out.push('ĐẢO ORBITA · BÁO CÁO TẢI')
  const c = input.connection
  out.push('mạng: ' + (c
    ? [c.effectiveType, finite(c.downlink) ? finite(c.downlink) + ' Mb/s' : '', finite(c.rtt) ? finite(c.rtt) + ' ms' : '', c.saveData ? 'tiết kiệm dữ liệu' : '']
      .filter(Boolean).join(' · ') || 'không rõ'
    : 'trình duyệt không cho biết'))
  out.push('')
  out.push('GIAI ĐOẠN (giây, tính từ lúc mở trang)')
  const names = Object.keys(input.phases || {})
  if (!names.length) out.push('  chưa ghi được mốc nào')
  for (const name of names) {
    const value = input.phases[name]
    out.push('  ' + name.padEnd(26) + (typeof value === 'number' && Number.isFinite(value) ? secs(value) : '—'))
  }
  const s = summariseResources(input.resources)
  out.push('')
  out.push('TẢI (MiB trên dây / MiB sau giải nén / giây)')
  out.push('  tổng: ' + mb(s.totalTransfer) + ' / ' + mb(s.totalDecoded))
  for (const kind of ['document', 'module', 'model', 'film', 'image', 'other']) {
    if (!s.byKind[kind]) continue
    out.push('  ' + kind.padEnd(9) + mb(s.byKind[kind]))
  }
  if (s.cached) out.push('  lấy từ bộ nhớ đệm: ' + s.cached + ' yêu cầu')
  out.push('')
  out.push('NẶNG NHẤT')
  for (const row of s.rows) {
    const short = row.name.length > 46 ? '…' + row.name.slice(-45) : row.name
    out.push('  ' + mb(row.transferSize).padStart(7) + '  ' + row.kind.padEnd(8) + ' ' + secs(row.duration).padStart(5) + 's  ' + short)
  }
  const notes = input.notes || {}
  const keys = Object.keys(notes).filter((k) => notes[k] !== undefined && notes[k] !== null)
  if (keys.length) {
    out.push('')
    out.push('TRẠNG THÁI')
    for (const key of keys) out.push('  ' + key.padEnd(26) + String(notes[key]))
  }
  return out.join('\n')
}
