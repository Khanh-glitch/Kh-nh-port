import { Suspense, useEffect, useRef } from 'react'
import { PanelText } from '../PanelText'
import { SPATIAL_FONT } from '../Label'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useReality } from '../../reality/state'

const SOURCE = './portfolio/films/splashbass-exterior.mp4'
const POSTER = './portfolio/films/splashbass-exterior.jpg'
const PANEL_W = 1
const PANEL_H = 1.5
const RANGE = 24

/** Native left lightbox, facing out from the cinema (local +Z). */
export function CinemaExteriorBanner({source=SOURCE,poster:posterSource=POSTER,name='cinema-splashbass-exterior-banner'}:{source?:string;poster?:string;name?:string}={}) {
  const anchor = useRef<THREE.Group>(null)
  const matte = useRef<THREE.Mesh>(null)
  const screen = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null)
  const refresh = useRef<((camera: THREE.Camera) => void) | null>(null)
  const lastChecked = useRef(-Infinity)

  useEffect(() => {
    const video = document.createElement('video')
    video.muted = video.defaultMuted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'none'
    const videoTexture = new THREE.VideoTexture(video)
    videoTexture.colorSpace = THREE.SRGBColorSpace

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const center = new THREE.Vector3()
    const localCamera = new THREE.Vector3()
    const viewProjection = new THREE.Matrix4()
    const frustum = new THREE.Frustum()
    const face = new THREE.Sphere(center, Math.hypot(PANEL_W, PANEL_H) / 2)
    let poster: THREE.Texture | null = null
    let image: HTMLImageElement | null = null
    let closed = false
    let videoReady = false
    let videoFailed = false
    let eligible = false
    let attempted = false

    function paint() {
      const mesh = screen.current
      if (!mesh) return
      const moving = videoReady && !videoFailed && !motion.matches
      const texture = moving ? videoTexture : poster
      mesh.visible = texture !== null
      if (matte.current) matte.current.visible = mesh.visible
      if (!texture) return // keep the lightbox's native backing while fetching
      const w = moving ? video.videoWidth : image?.naturalWidth
      const h = moving ? video.videoHeight : image?.naturalHeight
      if (!w || !h) return
      const scale = Math.min(PANEL_W / w, PANEL_H / h)
      mesh.scale.set(w * scale, h * scale, 1)
      if (mesh.material.map !== texture) {
        mesh.material.map = texture
        mesh.material.needsUpdate = true
      }
    }

    function stop() {
      eligible = false
      attempted = false
      if (!video.paused) video.pause()
    }

    function play() {
      if (!source || !eligible || attempted || videoFailed) return
      attempted = true
      if (!video.getAttribute('src')) video.src = source
      void video.play().catch(() => { /* keep the poster if autoplay is blocked */ })
    }

    function frameReady() {
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) return
      videoReady = true
      paint()
    }

    function mediaFailed() {
      videoFailed = true
      videoReady = false
      stop()
      paint()
    }

    function onPosterReady() {
      if (closed || !image) return
      poster = new THREE.Texture(image)
      poster.colorSpace = THREE.SRGBColorSpace
      poster.needsUpdate = true
      paint()
    }

    function visibilityChanged() {
      if (document.hidden || motion.matches) stop()
      paint()
    }

    function retryFromGesture() {
      if (!eligible || videoFailed || !video.paused || document.hidden || motion.matches) return
      attempted = false
      play()
    }

    refresh.current = (camera) => {
      const panel = anchor.current
      if (!panel || document.hidden || useReality.getState().phase !== 'idle') { stop(); return }
      panel.worldToLocal(localCamera.setFromMatrixPosition(camera.matrixWorld))
      const inFront = localCamera.z > 0.25 && localCamera.lengthSq() < RANGE * RANGE
      if (!inFront) { stop(); return }
      panel.getWorldPosition(center)
      frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      if (!frustum.intersectsSphere(face)) { stop(); return }

      if (!image) {
        image = new Image()
        image.onload = onPosterReady
        image.src = posterSource
      }
      if (motion.matches) { stop(); return }
      eligible = true
      play()
    }

    video.addEventListener('loadeddata', frameReady)
    video.addEventListener('playing', frameReady)
    video.addEventListener('error', mediaFailed)
    document.addEventListener('visibilitychange', visibilityChanged)
    motion.addEventListener('change', visibilityChanged)
    window.addEventListener('pointerdown', retryFromGesture, { passive: true })
    return () => {
      closed = true
      refresh.current = null
      video.removeEventListener('loadeddata', frameReady)
      video.removeEventListener('playing', frameReady)
      video.removeEventListener('error', mediaFailed)
      document.removeEventListener('visibilitychange', visibilityChanged)
      motion.removeEventListener('change', visibilityChanged)
      window.removeEventListener('pointerdown', retryFromGesture)
      if (image) image.onload = null
      stop()
      video.removeAttribute('src')
      video.load()
      videoTexture.dispose()
      poster?.dispose()
      const mesh = screen.current
      if (matte.current) matte.current.visible = false
      if (mesh) {
        mesh.visible = false
        mesh.material.map = null
        mesh.material.needsUpdate = true
      }
    }
  }, [source, posterSource])

  useFrame(({ camera, clock }) => {
    if (clock.elapsedTime - lastChecked.current < 0.2) return
    lastChecked.current = clock.elapsedTime
    refresh.current?.(camera)
  })

  return (
    <group ref={anchor} position={[0, 0, 0.06]}>
      <mesh ref={matte} position={[0, 0, -0.002]} visible={false}>
        <planeGeometry args={[PANEL_W, PANEL_H]} />
        <meshBasicMaterial color="#0a1016" toneMapped={false} />
      </mesh>
      <mesh ref={screen} name={name} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>
    </group>
  )
}


/** A quiet brass-and-ink programme card, inside the original third lightbox.
 * Copy describes the actual eight-film programme, not the exterior ad previews.
 * SDF lettering stays sharp in world space; no DOM overlay or per-frame canvas.
 */
export function CinemaExteriorIntro({language, filmCount}: {language:string;filmCount:number}) {
  const t = (vi:string,en:string) => language === 'en' ? en : vi
  const rows = [
    [t('TRAILER GAME','GAME TRAILERS'), 'Heroes Assemble · SCAMMAZE'],
    [t('PHIM NGẮN & ÂM NHẠC','SHORTS & MUSIC'), t('Chuyện ngắn · Khám phá âm nhạc · Phim dự án','Short stories · Music discovery · Project films')],
    [t('HÀNH TRÌNH & XÃ HỘI','JOURNEYS & SOCIETY'), t('Du lịch · Kể chuyện · Thử nghiệm xã hội','Travel · Storytelling · Social experiments')],
  ]
  const text = {font:SPATIAL_FONT, color:'#f2e4c9', outlineWidth:0, anchorX:'left' as const, textAlign:'left' as const}
  return <group name="cinema-exterior-intro" position={[0,0,.035]}>
    <mesh><planeGeometry args={[1,1.5]} /><meshBasicMaterial color="#08151c" toneMapped={false} /></mesh>
    <mesh position={[-.454,0,.002]}><planeGeometry args={[.008,1.34]} /><meshBasicMaterial color="#c89c60" toneMapped={false} /></mesh>
    <Suspense fallback={null}>
      <PanelText {...text} name="cinema-intro-copy" position={[-.39,.642,.006]} width={.8} height={.07} fontSize={.035} color="#c89c60" letterSpacing={.08}>MENNIVERSE / PICTURE HOUSE</PanelText>
      <PanelText {...text} name="cinema-intro-copy" position={[-.395,.48,.006]} width={.8} height={.18} fontSize={.138}>CINEMA</PanelText>
      <PanelText {...text} name="cinema-intro-copy" position={[-.39,.30,.006]} width={.78} height={.14} fontSize={.064}>{t('Những câu chuyện,\nqua từng khung hình.','Stories,\none frame at a time.')}</PanelText>
      {rows.map(([title,detail],i)=><group key={i} position={[0,.065-i*.215,0]}>
        <PanelText {...text} name="cinema-intro-copy" position={[-.39,0,.006]} width={.075} height={.07} fontSize={.037} color="#c89c60">{String(i+1).padStart(2,'0')}</PanelText>
        <PanelText {...text} name="cinema-intro-copy" position={[-.275,.005,.006]} width={.67} height={.075} fontSize={.05}>{title}</PanelText>
        <PanelText {...text} name="cinema-intro-copy" position={[-.275,-.083,.006]} width={.66} height={.095} fontSize={.039} color="#afc2c8">{detail}</PanelText>
      </group>)}
      <PanelText {...text} name="cinema-intro-copy" position={[-.39,-.62,.006]} width={.8} height={.105} fontSize={.044} color="#e5bd80">{t(`${filmCount} PHIM · VÀO RẠP, CHỌN GHẾ`,`${filmCount} FILMS · COME IN, TAKE A SEAT`)}</PanelText>
    </Suspense>
    {[.19,-.535].map(y=><mesh key={y} position={[0,y,.003]}><planeGeometry args={[.79,.003]} /><meshBasicMaterial color="#806643" toneMapped={false} /></mesh>)}
  </group>
}
