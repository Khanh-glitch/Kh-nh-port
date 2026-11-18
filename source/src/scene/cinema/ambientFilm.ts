import { FONT, roundRect } from '../../gfx'

/** The ambient reel the cinema screen loops while nobody has chosen a film. */
export const AMBIENT_TITLES = ['ÁNH SÁNG', 'CHUYỂN ĐỘNG', 'HẠT & NHỊP', 'KHÔNG GIAN']
export const AMBIENT_SUBS = ['Đồ họa không gian', 'Chuyển động trừu tượng', 'Hiệu ứng thị giác', 'Nghiên cứu ánh sáng']

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

export function film(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, reel: number, rt: number) {
  ctx.globalCompositeOperation = 'source-over'
  ctx.shadowBlur = 0
  if (reel === 0) {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#06000f')
    g.addColorStop(1, '#240838')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 16; i++) {
      const x0 = W * (0.05 + (i / 15) * 0.9)
      const ang = -Math.PI / 2 + Math.sin(t * 0.8 + i * 0.7) * 0.85 + (i - 7.5) * 0.06
      const hue = (i * 24 + t * 45) % 360
      ctx.strokeStyle = `hsla(${hue},100%,62%,0.6)`
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x0, H * 0.96)
      ctx.lineTo(x0 + Math.cos(ang) * W * 1.1, H * 0.96 + Math.sin(ang) * W * 1.1)
      ctx.stroke()
      ctx.strokeStyle = `hsla(${hue},100%,70%,0.12)`
      ctx.lineWidth = 16
      ctx.stroke()
    }
    const rg = ctx.createRadialGradient(W / 2, H * 0.1, 0, W / 2, H * 0.1, W * 0.6)
    rg.addColorStop(0, `hsla(${(t * 30) % 360},100%,60%,0.35)`)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#05010b'
    for (let i = 0; i < 52; i++) {
      const x = (i / 51) * W
      const y = H * 0.9 - 12 * Math.abs(Math.sin(i * 1.7)) + Math.sin(t * 3.2 + i) * 7
      ctx.beginPath()
      ctx.arc(x, y, 17, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(x - 22, y, 44, H)
      if (i % 3 === 0) {
        ctx.strokeStyle = '#05010b'
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.moveTo(x, y + 10)
        ctx.lineTo(x + Math.sin(t * 4 + i) * 12, y - 38 - Math.abs(Math.sin(t * 3 + i)) * 20)
        ctx.stroke()
      }
    }
  } else if (reel === 1) {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, '#071022')
    g.addColorStop(1, '#10052a')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.lineWidth = 1
    for (let x = -((t * 40) % 60); x < W; x += 60) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, H)
      ctx.stroke()
    }
    const cues = ['LX 014', 'VID 007', 'SFX 021', 'PYRO 003', 'LASER 09', 'AUDIO 12', 'FOLLOW 02', 'HAZE 05']
    const cols = ['#ff4fd8', '#38d9ff', '#ffd400', '#ff7a1f', '#7aff8a', '#9a6bff', '#ff3b3b', '#bfe6ff']
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 9; i++) {
        const x = ((i * 190 - t * (60 + r * 22)) % (W + 380)) - 190 + (r % 2) * 40
        const w = 150 + hash(i * 3 + r) * 60
        const c = cols[(i + r * 3) % 8]
        ctx.fillStyle = c + '33'
        roundRect(ctx, x, 150 + r * 54, w, 40, 8)
        ctx.fill()
        ctx.strokeStyle = c
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.fillStyle = '#fff'
        ctx.font = `600 18px ${FONT}`
        ctx.textAlign = 'left'
        ctx.fillText(cues[(i + r * 2) % 8], x + 12, 176 + r * 54)
      }
    ctx.fillStyle = '#ff3b3b'
    ctx.fillRect(W * 0.3, 120, 3, 300)
    const words = ['HOUSE LIGHTS', 'INTRO VIDEO', 'ARTIST ENTRANCE', 'DROP', 'PYRO · 3…2…1', 'FINALE']
    const wi = Math.floor(t / 1.6) % words.length
    const ph = (t / 1.6) % 1
    ctx.textAlign = 'left'
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, ph * 6) * (1 - Math.max(0, ph - 0.8) * 5)})`
    ctx.font = `700 64px ${FONT}`
    ctx.fillText(words[wi], 60 + (1 - Math.min(1, ph * 5)) * 60, 100)
    ctx.fillStyle = '#7fe9ff'
    ctx.font = `600 22px ${FONT}`
    ctx.fillText(`CUE ${String(wi * 14 + 1).padStart(3, '0')} · GO`, 62, 130)
  } else if (reel === 2) {
    ctx.fillStyle = rt < 0.05 ? '#000' : 'rgba(2,3,12,0.14)'
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 160; i++) {
      const a = hash(i) * 6.283
      const r0 = 40 + hash(i + 50) * 260
      const sp = 0.25 + hash(i + 99) * 0.6
      const ang = a + t * sp
      const x = W / 2 + Math.cos(ang) * r0 * 1.7 + Math.sin(t * 0.9 + i) * 30
      const y = H / 2 + Math.sin(ang * 1.3) * r0 * 0.7 + Math.cos(t * 0.7 + i * 2) * 20
      ctx.fillStyle = `hsla(${(i * 7 + t * 40) % 360},100%,62%,0.9)`
      ctx.beginPath()
      ctx.arc(x, y, 1.5 + hash(i + 7) * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  } else {
    ctx.fillStyle = '#02030a'
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'lighter'
    ctx.translate(W / 2, H / 2)
    for (let i = 0; i < 26; i++) {
      const z = ((i / 26 + t * 0.12) % 1)
      const s = Math.pow(z, 2.6) * 1.6 + 0.02
      ctx.save()
      ctx.rotate(t * 0.3 + i * 0.12)
      ctx.strokeStyle = `hsla(${(i * 14 + t * 50) % 360},100%,60%,${Math.min(1, z * 2) * (1 - z * 0.4)})`
      ctx.lineWidth = 2 + z * 8
      ctx.beginPath()
      const n = 6
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2
        const px = Math.cos(a) * W * 0.5 * s
        const py = Math.sin(a) * W * 0.5 * s
        if (k === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.setTransform(1, 0, 0, 1, 0, 0)
  }
  ctx.globalCompositeOperation = 'source-over'
  // letterbox + chú thích
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, 34)
  ctx.fillRect(0, H - 34, W, 34)
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.font = `500 15px ${FONT}`
  ctx.fillText(`REEL 0${reel + 1}/04 · ${AMBIENT_TITLES[reel]}`, 24, H - 12)
  const f = Math.floor((rt * 24) % 24)
  const s = Math.floor(rt) % 60
  ctx.textAlign = 'right'
  ctx.fillText(`00:00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`, W - 24, H - 12)
  if (rt < 3.2) {
    const a = Math.min(1, rt * 2) * (1 - Math.max(0, rt - 2.4) / 0.8)
    ctx.globalAlpha = Math.max(0, a)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff'
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 24
    ctx.font = `700 76px ${FONT}`
    ctx.fillText(AMBIENT_TITLES[reel], W / 2, H / 2 + 20)
    ctx.shadowBlur = 0
    ctx.font = `500 22px ${FONT}`
    ctx.fillText(AMBIENT_SUBS[reel].toUpperCase(), W / 2, H / 2 + 62)
    ctx.globalAlpha = 1
  }
}
