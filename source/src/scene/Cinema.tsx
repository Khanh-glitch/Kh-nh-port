import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Text } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EXHIBITS, openExternal } from '../layout'
import { audio, type Bus } from '../audio'
import { toast, useStore } from '../store'
import { beamGeometry, beamMaterial, canvasTex } from '../gfx'
import { useReality } from '../reality/state'
import { Hit } from './Hit'
import { DomOcclusion } from './domOcclusion'
import { Label, SPATIAL_FONT } from './Label'
import { PadRing, isFacing, useWorldColliders, worldPos } from './common'
import { canvasRef, player } from '../world'
import { CinemaArchitecture } from './cinema/Architecture'
import { SEATS, DEFAULT_SEAT, SCREEN_LOCAL, SCREEN_HALF_W, SCREEN_HALF_H } from './cinema/seats'
import { film } from './cinema/ambientFilm'
import { aimOnPicture, tileRect, PICK_W, PICK_H } from './cinema/pickList'
import { screenPlan } from './cinema/screenPlan'
import { EDITING_TRAILERS, driveFilmUrl, nativeEditingFilm } from './cinema/editing-program'
import { create } from 'zustand'

const ex = EXHIBITS.cinema

// Segments are byte ranges of one fragmented MP4 (video/audio copied losslessly).
// Keeping each below the Pages limit avoids degrading the source web quality.
const socialParts = (name: string) => [0, 1, 2].map(i => `./portfolio/films/${name}/part-0${i}`)
const cinemaLang = (vi: string, en: string) => {
  try { return (new URLSearchParams(location.search).get('lang') || localStorage.getItem('menniverse.cockpit.locale')) === 'en' ? en : vi }
  catch { return vi }
}
const PROJECT_FILMS: { id: string; label: string; src?: string; parts?: string[]; projectRole?: string; featured?: boolean }[] = [
  ...EDITING_TRAILERS.map(f => ({ id: f.driveId, label: f.screenTitle, src: nativeEditingFilm(f.driveId), featured: true })),

  { id: '1fkUo-py1nE_pqeGVYvpnJCJCs1IlWAKe', label: 'THE FOOT BETRAYS YOU', src: './portfolio/films/the-foot-betrays-you.mp4' },
  { id: '1RfgyAe0LeKlENlNUTLRYanoFpslrKDz3', label: 'UNHEARD · MUSIC DISCOVERY', src: './portfolio/films/unheard-music-discovery.mp4' },
  { id: '13TybcMrggmZG2K5MpHREdY54WGSyWRh3', label: 'CORAVAMARIS · PROJECT FILM', src: './portfolio/films/coravamaris.mp4', projectRole: 'Dự án: Audio · Pitch · Level Design' },
  { id: '1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h', label: 'CHINA TOWN · TRAVEL FILM', src: './portfolio/films/social-2.mp4', parts: socialParts('social-2'), projectRole: 'Trưởng nhóm · Voice-over · Lên hình' },
  { id: '1sR4CaGBWVUNnmaIQK-gWbmYP_0W4KDko', label: 'THANH ÂM CỦA HÒA BÌNH', src: './portfolio/films/social-1.mp4', parts: socialParts('social-1'), projectRole: 'Trưởng nhóm · Biên tập video' },
  { id: '1O5hcaN86PB4KGd9Sb476Mdahqgv6W-bY', label: 'CROWD EFFECT EXPERIMENT', src: './portfolio/films/social-3.mp4', parts: socialParts('social-3'), projectRole: 'Ý tưởng · Kịch bản · Thiết kế thử nghiệm · Voice-over · Lên hình' },
]

function cinemaHomography(src: number[][], dst: number[][]): number[] | null {
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i]
    const [x, y] = dst[i]
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x])
    b.push(x)
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y])
    b.push(y)
  }
  // Gaussian elimination with partial pivoting.
  const n = 8
  for (let col = 0; col < n; col++) {
    let piv = col
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r
    if (Math.abs(A[piv][col]) < 1e-9) return null
    ;[A[col], A[piv]] = [A[piv], A[col]]
    ;[b[col], b[piv]] = [b[piv], b[col]]
    const d = A[col][col]
    for (let c = col; c < n; c++) A[col][c] /= d
    b[col] /= d
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = A[r][col]
      if (!f) continue
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c]
      b[r] -= f * b[col]
    }
  }
  const h = b
  // CSS matrix3d is column-major: columns (h11 h21 h31 h41) ...
  return [h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1]
}

// Stream the original-quality fMP4 through MediaSource without concatenating
// the full film in memory. Browsers without MSE get a complete Blob fallback.
// Each fetch is same-origin; cleanup aborts pending work and revokes its URL.
export function attachSplitFilm(video: HTMLVideoElement, parts: string[], start: () => void) {
  const controller = new AbortController()
  let url: string | null = null
  let closed = false
  const mime = 'video/mp4; codecs="avc1.64001f, mp4a.40.2"'
  const fetchPart = async (path: string) => {
    const response = await fetch(path, { signal: controller.signal })
    if (!response.ok) throw new Error(`Cinema media ${response.status}: ${path}`)
    return response.arrayBuffer()
  }
  async function* streamPart(path: string): AsyncGenerator<ArrayBuffer> {
    const response = await fetch(path, { signal: controller.signal })
    if (!response.ok) throw new Error(`Cinema media ${response.status}: ${path}`)
    if (!response.body) { yield await response.arrayBuffer(); return }
    const reader = response.body.getReader()
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        for (let offset = 0; offset < value.byteLength; offset += 256 * 1024)
          yield value.slice(offset, Math.min(offset + 256 * 1024, value.byteLength)).buffer as ArrayBuffer
      }
    } finally { reader.releaseLock() }
  }
  const run = async () => {
    if (typeof MediaSource === 'undefined' || !MediaSource.isTypeSupported(mime)) {
      const buffers: ArrayBuffer[] = []
      for (const part of parts) buffers.push(await fetchPart(part))
      if (closed) return
      url = URL.createObjectURL(new Blob(buffers, { type: 'video/mp4' }))
      video.src = url
      start()
      return
    }
    const mediaSource = new MediaSource()
    url = URL.createObjectURL(mediaSource)
    video.src = url
    await new Promise<void>((resolve, reject) => {
      mediaSource.addEventListener('sourceopen', () => resolve(), { once: true })
      controller.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
    })
    if (closed) return
    const buffer = mediaSource.addSourceBuffer(mime)
    let started = false
    for (const part of parts) {
      // Append arriving bytes as they stream, rather than waiting to download
      // a complete 16 MiB part before showing the first frame.
      for await (const slice of streamPart(part)) {
        if (closed) return
        await new Promise<void>((resolve, reject) => {
          const cleanup = () => { buffer.removeEventListener('updateend', done); buffer.removeEventListener('error', fail); controller.signal.removeEventListener('abort', cancel) }
          const done = () => { cleanup(); resolve() }
          const fail = () => { cleanup(); reject(new Error('Cinema video buffer error')) }
          const cancel = () => { cleanup(); reject(new DOMException('Aborted', 'AbortError')) }
          buffer.addEventListener('updateend', done, { once: true })
          buffer.addEventListener('error', fail, { once: true })
          controller.signal.addEventListener('abort', cancel, { once: true })
          try { buffer.appendBuffer(slice) } catch (e) { cleanup(); reject(e) }
        })
        if (!started) { started = true; start() }
      }
    }
    if (!closed && mediaSource.readyState === 'open') mediaSource.endOfStream()
  }
  void run().catch(error => {
    if (!closed) { console.error('[Cinema media]', error); toast('Không thể tải phim; có thể mở bản gốc từ bảng thông tin', 4000) }
  })
  return () => { closed = true; controller.abort(); if (url) URL.revokeObjectURL(url) }
}

// Same-origin films are real WebGL textures, so the screen is depth-tested
// pixel-for-pixel against the cinema, furniture and moving objects. The media
// element enters the existing HRTF/reverb bus rather than playing in 2D.
function LocalCinemaFilm({ index, onNext, onFail }: { index: number | null; onNext: () => void; onFail: (why: string) => void }) {
  const phase = useReality(s => s.phase)
  const media = useMemo(() => {
    const video = document.createElement('video')
    video.playsInline = true
    video.preload = 'auto'
    const texture = new THREE.VideoTexture(video)
    texture.colorSpace = THREE.SRGBColorSpace
    return { video, texture }
  }, [])
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const ready = useFilmFrame(s => s.ready)
  const [aspect, setAspect] = useState(16 / 9)
  useEffect(() => {
    const film = index === null ? null : PROJECT_FILMS[index]
    if (!film?.src || phase !== 'idle') return
    audio.prepare()
    audio.setMuted(useStore.getState().muted)
    const bus = audio.createBus('cinema-film', worldPos(ex, 0, 2.95, -5.8), { ref: 4, rolloff: 1.4, maxDist: 75, reverb: 0.45, gain: 0.9 })
    const source = sourceRef.current ?? (sourceRef.current = audio.ctx.createMediaElementSource(media.video))
    source.connect(bus.input)
    media.video.muted = false // global mute is applied by the shared master bus
    media.video.onended = onNext
    // Sound is the browser's decision, the picture is ours. An unmuted play()
    // that the autoplay policy refuses used to leave a black screen and one
    // small toast; now the film starts silent so the room has something on it,
    // and the first gesture turns the sound back on.
    let wantedSound = true
    const unmute = () => {
      if (!wantedSound || !media.video.muted) return
      media.video.muted = false
      void media.video.play().catch(() => { /* stays silent, stays visible */ })
    }
    const start = () => {
      void media.video.play().catch(() => {
        if (media.video.muted) return
        media.video.muted = true
        void media.video.play().then(() => {
          toast('Phim đang chạy không tiếng · bấm vào màn hình để bật tiếng', 4200)
          window.addEventListener('pointerdown', unmute, { once: true })
        }).catch(() => onFail('Trình duyệt không phát được phim này.'))
      })
    }
    let releaseMedia: (() => void) | undefined
    if (film.parts) releaseMedia = attachSplitFilm(media.video, film.parts, start)
    else { media.video.src = film.src; start() }
    const resume = () => {
      // The old guard returned while the video was playing, so a film that had
      // started muted could never get its sound back. Resuming means "make it
      // play", and "unmute it" when the picture is already there.
      if (audio.ctx.state === 'suspended') void audio.ctx.resume()
      unmute()
      if (!media.video.paused) return
      void media.video.play().catch(() => {})
    }
    window.addEventListener('pointerdown', resume)
    window.addEventListener('keydown', resume)
    return () => {
      wantedSound = false
      window.removeEventListener('pointerdown', resume)
      window.removeEventListener('keydown', resume)
      window.removeEventListener('pointerdown', unmute)
      media.video.onended = null
      releaseMedia?.()
      media.video.pause()
      media.video.removeAttribute('src')
      media.video.load()
      source.disconnect()
    }
  }, [index, phase, media, onNext, onFail])
  // Report the film's first decoded frame, and count a film as blank again the
  // moment another one is chosen. `screenPlan` reads this to decide whether the
  // video texture or the reel owns the projector.
  useEffect(() => {
    const video = media.video
    useFilmFrame.setState({ ready: false })
    const frame = () => {
      if (video.videoHeight) setAspect(video.videoWidth / video.videoHeight)
      useFilmFrame.setState({ ready: true })
    }
    const failed = () => {
      useFilmFrame.setState({ ready: false })
      if (index === null || !PROJECT_FILMS[index]?.src) return
      onFail('Phim không tải được trên đường truyền này.')
    }
    video.addEventListener('loadeddata', frame)
    video.addEventListener('playing', frame)
    video.addEventListener('error', failed)
    return () => {
      video.removeEventListener('loadeddata', frame)
      video.removeEventListener('playing', frame)
      video.removeEventListener('error', failed)
    }
  }, [index, media, onFail])
  useEffect(() => () => media.texture.dispose(), [media])
  const film = index === null ? null : PROJECT_FILMS[index]
  if (!film?.src || phase !== 'idle' || !ready) return null
  const h = film.featured ? Math.min(3.64, 8.3 / aspect) : 3.64
  const w = film.featured ? Math.min(8.3, 3.64 * aspect) : 8.3
  return <group>
    {film.featured && <mesh position={[0, 2.95, -5.96]}><planeGeometry args={[8.3, 3.64]} /><meshBasicMaterial color="#000000" /></mesh>}
    <mesh position={[0, 2.95, -5.94]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={media.texture} toneMapped={false} />
    </mesh>
  </group>
}

function CinemaVideo({ index, onClose, onNext, forceEmbed }: { index: number | null; onClose: () => void; onNext: () => void; forceEmbed: boolean }) {
  const { gl, camera, scene } = useThree()
  const occlusion = useMemo(() => new DomOcclusion(), [])
  const worldCorners = useMemo(() => Array.from({ length: 4 }, () => new THREE.Vector3()), [])
  const layer = useMemo(() => {
    const el = document.createElement('div')
    Object.assign(el.style, { position: 'absolute', left: '0', top: '0', width: '1280px', height: '720px', transformOrigin: '0 0', visibility: 'hidden', overflow: 'hidden', pointerEvents: 'none' })
    return el
  }, [])
  const phase = useReality((s) => s.phase)
  const muted = useStore((s) => s.muted)
  useEffect(() => {
    const video = layer.querySelector('video')
    if (video) video.muted = muted
  }, [muted, layer, index])
  useEffect(() => {
    if (index === null || phase !== 'idle' || (PROJECT_FILMS[index].src && !forceEmbed)) return
    const film = PROJECT_FILMS[index]
    const frame = film.src && !forceEmbed ? document.createElement('video') : document.createElement('iframe')
    if (frame instanceof HTMLVideoElement) {
      frame.src = film.src!
      frame.controls = true
      frame.muted = useStore.getState().muted || !audio.started
      frame.autoplay = true
      frame.playsInline = true
      frame.preload = 'auto'
      frame.onended = onNext
      void frame.play().catch(() => { frame.muted = true; void frame.play().catch(() => {}) })
    } else {
      frame.src = driveFilmUrl(film.id, 'preview')
      frame.allow = 'fullscreen'
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      // Embedded playback has its own play/audio button. While seated, release
      // pointer lock so the visitor can use the original player's controls.
      if (film.featured && useSeat.getState().seated && document.pointerLockElement) document.exitPointerLock()
    }
    frame.title = film.label
    frame.style.cssText = 'width:100%;height:100%;border:0;background:#000;object-fit:contain'
    frame.style.pointerEvents = 'auto'
    layer.style.pointerEvents = 'auto'
    layer.style.background = film.featured ? '#000' : ''
    if (film.featured) {
      frame.style.width = '78.1%'
      frame.style.marginInline = 'auto'
      frame.style.display = 'block'
    }
    layer.appendChild(frame)
    const nextButton = document.createElement('button')
    nextButton.textContent = film.featured ? cinemaLang('Trở lại','Back') : cinemaLang('Phim tiếp','Next film')
    const controlStyle = 'position:absolute;right:12px;z-index:2;padding:10px 12px;color:white;background:#171f2d;border:1px solid #899aa9;border-radius:6px;cursor:pointer;font:600 21px sans-serif'
    nextButton.style.cssText = controlStyle + ';top:18px'
    nextButton.onclick = () => {
      if (!film.featured) { onNext(); return }
      if (useSeat.getState().seated && !useStore.getState().touch && !document.pointerLockElement) {
        try { void Promise.resolve(canvasRef.el?.requestPointerLock()).catch(() => {}) } catch { /* browser may decline */ }
      }
      onClose()
    }
    const original = document.createElement('a')
    original.textContent=cinemaLang('Bản gốc ↗','Original ↗')
    original.href=driveFilmUrl(film.id)
    original.target='_blank'; original.rel='noopener noreferrer'
    original.style.cssText=controlStyle+';bottom:18px;text-decoration:none'
    layer.appendChild(nextButton)
    if (film.featured) layer.appendChild(original)
    gl.domElement.parentElement?.appendChild(layer)
    return () => {
      original.remove()
      if (frame instanceof HTMLVideoElement) { frame.onended = null; frame.pause(); frame.removeAttribute('src'); frame.load() }
      nextButton.remove(); frame.remove(); layer.remove()
    }
  }, [index, phase, layer, gl, onNext, onClose, forceEmbed])
  const points = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], [])
  useFrame(() => {
    if (index === null || phase !== 'idle' || (PROJECT_FILMS[index].src && !forceEmbed) || !layer.parentElement) return
    const dx = camera.position.x - ex.x, dz = camera.position.z - ex.z
    const localZ = dx * Math.sin(ex.rotY) + dz * Math.cos(ex.rotY)
    if (Math.hypot(dx, dz) > 38) { onClose(); return }
    if (localZ < -5.7) { layer.style.visibility = 'hidden'; return }
    const c = Math.cos(ex.rotY), s = Math.sin(ex.rotY)
    const xy = [[-4.2,4.85], [4.2,4.85], [-4.2,1.05], [4.2,1.05]]
    const dst: number[][] = []
    for (let i=0; i<4; i++) {
      const [x,y] = xy[i], z = -5.75
      const v = points[i].set(ex.x + x*c + z*s, y, ex.z - x*s + z*c)
      if (v.clone().applyMatrix4(camera.matrixWorldInverse).z > -0.2) { layer.style.visibility = 'hidden'; return }
      worldCorners[i].copy(v)
      v.project(camera)
      dst.push([(v.x+1)*gl.domElement.clientWidth/2, (1-v.y)*gl.domElement.clientHeight/2])
    }
    const matrix = cinemaHomography([[0,0],[1280,0],[0,720],[1280,720]], dst)
    if (!matrix) { layer.style.visibility = 'hidden'; return }
    layer.style.visibility = 'visible'
    layer.style.transform = `matrix3d(${matrix.join(',')})`
    occlusion.update(layer, camera, scene, worldCorners, performance.now() / 1000)
  })
  return null
}

// Silent exterior teaser, decoded only when the visitor is near the cinema.
function CinemaTeaser() {
  const teaser = useMemo(() => {
    const video = document.createElement('video')
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'none'
    const texture = new THREE.VideoTexture(video)
    texture.colorSpace = THREE.SRGBColorSpace
    return { video, texture, loaded: false, lastCheck: 0 }
  }, [])
  useFrame(({ camera, clock }) => {
    if (clock.elapsedTime - teaser.lastCheck < 1) return
    teaser.lastCheck = clock.elapsedTime
    const near = useReality.getState().phase === 'idle' && Math.hypot(camera.position.x - ex.x, camera.position.z - ex.z) < 24
    if (!near) { if (!teaser.video.paused) teaser.video.pause(); return }
    if (!teaser.loaded) {
      teaser.loaded = true
      teaser.video.src = PROJECT_FILMS[0].src!
    }
    if (teaser.video.paused) void teaser.video.play().catch(() => {})
  })
  useEffect(() => () => {
    teaser.video.pause()
    teaser.video.removeAttribute('src')
    teaser.video.load()
    teaser.texture.dispose()
  }, [teaser])
  return <mesh position={[0, 0, 0.06]}>
    <planeGeometry args={[1, 0.5625]} />
    <meshBasicMaterial map={teaser.texture} toneMapped={false} />
  </mesh>
}

/** How far from the room's centre the projector is still readable on screen.
 *  The pad ring is 10.2 and the room is about 11 wide; 40 is the whole approach,
 *  including the path that comes in from the side. */
const CINEMA_READABLE_RANGE = 40
const SW = 1024
const SH = 450
function posterTex(a: string, b: string) {
  return canvasTex(256, 384, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath()
    ctx.arc(w / 2, h * 0.42, 76, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 3
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(w / 2, h * 0.42, 28 + i * 14, 0, Math.PI * 2)
      ctx.stroke()
    }
  }).tex
}


// ------------------------------------------------------------------ ngồi xem
/**
 * Sitting in the cinema.
 *
 * The seat is a place in the room, not a camera trick: the eye drops to seat
 * height in the middle aisle, walking stops, and a screen appears in front with
 * the six films on it. Picking one hides that screen and starts the film; when
 * the film ends the screen comes back; Esc stands up and hands the island back.
 *
 * The state lives here rather than in `store.ts` because that module is frozen
 * by the publish contract; zustand is already an import-map dependency.
 */
export const useSeat = create<{ seated: boolean; chooser: boolean; seat: number }>(
  () => ({ seated: false, chooser: false, seat: DEFAULT_SEAT }),
)
/**
 * Has the film on the screen decoded a frame yet?
 *
 * A nine-megabyte teaser needs seconds to buffer, and the screen texture is the
 * video element: until it paints, the projector is black. That is not a loading
 * state a visitor can read — it is indistinguishable from a broken room. So the
 * screen asks this store. While it says no, the ambient reel keeps painting and
 * the film takes over the moment it has pixels.
 */
export const useFilmFrame = create<{ ready: boolean }>(() => ({ ready: false }))
const seatAt = (id: number) => SEATS[id] ?? SEATS[DEFAULT_SEAT]
export const seatWorld = () => {
  const seat = seatAt(useSeat.getState().seat)
  return worldPos(ex, seat.local[0], seat.local[1], seat.local[2])
}
/** The eye the visitor leaves behind when he sits down, so the move to the seat
 *  is a visible settle rather than a jump-cut. Owned here, played by Player. */
export const seatBlend = { t: 1, fromP: new THREE.Vector3(), fromQ: new THREE.Quaternion() }
export const seatSit = (id: number = DEFAULT_SEAT) => {
  const st = useStore.getState()
  if (useSeat.getState().seated) return
  const seat = seatAt(id)
  // Turn to the screen first, then let the camera blend into it: the visitor
  // must end up on the seat he chose, looking at the film.
  player.yaw = seat.yaw
  player.pitch = seat.pitch
  seatBlend.t = 0
  useSeat.setState({ seated: true, chooser: true, seat: seat.id })
  // The whole session keeps one pointer story from here on: aiming with the
  // crosshair, keys 1-6 for the list. Nothing hands the cursor back, so the
  // seat can never end with a pointer that cannot press a row.
  st.setFree(false)
  st.setPaused(false)
  if (st.panel) st.openPanel(null)
  if (!document.pointerLockElement && !st.touch) {
    const el = canvasRef.el
    if (el) {
      try {
        const p = el.requestPointerLock() as unknown as Promise<void> | undefined
        p?.catch?.(() => {})
      } catch {
        /* ignore */
      }
    }
  }
  toast(`Đã ngồi vào ghế ${seat.id + 1} · ngắm hoặc phím 1–6 để chiếu · E / Esc đứng dậy`, 4600)
}
export const seatStand = () => {
  const st = useStore.getState()
  if (!useSeat.getState().seated) return
  const seat = seatAt(useSeat.getState().seat)
  useSeat.setState({ seated: false, chooser: false })
  seatBlend.t = 0
  st.setPaused(false)
  // Step out into the aisle rather than stand up inside the seating bank.
  const aisle = worldPos(ex, seat.aisle[0], seat.aisle[1], seat.aisle[2])
  player.pos.set(aisle.x, aisle.y, aisle.z)
  const el = canvasRef.el
  if (st.touch || !el) return
  st.setFree(false)
  try {
    const p = el.requestPointerLock() as unknown as Promise<void> | undefined
    p?.catch?.(() => {})
  } catch {
    /* ignore */
  }
  // A browser that refuses the lock right after Esc is not left with a cursor
  // that can walk but cannot aim: it gets the pause screen, whose one click
  // brings the lock back.
  window.setTimeout(() => {
    const s2 = useStore.getState()
    if (s2.phase === 'playing' && !s2.locked && !s2.panel && !s2.touch) s2.setPaused(true)
  }, 750)
  toast('Đứng dậy · đi tiếp', 2400)
}

export function Cinema() {
  const busRef = useRef<Bus | null>(null)
  const [projectFilm, setProjectFilm] = useState<number | null>(null)
  const [embedFailed, setEmbedFailed] = useState(false)
  const seated = useSeat((s) => s.seated)
  const chooser = useSeat((s) => s.chooser)
  const [inside, setInside] = useState(false)
  const insideRef = useRef(false)
  const cinemaGroup = useRef<THREE.Group>(null)
  const localCamera = useMemo(() => new THREE.Vector3(), [])
  const scene = useThree(state => state.scene)
  const suppressedLights = useRef(new Map<THREE.Light, boolean>())
  useEffect(() => () => {
    suppressedLights.current.forEach((visible, light) => { light.visible = visible })
    suppressedLights.current.clear()
  }, [])
  const realityPhase = useReality((s) => s.phase)
  useEffect(() => { if (realityPhase !== 'idle') setProjectFilm(null) }, [realityPhase])
  // A film that cannot be played must not leave the room dark and silent: drop
  // it and let the screen fall back to the list, with the reason said out loud.
  const showList = useCallback(() => {
    setEmbedFailed(false)
    setProjectFilm(null)
    if (useSeat.getState().seated) useSeat.setState({ chooser: true })
  }, [])
  const filmFailed = useCallback((why: string) => {
    if (projectFilm !== null && PROJECT_FILMS[projectFilm]?.featured) {
      toast(cinemaLang('Mở bản gốc trong rạp','Opening the original in the cinema'), 4200)
      setEmbedFailed(true)
      return
    }
    toast(why + ' · ' + cinemaLang('trở về danh sách','back to the programme'), 4200)
    showList()
  }, [projectFilm, showList])
  // Entering a cinema and seeing chairs and a screen is still not knowing that
  // the chairs are the way in. Said once per entry, and only when standing.
  const invited = useRef(false)
  useEffect(() => {
    if (!inside) { invited.current = false; return }
    if (invited.current || useSeat.getState().seated) return
    if (useReality.getState().phase !== 'idle') return
    invited.current = true
    toast(cinemaLang('Chọn ghế để xem tám phim','Choose a seat to see eight films'), 4200)
  }, [inside])
  // Opening the list stops whatever was on: the room comes back up and the
  // choice happens in front of a dark screen, not over a running film.
  useEffect(() => { if (chooser) showList() }, [chooser, showList])
  const wasSeated = useRef(seated)
  useEffect(() => {
    if (wasSeated.current && !seated) showList()
    wasSeated.current = seated
  }, [seated, showList])
  // Diagnostic only: do not read Cinema screen pixels to update a distant
  // room light during HEX. The full 1024x450 film keeps drawing, unchanged.
  // A/B ONLY: keep the real 1024×450 cinema pixels and exact CanvasTexture,
  // but opt into a CPU-backed 2D canvas to avoid a native readback fence when
  // the 4×2 room-light sampler calls getImageData(). No display changes allowed.
  const screenTex = useMemo(() => {
    if (typeof window === 'undefined' ||
        new URLSearchParams(window.location.search).get('hexCinemaCpuCanvas') !== '1') {
      return canvasTex(SW, SH, () => {})
    }
    const canvas = document.createElement('canvas')
    canvas.width = SW
    canvas.height = SH
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return { canvas, ctx, tex }
  }, [])
  const tiny = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 2
    return c.getContext('2d', { willReadFrequently: true })!
  }, [])
  const st = useRef({ reel: 0, reelT: 0, flash: 0, lastDraw: 0, scoreOn: false, lastAvg: 0 }).current
  const [aimedTile, setAimedTile] = useState(-1)
  // Which painted card the crosshair is on. Read by the screen's own click and
  // by the painter, so what is lit is exactly what a press would choose.
  const aimRow = useRef(-1)
  const aimDir = useMemo(() => new THREE.Vector3(), [])
  const aimPoint = useMemo(() => new THREE.Vector3(), [])
  const roomLight = useRef<THREE.PointLight>(null)
  const entrance = useMemo(() => worldPos(ex, 0, 0, 6.2), [])
  const leftDoor = useRef<THREE.Group>(null)
  const rightDoor = useRef<THREE.Group>(null)
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])
  const posters = useMemo(
    () => [
      posterTex('#ff2bd6', '#2b1bff'),
      posterTex('#ff7a1f', '#7a0a2a'),
      posterTex('#2bffd0', '#1a2bff'),
    ],
    [],
  )
  const beamGeo = useMemo(() => beamGeometry(10.8, 4.0, 0.1, 28), [])
  const beamMat = useMemo(() => beamMaterial('#bcd4ff', 0.4), [])

  useWorldColliders(ex, [
    { type: 'box', x: 0, z: -6.3, hw: 5.5, hd: 0.4 },
    // tường bên dày hơn: lamen đồng nhô ra tới ~6.0 m
    { type: 'box', x: -5.55, z: 0, hw: 0.6, hd: 6.5 },
    { type: 'box', x: 5.55, z: 0, hw: 0.6, hd: 6.5 },
    { type: 'box', x: -3.65, z: 6.2, hw: 1.9, hd: 0.35 },
    { type: 'box', x: 3.65, z: 6.2, hw: 1.9, hd: 0.35 },
    // hai khối khán đài (bậc + ghế): một hộp mỗi bên
    { type: 'box', x: -3.5, z: 1.3, hw: 1.58, hd: 3.45 },
    { type: 'box', x: 3.5, z: 1.3, hw: 1.58, hd: 3.45 },
    // hai cột canopy
    { type: 'circle', x: -4.7, z: 9.1, r: 0.3 },
    { type: 'circle', x: 4.7, z: 9.1, r: 0.3 },
  ])

  useEffect(() => {
    busRef.current = audio.createBus('cinema', worldPos(ex, 0, 2.8, -4.5), { ref: 3, rolloff: 1.5, maxDist: 70, reverb: 0.5, gain: 0.8 })
    film(screenTex.ctx, SW, SH, 0, 0, 0)
    screenTex.tex.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const advanceFilm = useCallback(() => setProjectFilm(i => i === null ? 0 : (i + 1) % PROJECT_FILMS.length), [])
  const pickFilm = useCallback((index: number) => {
    aimRow.current = -1
    useSeat.setState({ chooser: false })
    setEmbedFailed(false)
    setProjectFilm(index)
    st.reel = index
    st.reelT = 0
    st.flash = 1
  }, [st])
  // Number keys reach the seat without aiming: the crosshair stays where the
  // visitor left it while his hand is on the keyboard.
  useEffect(() => {
    const onPick = (event: Event) => {
      const index = (event as CustomEvent).detail
      if (Number.isInteger(index) && index >= 0 && index < PROJECT_FILMS.length && useSeat.getState().seated && useSeat.getState().chooser)
        pickFilm(index)
    }
    window.addEventListener('orbita-seat-pick', onPick)
    return () => window.removeEventListener('orbita-seat-pick', onPick)
  }, [pickFilm])
  // A seated visitor who finishes a film gets the list back; everyone else
  // keeps the old behaviour of moving on to the next film.
  const filmEnded = useCallback(() => {
    if (useSeat.getState().seated || (projectFilm !== null && PROJECT_FILMS[projectFilm]?.featured)) {
      showList()
      return
    }
    advanceFilm()
  }, [advanceFilm, projectFilm, showList])
  const next = () => {
    if (useSeat.getState().seated && projectFilm !== null && PROJECT_FILMS[projectFilm]?.featured) {
      showList()
      return
    }
    const nextFilm = projectFilm === null ? 0 : (projectFilm + 1) % PROJECT_FILMS.length
    setEmbedFailed(false)
    setProjectFilm(nextFilm)
    // The film plays on the room's own screen, not in a DOM overlay, so there
    // is nothing to click inside it: the pointer stays locked and the cursor
    // stays out of the way.
    st.reel = nextFilm
    st.reelT = 0
    st.flash = 1
    if (busRef.current) audio.cubeClick(busRef.current, 0.6)
    toast(`Rạp phim: ${PROJECT_FILMS[nextFilm].label} · chọn nút phát nếu trình duyệt yêu cầu`)
  }

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const approachingDoor = Math.hypot(state.camera.position.x - entrance.x, state.camera.position.z - entrance.z) < 3
    const group = cinemaGroup.current
    if (group) {
      group.updateWorldMatrix(true, false)
      localCamera.copy(state.camera.position)
      group.worldToLocal(localCamera)
      // Only close the entrance after the camera has crossed into the room.
      const inRoom = realityPhase === 'idle' && Math.abs(localCamera.x) < 5.1 &&
        localCamera.z > -6.05 && localCamera.z < 6.0 && localCamera.y > 0 && localCamera.y < 5.8
      if (inRoom !== insideRef.current) {
        insideRef.current = inRoom
        setInside(inRoom)
        if (inRoom) {
          const openPanelId = useStore.getState().panel
          if (openPanelId && openPanelId !== 'cinema') useStore.getState().openPanel(null)
          // World ambient and exterior lights also penetrate walls in Three.js.
          // Save visibility once on entry and restore it on exit or unmount.
          scene.traverse(object => {
            const light = object as THREE.Light
            if (!light.isLight) return
            suppressedLights.current.set(light, light.visible)
            light.visible = false
          })
        } else {
          suppressedLights.current.forEach((visible, light) => { light.visible = visible })
          suppressedLights.current.clear()
        }
      }
    }
    const doorOffset = insideRef.current && !approachingDoor ? 0 : 1.65
    if (leftDoor.current) leftDoor.current.position.x = THREE.MathUtils.damp(leftDoor.current.position.x, -0.82 - doorOffset, 3, dt)
    if (rightDoor.current) rightDoor.current.position.x = THREE.MathUtils.damp(rightDoor.current.position.x, 0.82 + doorOffset, 3, dt)
    // Proximity alone never starts a feature film or its sound.
    if (projectFilm !== null && Math.hypot(state.camera.position.x - ex.x, state.camera.position.z - ex.z) > 32) showList()
    if (!st.scoreOn && projectFilm === null && audio.started && busRef.current) {
      st.scoreOn = true
      audio.startScore(busRef.current)
    }
    if (busRef.current) busRef.current.input.gain.setTargetAtTime(projectFilm === null ? 0.8 : 0.0001, audio.ctx.currentTime, 0.15)
    st.reelT += dt
    st.flash = Math.max(0, st.flash - dt * 3)
    const seatNow = useSeat.getState()
    // One decision, taken once per frame, about who owns the projector. See
    // `cinema/screenPlan.ts`: a chosen film only takes the screen once it has a
    // decoded frame, and a visitor who is not looking at the room still gets a
    // list on it instead of a black rectangle.
    const plan = screenPlan({
      realityPhase,
      filmIndex: projectFilm,
      filmSrc: projectFilm !== null && !!PROJECT_FILMS[projectFilm]?.src && !embedFailed,
      filmReady: useFilmFrame.getState().ready,
      seated: seatNow.seated,
      chooser: seatNow.chooser,
      facing: isFacing(state.camera, ex.x, ex.z),
      near: Math.hypot(state.camera.position.x - ex.x, state.camera.position.z - ex.z) < CINEMA_READABLE_RANGE,
      sincePaint: t - st.lastDraw,
    })
    if (plan.mode === 'reel' && st.reelT > 16) {
      st.reel = (st.reel + 1) % 4
      st.reelT = 0
    }
    if (plan.mode === 'chooser' && group && seatNow.seated && seatNow.chooser) {
      // Where does the crosshair land on the picture? Read it in the room's own
      // space, the same space the list is painted in, in the same pixels.
      state.camera.getWorldDirection(aimDir)
      localCamera.copy(state.camera.position)
      group.worldToLocal(localCamera)
      aimPoint.copy(state.camera.position).addScaledVector(aimDir, 8)
      group.worldToLocal(aimPoint).sub(localCamera)
      const aim = aimOnPicture(
        [localCamera.x, localCamera.y, localCamera.z],
        [aimPoint.x, aimPoint.y, aimPoint.z],
        PROJECT_FILMS.length,
      )
      const row = aim.row
      if (aimRow.current !== row) { aimRow.current = row; setAimedTile(row) }
      if (plan.redraw) st.lastDraw = t
    } else if (plan.redraw) {
      aimRow.current = -1
      st.lastDraw = t
      const ctx = screenTex.ctx
      ctx.save()
      film(ctx, SW, SH, t, st.reel, st.reelT)
      ctx.restore()
      if (st.flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${st.flash})`
        ctx.fillRect(0, 0, SW, SH)
      }
      screenTex.tex.needsUpdate = true
      // màu trung bình của phim -> ánh sáng phòng
      // A synchronous canvas readback caused multi-second main-thread stalls.
      // The cinema light contributes nothing useful during HEX or from far
      // away, so never read its pixels in those cases.
      const skipReadback = useReality.getState().phase !== 'idle' ||
        Math.hypot(state.camera.position.x - ex.x, state.camera.position.z - ex.z) > 24
      if (t - st.lastAvg > 0.2 && !skipReadback) {
        st.lastAvg = t
        tiny.drawImage(screenTex.canvas, 0, 34, SW, SH - 68, 0, 0, 4, 2)
        const d = tiny.getImageData(0, 0, 4, 2).data
        let r = 0
        let g = 0
        let b = 0
        for (let i = 0; i < 8; i++) {
          r += d[i * 4]
          g += d[i * 4 + 1]
          b += d[i * 4 + 2]
        }
        if (roomLight.current) roomLight.current.color.setRGB(r / 2040 + 0.05, g / 2040 + 0.05, b / 2040 + 0.05)
      }
    }
    // bóng đèn marquee chạy
    const m = bulbs.current
    if (m) {
      const n = m.count
      const ph = Math.floor(t * 9)
      for (let i = 0; i < n; i++) {
        const on = (i - ph) % 3 === 0
        col.set('#ffd9a0').multiplyScalar(on ? 3.2 : 0.35)
        m.setColorAt(i, col)
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  })

  const bulbPos = useMemo(() => {
    const out: [number, number][] = []
    const w = 4.5
    const h = 0.95
    for (let i = 0; i < 16; i++) out.push([-w + (i / 15) * w * 2, h])
    for (let i = 0; i < 16; i++) out.push([w - (i / 15) * w * 2, -h])
    for (let i = 1; i < 6; i++) out.push([-w, h - (i / 6) * h * 2])
    for (let i = 1; i < 6; i++) out.push([w, -h + (i / 6) * h * 2])
    return out
  }, [])
  useEffect(() => {
    const m = bulbs.current
    if (!m) return
    bulbPos.forEach(([x, y], i) => {
      dummy.position.set(x, y, 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, col.set('#ffd9a0'))
    })
    m.instanceMatrix.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <group ref={cinemaGroup} position={[ex.x, 0, ex.z]} rotation={[0, ex.rotY, 0]}>
      <LocalCinemaFilm index={embedFailed ? null : projectFilm} onNext={filmEnded} onFail={filmFailed} />
      <CinemaVideo index={projectFilm} onClose={showList} onNext={filmEnded} forceEmbed={embedFailed} />
      <PadRing radius={10.2} color={ex.color} />
      <Label title="Mini Cinema" sub="Film · Social · Editing" color={ex.color} position={[0, 9.4, 3]} scale={1.2} />

      {/* Geometry-only import from architecture (1): keep existing video components & event handlers. */}
      <CinemaArchitecture
        inside={inside}
        filmActive={projectFilm !== null}
        leftDoor={leftDoor}
        rightDoor={rightDoor}
        bulbs={bulbs}
        bulbCount={bulbPos.length}
        posters={posters}
        teaser={<CinemaTeaser />}
        screenTex={screenTex.tex}
        beamGeo={beamGeo}
        beamMat={beamMat}
      />
      {projectFilm === null && inside && <group position={[SCREEN_LOCAL[0], SCREEN_LOCAL[1], SCREEN_LOCAL[2] + 0.07]}>
        <mesh position={[0, 0, -0.07]}><boxGeometry args={[8.25, 3.63, 0.05]} /><meshBasicMaterial color="#080c16" /></mesh>
        <Suspense fallback={null}>
          <Text font={SPATIAL_FONT} position={[-3.65, 1.35, 0.05]} anchorX="left" fontSize={0.28} color="#ff8a8a">{seated && chooser ? cinemaLang('CHỌN PHIM','CHOOSE A FILM') : cinemaLang('CHƯƠNG TRÌNH CHIẾU','SCREENING PROGRAMME')}</Text>
          <Text font={SPATIAL_FONT} position={[0, -1.65, 0.05]} fontSize={0.15} color="#d7e3f0">{seated && chooser ? cinemaLang('NGẮM VÀ CHỌN · PHÍM 1–8 · E / ESC ĐỨNG DẬY','AIM TO SELECT · KEYS 1–8 · E / ESC TO STAND') : cinemaLang('CHỌN GHẾ ĐỂ XEM','CHOOSE A SEAT TO WATCH')}</Text>
          {PROJECT_FILMS.map((filmEntry, i) => {
            const r = tileRect(i, PROJECT_FILMS.length)
            const x = ((r.x + r.w / 2) / PICK_W - 0.5) * SCREEN_HALF_W * 2
            const y = (0.5 - (r.y + r.h / 2) / PICK_H) * SCREEN_HALF_H * 2
            const w = r.w / PICK_W * SCREEN_HALF_W * 2
            const h = r.h / PICK_H * SCREEN_HALF_H * 2
            const active = seated && chooser && aimedTile === i
            return <group key={filmEntry.id} position={[x, y, 0.04]}>
              <mesh><boxGeometry args={[w * 0.96, h * 0.9, active ? 0.16 : 0.07]} /><meshStandardMaterial color={active ? '#552336' : filmEntry.featured ? '#342530' : '#172332'} emissive={active ? '#742638' : filmEntry.featured ? '#482433' : '#000000'} emissiveIntensity={0.5} /></mesh>
              <Text font={SPATIAL_FONT} position={[-w * 0.4, h * 0.2, 0.10]} anchorX="left" fontSize={0.14} color="#ff9494">{String(i + 1).padStart(2, '0')}</Text>
              <Text font={SPATIAL_FONT} position={[0, -0.03, 0.10]} fontSize={filmEntry.featured ? 0.24 : 0.17} maxWidth={w * 0.8} textAlign="center" color="white">{filmEntry.label}</Text>
              {filmEntry.featured && <Text font={SPATIAL_FONT} position={[w * .38, h * .22, .10]} anchorX="right" fontSize={.125} color="#ffd0a5">{cinemaLang('TUYỂN CHỌN','FEATURED')}</Text>}
            </group>
          })}
        </Suspense>
      </group>}
      <pointLight position={[0, 4.2, 0]} color="#ffb98a" intensity={projectFilm === null ? 22 : 0} distance={13} decay={2} />
      <pointLight ref={roomLight} position={[0, 2.8, -4.2]} color="#ffffff" intensity={projectFilm === null ? 55 : 0} distance={13} decay={2} />
      <pointLight position={[0, 4, 9]} color="#ff4d4d" intensity={90} distance={14} decay={2} />

      {/* Every cushion is a seat: the eye goes where the visitor aimed, not to
          one remembered chair in the bank. */}
      {!seated && SEATS.map((seat) => (
        <Hit
          key={`cinema-seat-${seat.id}`}
          id={`cinema-seat-${seat.id}`}
          label={`NGỒI XEM · GHẾ ${seat.id + 1}`}
          hint="Ngồi vào ghế này"
          maxDist={9}
          size={[0.95, 1.5, 0.95]}
          position={[seat.local[0], seat.local[1] - 0.62, seat.local[2]]}
          onClick={() => seatSit(seat.id)}
        />
      ))}
      {/* One surface, one meaning at a time: while the list is painted on it a
          press starts the aimed film; while a film plays it moves on. */}
      <Hit
        id="cinema-screen"
        label="Mini Cinema · Màn hình"
        hint={seated && chooser ? cinemaLang('Chiếu dòng đang ngắm','Watch the selected film') : cinemaLang('Chọn phim','Choose film')}
        panel="cinema"
        maxDist={40}
        size={[8.4, 3.8, 0.3]}
        position={[0, 2.95, -5.8]}
        onClick={() => {
          const seat = useSeat.getState()
          if (seat.seated && seat.chooser) {
            // Nothing aimed means nothing chosen: a stray press must not put a
            // film the visitor never looked at on the screen.
            if (aimRow.current >= 0) pickFilm(aimRow.current)
            return
          }
          next()
        }}
      />
      <Hit id="cinema-project-link" label="Phim dự án" hint="Mở video trên Drive" maxDist={35}
        size={[2.4, 1.2, 0.5]} position={[-3.4, 2.3, 6.5]}
        onClick={() => openExternal(driveFilmUrl(PROJECT_FILMS[projectFilm ?? 0].id))} />
      {/* The screen changes the film; the sign opens the dossier. Both used to
          do the same thing, so the one object that looked like an entrance was
          not an entrance. */}
      <Hit id="cinema-sign" label="Mini Cinema" hint="Xem phim và nội dung" panel="cinema" maxDist={40} size={[9.4, 1.8, 0.6]} position={[0, 4.75, 6.5]} />
    </group>
  )
}

