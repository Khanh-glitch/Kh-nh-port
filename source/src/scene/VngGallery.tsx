import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react'
import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PadRing } from './common'
import { Hit } from './Hit'
import { Label, SPATIAL_FONT } from './Label'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { addCollider, player } from '../world'
import { toast, useStore } from '../store'

import { createVngMonument } from '../vng/models/vngLogo'
import { createProjectorSystem } from '../vng/models/projector'
import { createStuffCollection } from '../vng/models/stuffCollection'
import { createDeskSurfaceTexture, drawPhotoOnSlideCanvas } from '../vng/textures'
import { PROJECTOR_SLIDES, VNG_PHOTO_FILES, type ProjectorSlideId } from '../vng/types'

/** Right flank of Colossus, outside Ragnarok's summon beam and its footprint.
 * The front of the studio faces southwest, toward visitors walking north
 * from the central Orb. All positions below are in ORBITA's metre grid.
 * Colossus (0,-41), Ragnarok emitter (+8.5,-34.2), VNG gallery (+20,-40).
 */
export const VNG_GALLERY_POSITION = [20, 1.68, -40] as const
export const VNG_GALLERY_YAW = -0.68

function MiniConsoleButton({ x, text, color, onClick }: { x: number; text: string; color: string; onClick: () => void }) {
  const buttonGeometry = useMemo(() => new RoundedBoxGeometry(1.24, 0.18, 0.74, 4, 0.08), [])
  useEffect(() => () => buttonGeometry.dispose(), [buttonGeometry])
  return <group position={[x, 0.55, 3.63]}>
    <mesh geometry={buttonGeometry} castShadow>
      <meshStandardMaterial color="#171d27" metalness={0.72} roughness={0.3} emissive={color} emissiveIntensity={0.09} />
    </mesh>
    <mesh position={[0, 0.106, 0]}><boxGeometry args={[1.08, 0.025, 0.43]} /><meshBasicMaterial color={color} /></mesh>
    <Suspense fallback={null}><Text font={SPATIAL_FONT} position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.22} color="#071421">{text === 'PREV' ? '‹ TRƯỚC' : 'TIẾP ›'}</Text></Suspense>
    <Hit id={`vng-control-${text.toLowerCase()}`} label={`VNG · ${text === 'PREV' ? 'Slide trước' : 'Slide tiếp theo'}`}
      hint="Nhấn để chuyển thành quả trưng bày" maxDist={9} onClick={onClick}
      size={[1.28, 0.42, 0.85]} position={[0, 0.07, 0]} />
  </group>
}

function disposeGroup(group: THREE.Object3D) {
  const geo = new Set<THREE.BufferGeometry>()
  const mats = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  group.traverse(o => {
    const mesh = o as THREE.Mesh
    if (mesh.geometry) geo.add(mesh.geometry)
    if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => mats.add(m))
  })
  mats.forEach(mat => {
    const record = mat as unknown as Record<string, unknown>
    for (const v of Object.values(record)) if (v instanceof THREE.Texture) textures.add(v)
    // Shader materials store textures in uniforms rather than direct slots.
    const uniforms = (mat as THREE.ShaderMaterial).uniforms
    if (uniforms) Object.values(uniforms).forEach(({ value }) => { if (value instanceof THREE.Texture) textures.add(value) })
    mat.dispose()
  })
  textures.forEach(t => t.dispose())
  geo.forEach(g => g.dispose())
}

export function VngGallery() {
  // Reuse the actual Three.js geometry/art from the user's ZIP, but share the
  // parent ORBITA Canvas/renderer and R3F frame loop. No nested renderer.
  const assets = useMemo(() => {
    const monument = createVngMonument()
    monument.group.position.set(0, 0, -1.55)
    const projection = createProjectorSystem()
    const collection = createStuffCollection()
    const desk = new THREE.Group()
    const deskTexture = createDeskSurfaceTexture()
    const deskMat = new THREE.MeshStandardMaterial({ map: deskTexture, roughness: 0.42, metalness: 0.18 })
    const sideMat = new THREE.MeshStandardMaterial({ color: '#171c29', roughness: 0.35, metalness: 0.64 })
    const slab = new THREE.Mesh(new RoundedBoxGeometry(11.8, 0.24, 6.8, 4, 0.045), [sideMat, sideMat, deskMat, sideMat, sideMat, sideMat])
    slab.position.set(0, -0.12, 0)
    slab.receiveShadow = true
    slab.castShadow = true
    desk.add(slab)
    const trim = new THREE.Mesh(new RoundedBoxGeometry(11.84, 0.032, 6.84, 4, 0.014), new THREE.MeshStandardMaterial({ color: '#e65a26', metalness: 0.85, roughness: 0.22 }))
    trim.position.y = -0.25
    desk.add(trim)
    for (const x of [-4.9, 4.9]) {
      for (const z of [-2.5, 2.5]) {
        const leg = new THREE.Mesh(new RoundedBoxGeometry(0.18, 1.45, 0.18, 3, 0.03), sideMat)
        leg.position.set(x, -0.95, z)
        desk.add(leg)
      }
      const crossrail = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.12, 5.1, 3, 0.02), sideMat)
      crossrail.position.set(x, -1.52, 0)
      desk.add(crossrail)
    }
    return { monument, projection, collection, desk }
  }, [])
  // Filename-labelled "carousel picture sub" belongs to the existing small
  // ultrawide, NOT the projector. The main projector uses the owner-supplied clip on near gaze.
  const secondary = useRef({ index: -1, since: 0, advance: (_t: number) => {} })
  useEffect(() => {
    const files = ["IMJ_1207.JPG", "IMJ_1899.JPG", "IMJ_2384.jpg", "IMJ_3619.jpg", "IMJ_3882.jpg", "KHOI0179.jpg", "KHOI0181.jpg", "KHOI0345.jpg", "KHOI0373.jpg", "KHOI0665.jpg", "KHOI1549.jpg", "KHOI1551.jpg"]
    let display: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> | null = null
    assets.collection.group.traverse(obj => {
      const mesh = obj as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
      if (mesh.isMesh && mesh.userData.itemId === 'ultrawide-monitor' && mesh.geometry.type === 'PlaneGeometry') display = mesh
    })
    if (!display) return
    const material = (display as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>).material
    const previous = { map: material.map, emissiveMap: material.emissiveMap }
    const canvas = document.createElement('canvas'); canvas.width = 1808; canvas.height = 720
    const context = canvas.getContext('2d')!
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
    let closed = false, image: HTMLImageElement | null = null, loading = false
    secondary.current.advance = (time: number) => {
      if (loading || (secondary.current.index >= 0 && time-secondary.current.since < 5.5)) return
      secondary.current.since = time; loading = true
      const index = (secondary.current.index+1)%files.length
      image = new Image(); image.decoding = 'async'
      image.onload = () => {
        if (closed || !image) return
        context.fillStyle = '#030609'; context.fillRect(0,0,1808,720)
        const fit = Math.min(1808/image.naturalWidth,720/image.naturalHeight)
        const w=image.naturalWidth*fit,h=image.naturalHeight*fit
        context.drawImage(image,(1808-w)/2,(720-h)/2,w,h)
        texture.needsUpdate=true; material.map=material.emissiveMap=texture; material.needsUpdate=true
        secondary.current.index=index; loading=false; image.onload=null; image=null
      }
      image.onerror=()=>{loading=false; image=null}
      image.src='./assets/media/vng-secondary/'+files[index]
    }
    return () => {
      closed=true; secondary.current.advance=()=>{}
      if(image){image.onload=image.onerror=null;image.removeAttribute('src')}
      material.map=previous.map;material.emissiveMap=previous.emissiveMap;material.needsUpdate=true;texture.dispose()
    }
  }, [assets])
  const slide = useRef<ProjectorSlideId>(0)
  const lastAdvanceRef = useRef(0)
  const slideCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1280
    c.height = 720
    return c
  }, [])
  const slideTex = useMemo(() => {
    const tex = new THREE.CanvasTexture(slideCanvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }, [slideCanvas])
  const imgCache = useMemo(() => new Map<number, HTMLImageElement>(), [])
  const inFlight = useMemo(() => new Map<number, HTMLImageElement>(), [])

  const drawSlideIfReady = useCallback((idx: number, img: HTMLImageElement) => {
    if (slide.current !== idx) return
    drawPhotoOnSlideCanvas(slideCanvas, img, idx, VNG_PHOTO_FILES.length)
    slideTex.needsUpdate = true
    assets.projection.setPhotoTexture(slideTex, idx)
  }, [assets, slideCanvas, slideTex])

  const loadPhoto = useCallback((idx: number, paintWhenReady: boolean) => {
    const total = VNG_PHOTO_FILES.length
    const norm = ((idx % total) + total) % total
    const cached = imgCache.get(norm)
    if (cached && cached.complete && cached.naturalWidth > 0) {
      if (paintWhenReady) drawSlideIfReady(norm, cached)
      return
    }
    if (inFlight.has(norm)) return
    // Bound decoded-photo residency and outstanding requests; preserve original pixels.
    if(inFlight.size>=4){
      if(!paintWhenReady)return
      const stale=[...inFlight.keys()].find(k=>k!==slide.current)
      if(stale!==undefined){const old=inFlight.get(stale)!;old.onload=null;old.onerror=null;old.removeAttribute('src');inFlight.delete(stale)}
    }
    const img = new Image()
    inFlight.set(norm,img)
    img.decoding = 'async'
    img.onload = () => {
      inFlight.delete(norm)
      imgCache.delete(norm)
      imgCache.set(norm, img)
      while(imgCache.size>5){
        const oldest=[...imgCache.keys()].find(k=>k!==slide.current)
        if(oldest===undefined)break
        imgCache.delete(oldest)
      }
      if (paintWhenReady || slide.current === norm) drawSlideIfReady(norm, img)
    }
    img.onerror = () => {
      inFlight.delete(norm)
    }
    img.src = `./portfolio/vng/${VNG_PHOTO_FILES[norm]}`
  }, [drawSlideIfReady, imgCache, inFlight])

  // Slide 0 sits on photoScreen (kept for the media contract), while all
  // 177 Drive photos render aspect-ratio-preserved onto the shared 16:9 canvas.
  const photoScreen = useMemo(() => {
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(2.78, 1.56),
      new THREE.MeshBasicMaterial({ map: slideTex, toneMapped: false }))
    photo.position.set(0, 1.48, 0.04)
    return photo
  }, [slideTex])
  useEffect(() => {
    assets.projection.screenGroup.add(photoScreen)
    loadPhoto(0, true)
    loadPhoto(1, false)
    loadPhoto(2, false)
    return () => {
      photoScreen.removeFromParent()
      photoScreen.geometry.dispose()
      ;(photoScreen.material as THREE.Material).dispose()
      slideTex.dispose()
      imgCache.clear()
      inFlight.forEach(img=>{img.onload=null;img.onerror=null;img.removeAttribute('src')})
      inFlight.clear()
    }
  }, [assets, imgCache, inFlight, loadPhoto, photoScreen, slideTex])

  const footage = useRef<{video:HTMLVideoElement; mesh:THREE.Mesh; eligible:boolean; attempted:boolean; play:()=>void} | null>(null)
  const gazeVectors = useMemo(() => ({target:new THREE.Vector3(),dir:new THREE.Vector3(),to:new THREE.Vector3(),normal:new THREE.Vector3()}), [])
  useEffect(() => {
    const video=document.createElement('video')
    video.dataset.vngMain='true';video.hidden=true;video.playsInline=true;video.loop=true;video.preload='none'
    video.muted=false;video.volume=.5
    document.body.appendChild(video)
    const texture=new THREE.VideoTexture(video);texture.colorSpace=THREE.SRGBColorSpace
    texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.78,1.56),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}))
    mesh.name='vng-main-footage';mesh.position.set(0,1.48,.048);mesh.visible=false
    assets.projection.screenGroup.add(mesh)
    let disposed=false
    const state={video,mesh,eligible:false,attempted:false,play:()=>{
      if(disposed||!state.eligible||document.hidden)return
      state.attempted=true
      video.muted=useStore.getState().muted
      void video.play().catch(error=>{
        if(disposed||!state.eligible)return
        if(error?.name==='NotAllowedError')toast('VNG · Trình duyệt chặn tự phát có tiếng. Nhấn E khi nhìn màn để phát.')
        else if(error?.name!=='AbortError')toast('VNG · Chưa tải được clip. Có thể xem ảnh tư liệu bằng nút TRƯỚC / TIẾP.')
      })
    }}
    footage.current=state
    const gesture=()=>{if(state.eligible&&video.paused)state.play()}
    const visibility=()=>{if(document.hidden){video.pause();state.attempted=false}}
    window.addEventListener('pointerdown',gesture);window.addEventListener('keydown',gesture)
    document.addEventListener('visibilitychange',visibility)
    return()=>{disposed=true;footage.current=null;window.removeEventListener('pointerdown',gesture);window.removeEventListener('keydown',gesture);document.removeEventListener('visibilitychange',visibility);video.pause();video.removeAttribute('src');video.load();video.remove();mesh.removeFromParent();mesh.geometry.dispose();(mesh.material as THREE.Material).dispose();texture.dispose()}
  },[assets])

  // Prevent walking through the substantial tabletop while leaving the open
  // approach between Robot console, Ragnarok and the VNG booth unobstructed.
  useEffect(() => {
    const remove = addCollider({ type: 'box', x: VNG_GALLERY_POSITION[0], z: VNG_GALLERY_POSITION[2],
      hw: 5.95, hd: 3.38, rot: VNG_GALLERY_YAW })
    return () => { remove(); disposeGroup(assets.monument.group); disposeGroup(assets.projection.group);
      disposeGroup(assets.collection.group); disposeGroup(assets.desk) }
  }, [assets])

  const showSlide = useCallback((nextIdx: number, announce: boolean) => {
    const count = VNG_PHOTO_FILES.length
    const idx = ((nextIdx % count) + count) % count
    slide.current = idx as ProjectorSlideId
    assets.projection.setPowered(true)
    const cached = imgCache.get(idx)
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawPhotoOnSlideCanvas(slideCanvas, cached, idx, count)
      slideTex.needsUpdate = true
      assets.projection.setPhotoTexture(slideTex, slide.current)
    } else {
      assets.projection.setPhotoTexture(null, slide.current)
      loadPhoto(idx, true)
    }
    loadPhoto(idx + 1, false)
    loadPhoto(idx + 2, false)
    loadPhoto(idx - 1, false)
    photoScreen.visible = slide.current === 0
    if (announce) toast(`Prompt To Play · ${PROJECTOR_SLIDES[slide.current].title}`)
  }, [assets, imgCache, loadPhoto, photoScreen, slideCanvas, slideTex])

  const changeSlide = (step: number, announce = true) => {
    lastAdvanceRef.current = -1
    showSlide(slide.current + step, announce)
  }
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    // These update routines originate in the uploaded studio source.
    assets.monument.update(t, true, true)
    assets.projection.update(t)
    // Only animate small studio props while the visitor is nearby; the
    // meshes remain available to the scene / UEH reality rewrite.
    const dist = Math.hypot(player.pos.x - 20, player.pos.z + 40)
    const media=footage.current
    if(media){
      const {target,dir,to,normal}=gazeVectors
      media.mesh.getWorldPosition(target);camera.getWorldDirection(dir)
      to.copy(target).sub(camera.position)
      normal.set(0,0,1).transformDirection(media.mesh.matrixWorld)
      const distance=to.length()
      const facing=to.normalize().dot(dir)>(media.eligible?.91:.95)
      const front=normal.dot(to)<-.1
      let exposed=true
      for(let parent=media.mesh.parent;parent;parent=parent.parent){if(!parent.visible){exposed=false;break}}
      const app=useStore.getState()
      const eligible=distance<(media.eligible?20:18)&&facing&&front&&exposed&&!document.hidden&&app.phase==='playing'&&!app.paused&&!app.panel
      if(distance<28&&!media.video.getAttribute('src')){media.video.preload='metadata';media.video.src='./assets/media/vng-main/vng-main-v1.mp4'}
      media.eligible=eligible
      media.video.muted=useStore.getState().muted
      media.video.volume=.5
      if(eligible&&!media.attempted)media.play()
      if(!eligible){if(!media.video.paused)media.video.pause();media.attempted=false}
      media.mesh.visible=eligible&&media.video.readyState>=2&&!media.video.paused
    }
    if (dist < 35) {
      secondary.current.advance(t)
      assets.collection.update(t)
      if (footage.current?.eligible) return
      if (lastAdvanceRef.current < 0) lastAdvanceRef.current = t
      else if (t - lastAdvanceRef.current >= 4.5) {
        lastAdvanceRef.current = t
        showSlide(slide.current + 1, false)
      }
    }
  })

  return <group position={VNG_GALLERY_POSITION as unknown as [number, number, number]} rotation={[0, VNG_GALLERY_YAW, 0]}
    name="vng-work-gallery">
    <group position={[0, -1.68, 0]}>
      <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[6.75, 64]} />
        <meshStandardMaterial color="#0b111c" roughness={0.6} metalness={0.34} />
      </mesh>
      <PadRing radius={6.48} color="#e65a26" intensity={1.65} />
    </group>
    <primitive object={assets.desk} />
    <primitive object={assets.monument.group} />
    <Hit id="vng-project-link" label="VNG Studio · Trình chiếu" hint="Xem hồ sơ bài dự thi" maxDist={16}
      size={[3.3, 2.3, 1.2]} position={[0, 1.7, -1.55]} onClick={() => changeSlide(1)} />
    <primitive object={assets.projection.group} />
    <primitive object={assets.collection.group} />
    <pointLight position={[0, 3.8, 2.4]} color="#ff9655" intensity={12} distance={12} decay={2} />
    <pointLight position={[3.5, 4.1, -2]} color="#8fb8ff" intensity={8} distance={11} decay={2} />
    <Label title="VNG Studio" sub="Prompt To Play · Game Jam" color="#e65a26"
      position={[0, 6.0, 0]} scale={0.9} fadeNear={4} fadeFar={60} />
    <MiniConsoleButton x={-0.78} color="#e65a26" text="PREV" onClick={() => changeSlide(-1)} />
    <MiniConsoleButton x={0.78} color="#38bdf8" text="NEXT" onClick={() => changeSlide(1)} />
    <Hit id="vng-screen-next" label="VNG · Màn trình chiếu" hint="Bấm để chuyển trang"
      maxDist={14} onClick={() => changeSlide(1)}
      size={[2.9, 1.8, 0.25]} position={[3.45, 1.5, -0.65]} rotation={[0, -1.32, 0]} />
  </group>
}
