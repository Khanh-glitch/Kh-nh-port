import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { openExternal } from '../layout'
import { PERFORMANCE_PHOTOS, photoAllowed, type Photo } from '../stage/shows'
import { PROGRESS_PER_WHEEL, useOrbVisit } from './orbVisit'

/**
 * Không gian của Performance Gallery.
 *
 * Hình không gian lấy từ bản thiết kế chủ dự án gửi (SpatialStageCanvas): một
 * hành lang tối chạy theo trục Z, các tấm ảnh nổi xếp lệch nhau, một lớp khí
 * quyển phía sau và bụi sáng trôi. Ba thứ đổi theo yêu cầu:
 *
 *   1. Ảnh vòng quanh quả cầu đã bỏ; quả cầu đứng ở đầu hành lang, còn ảnh là
 *      ảnh biểu diễn của chính chủ portfolio, đặt trong các tấm nổi.
 *   2. Màu lấy từ `look` của show đang chạy trong `stage/shows.ts`.
 *   3. Ảnh lấy từ `PERFORMANCE_PHOTOS` — ảnh của chủ portfolio, không phải ảnh
 *      báo chí / khung hình video của sân khấu chính.
 *
 * Tấm ảnh là chỗ đặt ảnh: show chưa có ảnh được phép hiển thị thì khung vẫn
 * đứng đó, chỉ trống.
 *
 * Hành lang không nhìn thấy từ ngoài: nó chỉ được dựng khi khách đã bấm `E` ở
 * quả cầu, và khi ở trong thì cuộn/vuốt là đi dọc hành lang, `E` lần nữa là
 * lùi ra bằng một chuyển động. Luật phím nằm ở `./orbVisit`.
 */

// Một gallery vuốt: mỗi tấm là một điểm dừng, và tấm ở điểm dừng choán khung.
const PANEL_W = 7.2
const PANEL_H = 4.6
const PANEL_Y = 2.45
const PANEL_GAP = 7.4
const FIRST_PANEL = 6.4
const MAX_PANELS = 8
const DUST = 220

// Đứng cách tấm một quãng ngắn: đủ xa để thấy cả khung, đủ gần để nó choán mắt.
const VISIT_EYE = 2.1
const VISIT_STAND = 5.4
// Cửa của gallery: camera bắt đầu từ đây rồi lao vào, thay vì bay xuyên từ đảo.
const VISIT_MOUTH = 10.5
const VISIT_ENTER_SECONDS = 1.35
const VISIT_FOV = 14
const VISIT_SETTLE = 6.5

/** Vị trí đứng trước tấm thứ `index` (toạ độ z trong hệ của gallery). */
const stopZ = (index: number) => -(FIRST_PANEL + index * PANEL_GAP) + VISIT_STAND
const VISIT_LEAVE_SECONDS = 0.9

// Gallery là **không gian riêng**: nó có gốc toạ độ của chính nó, không đặt ở
// quả cầu, không xoay theo đảo. Trong lúc ở trong, mọi thứ khác của cảnh bị ẩn
// đi, nên không có mảnh nào của đảo lọt vào khung.

const FALLBACK_ACCENT = '#b66bff'

/**
 * Màu của một tấm ảnh.
 *
 * Chủ dự án: "mỗi ảnh là từng ảnh sự kiện rồi đổi màu theo ảnh luôn". Nên màu
 * nhấn của cả hành lang đọc từ chính tấm ảnh đang ở trước mắt: vẽ ảnh xuống một
 * bản 16×16, lấy trung bình, rồi giữ nguyên sắc độ nhưng kéo đủ sáng để làm
 * màu phát sáng. Ảnh sân khấu thường tối; lấy trung bình trần sẽ ra màu bùn.
 */
function accentFromTexture(texture: THREE.Texture): THREE.Color | null {
  const image = texture.image as CanvasImageSource | undefined
  if (!image || typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  try {
    ctx.drawImage(image, 0, 0, 16, 16)
  } catch {
    return null
  }
  const { data } = ctx.getImageData(0, 0, 16, 16)
  let r = 0
  let g = 0
  let b = 0
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
  }
  const n = data.length / 4
  const color = new THREE.Color(r / n / 255, g / n / 255, b / n / 255)
  const hsl = { h: 0, s: 0, l: 0 }
  color.getHSL(hsl)
  color.setHSL(
    hsl.h,
    Math.min(1, Math.max(0.55, hsl.s)),
    Math.min(0.72, Math.max(0.42, hsl.l + 0.2)),
  )
  return color
}

// một vector dùng lại: vòng lặp khung hình không được cấp phát mỗi nhịp
const tmpV = new THREE.Vector3()

/**
 * Ảnh của gallery.
 *
 * Là ảnh biểu diễn của chính chủ portfolio (`PERFORMANCE_PHOTOS`), đã lọc theo
 * MEDIA_POLICY — không phải `photos` của show: đó là tư liệu báo chí và khung
 * hình video của sân khấu chính, đúng cho trang của show, sai cho gallery này.
 * Màu thì đọc từ chính tấm ảnh đang ở trước mắt (`accentFromTexture`).
 */
export function panelsFor(): Photo[] {
  return PERFORMANCE_PHOTOS.filter(photoAllowed).slice(0, MAX_PANELS)
}

const PANEL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;
  uniform float uTime;
  uniform float uFocus;
  void main(){
    vUv = uv;
    vec3 pos = position;
    // Trong không gian đi bộ, khoảng cách là tín hiệu chạm: tấm gần khách thì
    // phồng nhẹ lên, không cần con trỏ.
    float breath = sin(uv.x * 3.14159 + uTime * 0.6) * 0.035 * uFocus;
    pos.z += breath;
    vElevation = breath;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const PANEL_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;
  uniform sampler2D uTexture;
  uniform vec2 uTextureSize;
  uniform vec2 uPlaneSize;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFocus;
  uniform float uHasTexture;
  uniform vec3 uAccent;

  vec2 coverUv(vec2 uv, vec2 texSize, vec2 planeSize){
    float rs = planeSize.x / planeSize.y;
    float ri = texSize.x / max(texSize.y, 1.0);
    return rs < ri
      ? vec2(uv.x * (ri / rs) + (1.0 - ri / rs) * 0.5, uv.y)
      : vec2(uv.x, uv.y * (rs / ri) + (1.0 - rs / ri) * 0.5);
  }

  void main(){
    vec2 uv = coverUv(vUv, uTextureSize, uPlaneSize);
    vec3 color = texture2D(uTexture, clamp(uv, 0.001, 0.999)).rgb;
    if (uHasTexture < 0.5) {
      // Khung trống khi show chưa có ảnh được phép hiển thị.
      color = vec3(0.02, 0.02, 0.035) + step(0.5, fract(vUv.y * 26.0)) * 0.014;
    }
    color += vElevation * 0.6 * uAccent;
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, mix(0.42, 1.0, uFocus));
    float borderX = step(vUv.x, 0.004) + step(0.996, vUv.x);
    float borderY = step(vUv.y, 0.007) + step(0.993, vUv.y);
    float border = clamp(borderX + borderY, 0.0, 1.0);
    color = mix(color, uAccent, border * (0.35 + uFocus * 0.5));
    gl_FragColor = vec4(color, uOpacity);
  }
`

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BACKDROP_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uBackground;
  uniform vec3 uBlob1;
  uniform vec3 uBlob2;
  uniform vec3 uAccent;
  uniform float uTime;
  void main(){
    vec3 color = uBackground;
    float t = uTime * 0.25;
    vec2 c1 = vec2(0.5 + sin(t) * 0.16, 0.46 + cos(t * 0.8) * 0.12);
    vec2 c2 = vec2(0.34 + cos(t * 0.9) * 0.14, 0.58 + sin(t * 1.1) * 0.1);
    float b1 = smoothstep(0.80, 0.0, distance(vUv, c1));
    float b2 = smoothstep(0.72, 0.0, distance(vUv, c2));
    color = mix(color, uBlob1, b1 * 0.55);
    color = mix(color, uBlob2, b2 * 0.45);
    float horizon = smoothstep(0.5, 0.0, abs(vUv.y - 0.42));
    color += uAccent * horizon * 0.05;
    float vig = smoothstep(1.2, 0.2, length((vUv - 0.5) * vec2(1.3, 1.0)));
    color *= mix(0.5, 1.0, vig);
    gl_FragColor = vec4(color, 1.0);
  }
`

function Panel({
  index,
  photo,
  accent,
  onColor,
}: {
  index: number
  photo: Photo | null
  accent: THREE.Color
  onColor: (index: number, color: THREE.Color) => void
}) {
  const mesh = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.Mesh>(null)
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  const [size, setSize] = useState<[number, number]>([16, 9])
  const asked = useRef(false)

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTexture: { value: null as THREE.Texture | null },
          uTextureSize: { value: new THREE.Vector2(16, 9) },
          uPlaneSize: { value: new THREE.Vector2(PANEL_W, PANEL_H) },
          uTime: { value: 0 },
          uOpacity: { value: 0.94 },
          uFocus: { value: 0 },
          uHasTexture: { value: 0 },
          uAccent: { value: accent.clone() },
        },
        vertexShader: PANEL_VERTEX,
        fragmentShader: PANEL_FRAGMENT,
      }),
    // màu cập nhật qua uniform, không dựng lại material
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useEffect(() => {
    material.uniforms.uAccent.value.copy(accent)
  }, [material, accent])

  // Vào ra nhiều lần thì mỗi lần dựng lại tấm ảnh; không dọn là rò rỉ GPU.
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => texture?.dispose(), [texture])

  // Khung ôm đúng tỉ lệ tấm ảnh: ảnh dọc thì khung cao, ảnh ngang thì khung
  // rộng, vừa trong khung của bản thiết kế (PANEL_W × PANEL_H) — không cắt, không
  // kéo méo. Ảnh chưa tải xong thì giữ đúng khung thiết kế.
  const imageAspect = size[0] / size[1]
  const boxAspect = PANEL_W / PANEL_H
  const panelW = imageAspect >= boxAspect ? PANEL_W : PANEL_H * imageAspect
  const panelH = imageAspect >= boxAspect ? PANEL_W / imageAspect : PANEL_H

  useEffect(() => {
    material.uniforms.uPlaneSize.value.set(panelW, panelH)
  }, [material, panelW, panelH])

  useEffect(() => {
    material.uniforms.uTexture.value = texture
    material.uniforms.uHasTexture.value = texture ? 1 : 0
    if (texture) material.uniforms.uTextureSize.value.set(size[0], size[1])
  }, [material, texture, size])

  // Ảnh chỉ tải khi khách đã tới gần hành lang: đảo mount sau HX-9, ảnh ở đây
  // không được làm chậm khung hình đầu.
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    material.uniforms.uTime.value = t
    const m = mesh.current
    if (m) {
      const local = m.getWorldPosition(tmpV).distanceTo(state.camera.position)
      const focus = THREE.MathUtils.clamp(1 - (local - 3.4) / 9.5, 0, 1)
      const u = material.uniforms
      u.uFocus.value += (focus - u.uFocus.value) * Math.min(1, dt * 3)
      m.rotation.y = Math.sin(t * 0.35 + index) * 0.02
      u.uAccent.value.copy(accent)
      if (glow.current) {
        const gm = glow.current.material as THREE.MeshBasicMaterial
        gm.opacity = 0.04 + u.uFocus.value * 0.16
        gm.color.copy(accent)
      }
    }
    if (!photo || asked.current) return
    // Chỉ tải ảnh khi khách đã ở trong không gian này — không tải trước từ đảo.
    asked.current = true
    // Tấm 3D dùng bản thu nhỏ; bấm vào tấm vẫn mở tệp gốc (`photo.url`).
    new THREE.TextureLoader().load(
      photo.texture ?? photo.url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = 4
        const img = tex.image as { width?: number; height?: number } | undefined
        if (img?.width && img?.height) setSize([img.width, img.height])
        const shot = accentFromTexture(tex)
        if (shot) onColor(index, shot)
        setTexture(tex)
      },
      undefined,
      () => undefined,
    )
  })

  const z = -(FIRST_PANEL + index * PANEL_GAP)
  // Giữa khung: không lệch trái phải, không so le. Vuốt tới đâu thì tấm đó ở
  // ngay trước mắt, chiếm gần hết khung.
  const x = 0
  const y = PANEL_Y
  const scale = 1

  return (
    <group position={[x, y, z]}>
      <mesh ref={glow} position={[0, 0, -0.06]}>
        <planeGeometry args={[panelW * 1.12, panelH * 1.14]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh
        ref={mesh}
        material={material}
        scale={[scale, scale, 1]}
        onClick={(event) => {
          // Không có con trỏ ngắm của đảo ở đây: bấm thẳng vào tấm ảnh.
          event.stopPropagation()
          if (photo) openExternal(photo.url)
        }}
      >
        <planeGeometry args={[panelW, panelH, 48, 32]} />
      </mesh>
    </group>
  )
}

export function OrbSpace() {
  const mode = useOrbVisit((s) => s.mode)
  const progress = useOrbVisit((s) => s.progress)
  const target = useOrbVisit((s) => s.target)
  const move = useOrbVisit((s) => s.move)
  const settle = useOrbVisit((s) => s.settle)
  const snap = useOrbVisit((s) => s.snap)
  const finishLeave = useOrbVisit((s) => s.finishLeave)
  const photos = useMemo(() => panelsFor(), [])
  // Màu của không gian = màu của tấm ảnh đang ở trước mắt, không phải màu của
  // show. Tám tấm, tám sắc; đi tới đâu hành lang đổi tới đó.
  const accent = useMemo(() => new THREE.Color(FALLBACK_ACCENT), [])
  const [shots, setShots] = useState<(THREE.Color | null)[]>(() =>
    Array.from({ length: MAX_PANELS }, () => null),
  )
  const takeColor = useCallback((index: number, color: THREE.Color) => {
    setShots((prev) => {
      if (prev[index] === color) return prev
      const next = prev.slice()
      next[index] = color
      return next
    })
  }, [])
  const activeIndex = Math.min(MAX_PANELS - 1, Math.round(progress * (MAX_PANELS - 1)))
  const activeShot = shots[activeIndex] ?? null
  const backdrop = useRef<THREE.Mesh>(null)
  const dustRef = useRef<THREE.Points>(null)
  const root = useRef<THREE.Group>(null)
  // Cảnh này luôn là camera phối cảnh; kiểu của useThree() lại là hợp của cả hai.
  const { camera } = useThree() as { camera: THREE.PerspectiveCamera }
  const scene = useThree((s) => s.scene)
  const rig = useRef({
    captured: false,
    fromP: new THREE.Vector3(),
    fromQ: new THREE.Quaternion(),
    enterP: new THREE.Vector3(),
    entry: new THREE.Quaternion(),
    fov: 0,
    t: 0,
  })

  /**
   * Không gian riêng, không phải một góc của đảo.
   *
   * Vào trong là mọi thứ khác của cảnh — trời, đảo, các exhibit, cả mặt nước —
   * bị ẩn đi; nền cảnh đổi sang màu tối của gallery. Ra thì trả lại nguyên
   * trạng, từng đối tượng một, kể cả đối tượng vốn đã ẩn từ trước.
   */
  useEffect(() => {
    if (mode === 'out') return
    const saved: { object: THREE.Object3D; visible: boolean }[] = []
    for (const child of scene.children) {
      if (child === root.current) continue
      saved.push({ object: child, visible: child.visible })
      child.visible = false
    }
    const previousBackground = scene.background
    scene.background = new THREE.Color('#04040b')
    return () => {
      for (const entry of saved) entry.object.visible = entry.visible
      scene.background = previousBackground
    }
  }, [mode, scene])

  // Cuộn hoặc vuốt là đi. Bàn phím vẫn đi được bằng phím mũi tên, cho ai quen
  // như thế, nhưng đường chính là con lăn / ngón tay.
  useEffect(() => {
    if (mode !== 'in') return
    let idle = 0
    const rest = () => {
      window.clearTimeout(idle)
      idle = window.setTimeout(() => snap(), 160)
    }
    const wheel = (e: WheelEvent) => {
      move(e.deltaY * PROGRESS_PER_WHEEL)
      rest()
    }
    let lastY = 0
    const down = (e: TouchEvent) => {
      lastY = e.touches[0]?.clientY ?? 0
    }
    const drag = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? lastY
      // Vuốt tới (ngón đi lên) là đi vào.
      move((lastY - y) * 0.0022)
      lastY = y
      rest()
    }
    const up = () => rest()
    const key = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') move(0.03)
      if (e.code === 'ArrowDown' || e.code === 'KeyS') move(-0.03)
    }
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', drag, { passive: true })
    window.addEventListener('touchend', up, { passive: true })
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', drag)
      window.removeEventListener('touchend', up)
      window.clearTimeout(idle)
      window.removeEventListener('keydown', key)
    }
  }, [mode, move])

  // Camera do hành lang lái, không phải Player: Player đứng ngoài hoàn toàn khi
  // đang ở trong (xem `Player.tsx`).
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    // Camera bám theo ý người xem, không nhảy: một nấc vuốt là một đoạn trượt.
    if (mode === 'in') {
      const next = progress + (target - progress) * Math.min(1, dt * VISIT_SETTLE)
      if (Math.abs(next - progress) > 0.0002) settle(next)
    }
    const group = root.current
    if (mode === 'out' || !group) return
    const r = rig.current
    group.updateWorldMatrix(true, false)
    if (!r.captured) {
      r.captured = true
      // Giữ lại chỗ đứng trên đảo để lúc ra còn quay về đúng đó.
      r.fromP.copy(camera.position)
      r.fromQ.copy(camera.quaternion)
      r.fov = camera.fov
      r.t = 0
      // Lúc vào thì bắt đầu từ cửa của gallery: đảo đã bị ẩn, bay xuyên từ toạ
      // độ đảo sang chỉ là một vệt mờ qua hư không.
      r.enterP.copy(group.localToWorld(new THREE.Vector3(0, VISIT_EYE + 0.35, VISIT_MOUTH)))
      const mouth = new THREE.Object3D()
      mouth.position.copy(r.enterP)
      mouth.lookAt(group.localToWorld(new THREE.Vector3(0, PANEL_Y, VISIT_MOUTH - 6)))
      r.entry.copy(mouth.quaternion)
    }
    const index = progress * (MAX_PANELS - 1)
    const z = stopZ(index)
    const eye = group.localToWorld(new THREE.Vector3(0, VISIT_EYE, z))
    const ahead = group.localToWorld(new THREE.Vector3(0, PANEL_Y, z - 6))
    const look = new THREE.Object3D()
    look.position.copy(eye)
    look.lookAt(ahead)

    // Ống kính mở ra khi bị hút vào: vừa lao tới vừa nới rộng là cảm giác bị
    // kéo vào trong, không phải một cú cắt cảnh.
    const fovIn = r.fov + VISIT_FOV;
    if (mode === 'in' && r.t < 1) {
      r.t = Math.min(1, r.t + dt / VISIT_ENTER_SECONDS)
      const e = r.t * r.t * (3 - 2 * r.t)
      camera.position.lerpVectors(r.enterP, eye, e)
      camera.quaternion.slerpQuaternions(r.entry, look.quaternion, e)
      camera.fov = THREE.MathUtils.lerp(r.fov, fovIn, e)
      camera.updateProjectionMatrix()
    } else if (mode === 'leaving') {
      r.t = Math.min(1, r.t + dt / VISIT_LEAVE_SECONDS)
      const e = r.t * r.t * (3 - 2 * r.t)
      camera.position.lerpVectors(eye, r.fromP, e)
      camera.quaternion.slerpQuaternions(look.quaternion, r.fromQ, e)
      camera.fov = THREE.MathUtils.lerp(fovIn, r.fov, e)
      camera.updateProjectionMatrix()
      if (r.t >= 1) {
        camera.fov = r.fov
        camera.updateProjectionMatrix()
        finishLeave()
      }
    } else {
      camera.position.copy(eye)
      camera.quaternion.copy(look.quaternion)
      if (Math.abs(camera.fov - fovIn) > 0.01) {
        camera.fov = fovIn
        camera.updateProjectionMatrix()
      }
    }
    void state
  })

  const backdropMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBackground: { value: new THREE.Color('#06060d') },
          uBlob1: { value: accent.clone().multiplyScalar(0.45) },
          uBlob2: { value: accent.clone().multiplyScalar(0.18) },
          uAccent: { value: accent.clone() },
          uTime: { value: 0 },
        },
        vertexShader: BACKDROP_VERTEX,
        fragmentShader: BACKDROP_FRAGMENT,
        depthWrite: false,
      }),
    // màu cập nhật mỗi khung hình bên dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const dust = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(DUST * 3)
    for (let i = 0; i < DUST; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 9
      pos[i * 3 + 1] = Math.random() * 7 + 0.6
      pos[i * 3 + 2] = -(FIRST_PANEL - 5 + Math.random() * (MAX_PANELS * PANEL_GAP + 6))
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return geo
  }, [])

  const dustMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: accent,
        size: 0.05,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [accent],
  )

  useFrame((state, dtRaw) => {
    const t = state.clock.elapsedTime
    const dt = Math.min(dtRaw, 0.05)
    // Chuyển sắc chậm giữa hai tấm: mắt kịp thấy màu đi theo ảnh, không giật.
    if (activeShot) accent.lerp(activeShot, Math.min(1, dt * 1.6))
    const u = backdropMat.uniforms
    u.uTime.value = t
    u.uBlob1.value.copy(accent).multiplyScalar(0.45)
    u.uBlob2.value.copy(accent).multiplyScalar(0.18)
    u.uAccent.value.copy(accent)
    if (backdrop.current) backdrop.current.lookAt(state.camera.position.x, backdrop.current.position.y, state.camera.position.z)
    dustMat.color.copy(accent)
    if (dustRef.current) dustRef.current.rotation.z = t * 0.02
  })

  // Không có cửa sổ nhìn từ ngoài: đứng trên đảo thì hành lang không tồn tại.
  if (mode === 'out') return null

  const panels: (Photo | null)[] = Array.from({ length: MAX_PANELS }, (_, i) => photos[i] ?? null)
  const endZ = -(FIRST_PANEL + MAX_PANELS * PANEL_GAP + 5)

  return (
    <group ref={root}>
      <mesh ref={backdrop} position={[0, 5.4, endZ]} material={backdropMat}>
        <planeGeometry args={[32, 18]} />
      </mesh>
      <points ref={dustRef} geometry={dust} material={dustMat} />
      {/* Đèn của đảo đã bị ẩn theo cảnh, nên gallery mang đèn của riêng nó. */}
      <ambientLight intensity={0.55} color="#cfc6ff" />
      <pointLight position={[0, 3.2, 4.5]} intensity={26} distance={26} decay={2} color="#ffffff" />
      <pointLight position={[0, 4.6, -8]} intensity={18} distance={34} decay={2} color="#b48cff" />
      {panels.map((photo, i) => (
        <Panel key={photo?.url ?? `empty-${i}`} index={i} photo={photo} accent={accent} onColor={takeColor} />
      ))}
    </group>
  )
}
