import {voice} from '../voice'
import {createPlayableCover} from './playableCover'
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
import { SpatialGlass } from './SpatialGlass'
import { PadRing, isFacing, useWorldColliders, worldPos } from './common'
import { canvasRef, player } from '../world'
import { CinemaArchitecture } from './cinema/Architecture'
import { CinemaExteriorBanner, CinemaExteriorIntro } from './cinema/ExteriorBanner'
import { SEATS, DEFAULT_SEAT } from './cinema/seats'
import { aimOnPicture, drawPickList } from './cinema/pickList'
import { screenPlan, projectorAction } from './cinema/screenPlan'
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
export const PROJECT_FILMS: { id: string; label: string; src?: string; parts?: string[]; projectRole?: string; featured?: boolean; codec?: string; poster?: string }[] = [
  ...EDITING_TRAILERS.map(f => ({ id: f.driveId, label: f.screenTitle, src: nativeEditingFilm(f.driveId), featured: true, codec: f.codec, poster: `./assets/immersive/portfolio/${f.poster}` })),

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
export function LocalCinemaFilm({ index, onNext, onFail }: { index: number | null; onNext: () => void; onFail: (why: string) => void }) {
  const phase = useReality(s => s.phase)
  const media = useMemo(() => {
    const video = document.createElement('video')
    video.playsInline = true
    video.autoplay = true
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
    if (film.codec && !media.video.canPlayType('video/mp4; codecs="' + film.codec + '"')) {
      onFail(cinemaLang('Định dạng gốc không phát được trên trình duyệt này','The original format cannot play in this browser'))
      return
    }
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
      void media.video.play().catch(error => {
        if (!wantedSound || error?.name==='AbortError') return
        if (media.video.muted) return
        media.video.muted = true
        void media.video.play().then(() => {
          toast('Phim đang chạy không tiếng · bấm vào màn hình để bật tiếng', 4200)
          window.addEventListener('pointerdown', unmute, { once: true })
        }).catch(error => {
          if(!wantedSound || error?.name==='AbortError')return
          if(error?.name==='NotAllowedError'){
            voice.request('video-waiting',{repeat:true})
            toast(cinemaLang('Bấm màn hình để phát phim này','Tap the screen to play this film'),4200)
            return // Retain this exact selection; a gesture resumes, never skips.
          }
          onFail('Trình duyệt không phát được phim này.')
        })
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
    window.addEventListener('orbita-cinema-resume', resume)
    return () => {
      wantedSound = false
      window.removeEventListener('pointerdown', resume)
      window.removeEventListener('keydown', resume)
      window.removeEventListener('orbita-cinema-resume', resume)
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
  // video texture or the programme owns the projector.
  useEffect(() => {
    const video = media.video
    useFilmFrame.setState({ ready: false })
    const frame = () => {
      if (!video.videoWidth || !video.videoHeight) return
      setAspect(video.videoWidth / video.videoHeight)
      useFilmFrame.setState({ ready: true })
    }
    const metadata = () => {
      if (index !== null && PROJECT_FILMS[index]?.featured && !video.videoWidth) {
        video.pause()
        onFail(cinemaLang('Không đọc được hình của phim','The film picture could not be decoded'))
      }
    }
    const failed = () => {
      useFilmFrame.setState({ ready: false })
      if (index === null || !PROJECT_FILMS[index]?.src) return
      onFail('Phim không tải được trên đường truyền này.')
    }
    video.addEventListener('loadedmetadata', metadata)
    video.addEventListener('loadeddata', frame)
    video.addEventListener('playing', frame)
    video.addEventListener('error', failed)
    return () => {
      video.removeEventListener('loadedmetadata', metadata)
      video.removeEventListener('loadeddata', frame)
      video.removeEventListener('playing', frame)
      video.removeEventListener('error', failed)
    }
  }, [index, phase, media, onFail])
  useEffect(() => () => media.texture.dispose(), [media])
  const film = index === null ? null : PROJECT_FILMS[index]
  if (!film?.src || phase !== 'idle' || !ready) return null
  const h = Math.min(3.64, 8.3 / aspect)
  const w = Math.min(8.3, 3.64 * aspect)
  return <group>
    <mesh position={[0, 2.95, -5.96]}><planeGeometry args={[8.3, 3.64]} /><meshBasicMaterial color="#000000" /></mesh>
    <mesh position={[0, 2.95, -5.94]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={media.texture} toneMapped={false} />
    </mesh>
  </group>
}

// Match physical glass aspect before perspective projection. A 16:9 DOM
// rectangle stretched over 8.3 × 3.64 m would distort the external original.
const FILM_DOM_H=720, FILM_DOM_W=FILM_DOM_H*8.3/3.64
function CinemaVideo({ index, onClose, onNext, forceEmbed, awaitPlay=false, onPlay }: { index: number | null; onClose: () => void; onNext: () => void; forceEmbed: boolean; awaitPlay?:boolean; onPlay:()=>void }) {
  const { gl, camera, scene } = useThree()
  const occlusion = useMemo(() => new DomOcclusion(), [])
  const worldCorners = useMemo(() => Array.from({ length: 4 }, () => new THREE.Vector3()), [])
  const layer = useMemo(() => {
    const el = document.createElement('div')
    Object.assign(el.style, { position: 'absolute', left: '0', top: '0', width: FILM_DOM_W+'px', height: FILM_DOM_H+'px', transformOrigin: '0 0', visibility: 'hidden', overflow: 'hidden', pointerEvents: 'none' })
    return el
  }, [])
  const phase = useReality((s) => s.phase)
  const muted = useStore((s) => s.muted)
  useEffect(() => {
    const video = layer.querySelector('video')
    if (video) video.muted = muted
  }, [muted, layer, index])
  useEffect(() => {
    if (index === null || phase !== 'idle' || (PROJECT_FILMS[index].src && !forceEmbed && !awaitPlay)) return
    const film = PROJECT_FILMS[index]
    // Native films use an explicit action. Drive renders its original player
    // immediately: the only Play for that source belongs to the provider.
    if(awaitPlay && film.src && !forceEmbed){
      layer.replaceChildren();layer.style.pointerEvents='auto';layer.style.background='#07121e'
      const card=createPlayableCover({poster:film.poster,title:film.label,caption:cinemaLang('Tâm ngắm · Bấm PLAY để chiếu phim','Crosshair · Press PLAY to screen the film'),eyebrow:'MINI CINEMA · ORIGINAL FILM',onPlay})
      const play=card.querySelector('button')!;play.classList.add('cinema-click-to-play')
      const back=document.createElement('button');back.textContent=cinemaLang('← Chọn phim khác','← Choose another film');back.style.cssText='position:absolute;right:6%;bottom:7%;font:18px system-ui;padding:12px 18px;color:#e3eddf;background:#0a161bc9;border:1px solid #b2d2c455;border-radius:4px;cursor:pointer';back.onclick=onClose
      card.append(back);layer.append(card);gl.domElement.parentElement?.append(layer);projectLayer(false)
      // Keep world pointer lock; the projector Hit invokes startFilm().
      return ()=>{layer.replaceChildren();layer.remove()}
    }
    const frame = film.src && !forceEmbed ? document.createElement('video') : document.createElement('iframe')
    let restoreProviderInput=(_capture=false)=>{}
    let releaseProviderInput=()=>{}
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
      frame.allow = 'autoplay; fullscreen'
      frame.setAttribute('allowfullscreen', '')
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      // A cross-origin provider requires a real, trusted browser click. While
      // pointer lock owns the mouse, that click goes to the world canvas instead
      // and cannot reach Drive's Play. Give only this active player the cursor;
      // do not pretend a synthetic crosshair event can cross its origin.
      frame.dataset.cinemaProvider='true'
      const previousFree=useStore.getState().freeMouse
      const wasLocked=document.pointerLockElement===gl.domElement
      let ownsInput=true
      releaseProviderInput=()=>{
        const st=useStore.getState();st.setFree(true);st.setPaused(false)
        if(document.pointerLockElement===gl.domElement)document.exitPointerLock()
      }
      restoreProviderInput=(capture=false)=>{
        if(!ownsInput)return;ownsInput=false
        if(document.activeElement===frame)frame.blur()
        const st=useStore.getState();st.setFree(previousFree);st.setPaused(false)
        // Only the explicit Back click requests capture, never an effect cleanup.
        if(capture&&wasLocked&&!st.touch){
          try{void Promise.resolve(gl.domElement.requestPointerLock()).catch(()=>{})}catch{/* drag-look remains available */}
        }
      }
      releaseProviderInput()
      window.addEventListener('orbita-cinema-resume',releaseProviderInput)

    }
    frame.title = film.label
    frame.style.cssText = 'width:100%;height:100%;border:0;background:#000;object-fit:contain'
    frame.style.pointerEvents = 'auto'
    layer.style.pointerEvents = 'auto'
    layer.style.background = film.featured ? '#000' : ''
    layer.appendChild(frame)
    const nextButton = document.createElement('button')
    nextButton.textContent = film.featured ? cinemaLang('Trở lại','Back') : cinemaLang('Phim tiếp','Next film')
    const controlStyle = 'position:absolute;right:12px;z-index:2;padding:10px 12px;color:white;background:#171f2d;border:1px solid #899aa9;border-radius:6px;cursor:pointer;font:600 21px "Be Vietnam Pro",sans-serif'
    nextButton.style.cssText = controlStyle + ';top:18px'
    nextButton.onclick = () => {
      if (!film.featured) { onNext(); return }
      restoreProviderInput(true)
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
    projectLayer(false)
    return () => {
      window.removeEventListener('orbita-cinema-resume',releaseProviderInput)
      restoreProviderInput()
      original.remove()
      if (frame instanceof HTMLVideoElement) { frame.onended = null; frame.pause(); frame.removeAttribute('src'); frame.load() }
      nextButton.remove(); frame.remove(); layer.remove()
    }
  }, [index, phase, layer, gl, onNext, onClose, forceEmbed, awaitPlay, onPlay])
  const points = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], [])
  function projectLayer(mask=true) {
    if (index === null || phase !== 'idle' || (PROJECT_FILMS[index].src && !forceEmbed && !awaitPlay) || !layer.parentElement) return
    camera.updateMatrixWorld()
    const dx = camera.position.x - ex.x, dz = camera.position.z - ex.z
    const localZ = dx * Math.sin(ex.rotY) + dz * Math.cos(ex.rotY)
    if (Math.hypot(dx, dz) > 38) { onClose(); return }
    if (localZ < -5.7) { layer.style.visibility = 'hidden'; return }
    const c = Math.cos(ex.rotY), s = Math.sin(ex.rotY)
    const xy = [[-4.15,4.77], [4.15,4.77], [-4.15,1.13], [4.15,1.13]]
    const dst: number[][] = []
    for (let i=0; i<4; i++) {
      const [x,y] = xy[i], z = -5.75
      const v = points[i].set(ex.x + x*c + z*s, y, ex.z - x*s + z*c)
      if (v.clone().applyMatrix4(camera.matrixWorldInverse).z > -0.2) { layer.style.visibility = 'hidden'; return }
      worldCorners[i].copy(v)
      v.project(camera)
      dst.push([(v.x+1)*gl.domElement.clientWidth/2, (1-v.y)*gl.domElement.clientHeight/2])
    }
    const matrix = cinemaHomography([[0,0],[FILM_DOM_W,0],[0,FILM_DOM_H],[FILM_DOM_W,FILM_DOM_H]], dst)
    if (!matrix) { layer.style.visibility = 'hidden'; return }
    layer.style.visibility = 'visible'
    layer.style.transform = `matrix3d(${matrix.join(',')})`
    if(mask)occlusion.update(layer, camera, scene, worldCorners, performance.now() / 1000)
  }
  useFrame(()=>projectLayer())
  return null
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
 * screen asks this store. While it says no, the programme remains visible and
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
  const current=useSeat.getState()
  if(current.seated&&current.seat===id)return
  const seat = seatAt(id)
  // Turn to the screen first, then let the camera blend into it: the visitor
  // must end up on the seat he chose, looking at the film.
  player.yaw = seat.yaw
  player.pitch = seat.pitch
  seatBlend.t = 0
  useSeat.setState({ seated: true, chooser: current.seated ? current.chooser : true, seat: seat.id })
  // Crosshair owns the programme; provider playback intentionally releases
  // the cursor for its original controls. Returning to the programme reacquires
  // the canvas, with unlocked drag-look available if the browser declines.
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
  toast(`Đã ngồi vào ghế ${seat.id + 1} · [ / ] đổi ghế · E / Esc đứng dậy`, 4600)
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
    if (s2.phase === 'playing' && !s2.locked && !s2.panel && !s2.touch && !s2.freeMouse && s2.liveApp==null && !useSeat.getState().seated) s2.setPaused(true)
  }, 750)
  toast('Đứng dậy · đi tiếp', 2400)
}

export function Cinema() {
  const language = cinemaLang('vi','en')
  const busRef = useRef<Bus | null>(null)
  const [projectFilm, setProjectFilm] = useState<number | null>(null)
  const [pendingFilm, setPendingFilm] = useState<number | null>(null)
  const [embedFailed, setEmbedFailed] = useState(false)
  const seated = useSeat((s) => s.seated)
  const chooser = useSeat((s) => s.chooser)
  const seatId = useSeat((s) => s.seat)
  const [inside, setInside] = useState(false)
  const [thumbnails,setThumbnails]=useState<(HTMLImageElement|null)[]>([])
  useEffect(()=>{
    if(!inside || thumbnails.length)return
    let disposed=false
    const images=PROJECT_FILMS.map((entry,i)=>{
      const image=new Image()
      image.onload=()=>{if(!disposed)setThumbnails(current=>[...current])}
      image.src=entry.poster || `./portfolio/films/thumbs/film-${i-2}.jpg`
      return image
    })
    setThumbnails(images)
    return ()=>{disposed=true;for(const image of images)image.onload=null}
  },[inside])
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
  useEffect(() => { if (realityPhase !== 'idle') {setProjectFilm(null);setPendingFilm(null)} }, [realityPhase])
  // A film that cannot be played must not leave the room dark and silent: drop
  // it and let the screen fall back to the list, with the reason said out loud.
  const showList = useCallback(() => {
    setEmbedFailed(false)
    setProjectFilm(null)
    setPendingFilm(null)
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
  // room light during HEX. The full 1024x450 screen stays intact, unchanged.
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
  const st = useRef({ lastDraw: 0, lastAvg: 0, screenKey: '' }).current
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
    drawPickList(screenTex.ctx, {t:0,aimRow:-1,rows:PROJECT_FILMS.map(f=>f.label),headline:cinemaLang('CHƯƠNG TRÌNH CHIẾU','SCREENING PROGRAMME')})
    screenTex.tex.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const advanceFilm = useCallback(() => {const i=projectFilm === null ? 0 : (projectFilm+1)%PROJECT_FILMS.length;setProjectFilm(PROJECT_FILMS[i].src?null:i);setPendingFilm(PROJECT_FILMS[i].src?i:null)}, [projectFilm])
  const pickFilm = useCallback((index: number) => {
    aimRow.current = -1
    useSeat.setState({ chooser: false })
    setEmbedFailed(false)
    setProjectFilm(PROJECT_FILMS[index].src?null:index)
    setPendingFilm(PROJECT_FILMS[index].src?index:null)
  }, [])
  const startFilm=useCallback(()=>{if(pendingFilm===null)return;audio.prepare();setProjectFilm(pendingFilm);setPendingFilm(null)},[pendingFilm])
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

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const cinemaDistance = Math.hypot(state.camera.position.x-ex.x,state.camera.position.z-ex.z)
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
    if ((projectFilm !== null || pendingFilm !== null) && cinemaDistance > 32) showList()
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
      near: cinemaDistance < CINEMA_READABLE_RANGE,
      sincePaint: t - st.lastDraw,
    })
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
      aimRow.current = row
    } else { aimRow.current = -1 }
    const screenKey = [plan.mode, projectFilm, aimRow.current, thumbnails.filter(i=>i?.complete).length, language].join(':')
    if (plan.redraw && screenKey !== st.screenKey) {
      st.screenKey = screenKey
      st.lastDraw = t
      const ctx = screenTex.ctx
      ctx.save()
      drawPickList(ctx, {
        t, aimRow:aimRow.current, rows:PROJECT_FILMS.map(f=>f.label), thumbs:thumbnails,
        headline: projectFilm !== null ? cinemaLang('ĐANG MỞ PHIM','OPENING FILM') :
          seatNow.seated && seatNow.chooser ? cinemaLang('CHỌN PHIM','CHOOSE A FILM') : cinemaLang('CHƯƠNG TRÌNH CHIẾU','SCREENING PROGRAMME'),
        footer: projectFilm !== null ? cinemaLang('BẤM MÀN HÌNH ĐỂ PHÁT / BẬT TIẾNG · ', 'TAP TO PLAY / UNMUTE · ') + PROJECT_FILMS[projectFilm].label :
          cinemaLang('NGẮM THẺ VÀ BẤM · PHÍM 1–8 · E / ESC ĐỨNG DẬY','AIM AND SELECT · KEYS 1–8 · E / ESC TO STAND'),
      })
      ctx.restore()
      screenTex.tex.needsUpdate = true
      // màu trung bình của phim -> ánh sáng phòng
      // A synchronous canvas readback caused multi-second main-thread stalls.
      // The cinema light contributes nothing useful during HEX or from far
      // away, so never read its pixels in those cases.
      const skipReadback = useReality.getState().phase !== 'idle' ||
        cinemaDistance > 24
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
    if (m && realityPhase === 'idle' && cinemaDistance < CINEMA_READABLE_RANGE) {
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
      <CinemaVideo index={pendingFilm ?? projectFilm} awaitPlay={pendingFilm!==null} onPlay={startFilm} onClose={showList} onNext={filmEnded} forceEmbed={embedFailed} />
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
        teaser={<CinemaExteriorBanner />}
        leftPreviews={[
          null,
          <CinemaExteriorBanner key="ripple-film" source="./portfolio/films/ripple-no-splashing-exterior.mp4" poster="./portfolio/films/ripple-no-splashing-exterior.jpg" name="cinema-ripple-exterior" />,
          <CinemaExteriorIntro key="cinema-intro" language={language} filmCount={PROJECT_FILMS.length} />,
        ]}
        rightPreviews={[
          <CinemaExteriorBanner key="que-screen-1" source="" poster="./assets/media/que-qua-quao/IMG_3862.PNG" name="cinema-que-screenshot-1" />,
          <CinemaExteriorBanner key="que-screen-2" source="" poster="./assets/media/que-qua-quao/IMG_3864.PNG" name="cinema-que-screenshot-2" />,
          <CinemaExteriorBanner key="que-film" source="./assets/media/que-qua-quao/que-qua-quao-web.mp4" poster="./assets/media/que-qua-quao/video-poster.jpg" name="cinema-que-video" />,
        ]}
        screenTex={screenTex.tex}
        beamGeo={beamGeo}
        beamMat={beamMat}
      />
      {(projectFilm !== null || pendingFilm !== null) && <group position={[2.85, .82, -5.48]}>
        <SpatialGlass width={2.48} height={.44} accent="#e5c68d" variant="cinema" opacity={.92} />
        <mesh position={[0, -.16, .016]} renderOrder={12}><planeGeometry args={[2.04, .009]} /><meshBasicMaterial color="#e5c68d" transparent opacity={.65} toneMapped={false} depthWrite={false} /></mesh>
        <Suspense fallback={null}><Text font={SPATIAL_FONT} letterSpacing={.09} position={[0,.01,.028]} fontSize={.125} color="#f5e3be">{cinemaLang('DANH SÁCH PHIM','FILM PROGRAMME')}</Text></Suspense>
        <Hit id="cinema-programme" label={cinemaLang('Danh sách phim','Film programme')} hint={cinemaLang('Chọn phim khác','Choose another film')} maxDist={30} size={[2.48,.44,.15]} position={[0,0,.1]} onClick={()=>{
          showList()
          if(useSeat.getState().seated && !useStore.getState().touch){
            try {void Promise.resolve(canvasRef.el?.requestPointerLock()).catch(()=>{})}catch{/* optional */}
          }
        }}/>
      </group>}
      <pointLight position={[0, 4.2, 0]} color="#ffb98a" intensity={projectFilm === null ? 22 : 0} distance={13} decay={2} />
      <pointLight ref={roomLight} position={[0, 2.8, -4.2]} color="#ffffff" intensity={projectFilm === null ? 55 : 0} distance={13} decay={2} />
      <pointLight position={[0, 4, 9]} color="#ff4d4d" intensity={90} distance={14} decay={2} />

      {seated && <group position={[0,.82,-5.46]}>
        {([
          {x:-2.9,label:cinemaLang('‹ GHẾ','‹ SEAT'),run:()=>seatSit((useSeat.getState().seat-1+SEATS.length)%SEATS.length)},
          {x:-1.35,label:cinemaLang('GHẾ ›','SEAT ›'),run:()=>seatSit((useSeat.getState().seat+1)%SEATS.length)},
          {x:.35,label:cinemaLang('ĐỨNG DẬY','STAND UP'),run:seatStand},
        ]).map((b,i)=><group key={i} position={[b.x,0,0]}>
          <SpatialGlass width={1.46} height={.44} accent="#e5c68d" variant="cinema" opacity={.9} />
          <mesh position={[0, -.16, .016]} renderOrder={12}><planeGeometry args={[1.08, .009]} /><meshBasicMaterial color="#e5c68d" transparent opacity={i===2?.8:.42} toneMapped={false} depthWrite={false} /></mesh>
          <Suspense fallback={null}><Text font={SPATIAL_FONT} letterSpacing={.09} position={[0,.01,.028]} fontSize={.125} color={i===2?'#fff6e3':'#e8d1a4'}>{b.label}</Text></Suspense>
          <Hit id={'cinema-seat-control-'+i} label={b.label} hint={i===2?'E / Esc':'[ / ]'} maxDist={30} size={[1.46,.44,.15]} position={[0,0,.1]} onClick={b.run}/>
        </group>)}
      </group>}
      {/* Every cushion is a seat: the eye goes where the visitor aimed, not to
          one remembered chair in the bank. */}
      {SEATS.filter(seat=>!seated||seat.id!==seatId).map((seat) => (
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
        priority={5}
        label="Mini Cinema · Màn hình"
        hint={seated && chooser ? cinemaLang('Chiếu dòng đang ngắm','Watch the selected film') : cinemaLang('Chọn phim','Choose film')}
        panel="cinema"
        maxDist={40}
        size={[8.4, 3.8, 0.3]}
        position={[0, 2.95, -5.8]}
        onClick={() => {
          if(pendingFilm!==null){startFilm();return}
          const seat = useSeat.getState()
          const action=projectorAction(projectFilm,seat.seated,seat.chooser,aimRow.current)
          if(action==='pick')pickFilm(aimRow.current)
          else if(action==='sit')seatSit(DEFAULT_SEAT)
          else if(action==='programme')showList()
          else if(action==='resume')window.dispatchEvent(new Event('orbita-cinema-resume'))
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

