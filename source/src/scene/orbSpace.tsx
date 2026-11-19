/**
 * Không gian của Performance Gallery — dựng lại theo bản gốc của chủ dự án.
 *
 * Bản gốc là `SpatialStageCanvas.tsx` trong thư mục gửi kèm (`src/components`),
 * với shader ở `src/webgl/shaders.ts` và dải sáng ở `src/webgl/CursorTrail.ts`.
 * Nó không phải một hành lang có tấm ảnh treo: nó là năm lớp chồng lên nhau,
 * mỗi lớp làm phẳng ảnh dày thêm một chút:
 *
 *   1. Nền khí quyển dựng bằng shader toàn màn hình — hai đám sáng trôi, quầng
 *      chân trời, vignette, hạt phim, và độ sáng tăng theo tốc độ lao tới.
 *   2. Khung laser của từng tấm: đường viền phát sáng, lùi dần vào sương.
 *   3. Bụi sương thể tích: 650 hạt cộng sáng, màu theo tấm đang ở trước mắt.
 *   4. Tấm ảnh: shader riêng — cover-fit, gợn nước dưới con trỏ, vòng xung kích
 *      khi bấm, quang sai RGB, lưới LED, viền phát sáng.
 *   5. Dải sáng đi theo con trỏ, nằm trên đúng mặt phẳng đang lấy nét.
 *
 * Ba thứ đổi so với bản gốc, đúng những gì chủ dự án dặn:
 *
 *   - Bỏ phần chỉnh màu ảnh: bản gốc làm nhạt ảnh ở xa theo độ sáng trung bình;
 *     ở đây ảnh giữ nguyên màu gốc ở mọi khoảng cách.
 *   - Bỏ lật gương: tấm chỉ có một mặt (`FrontSide`), nên không bao giờ thấy
 *     ảnh soi gương từ phía sau.
 *   - Màu của không gian đọc từ chính tấm ảnh đang ở trước mắt, không lấy từ
 *     `look` của show — "mỗi ảnh là từng ảnh sự kiện rồi đổi màu theo ảnh luôn".
 *
 * Gallery vẫn là không gian riêng: khi đã vào, mọi thứ khác của cảnh bị ẩn đi,
 * và nó dựng ở gốc toạ độ của chính nó.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { openExternal } from '../layout'
import { PERFORMANCE_PHOTOS, photoAllowed, type Photo } from '../stage/shows'
import { CursorTrail } from './cursorTrail'
import { PROGRESS_PER_WHEEL, STOPS, useOrbVisit } from './orbVisit'

// Số đo của bản gốc, giữ nguyên từng số.
/** Khoảng cách giữa hai tấm. */
const GAP = 6.5
/** Camera đứng cách tấm đang lấy nét bao xa. */
const CAMERA_OFFSET_Z = 4.65
const PLANE_W = 4.35
const PLANE_H = 2.75
const FOV = 46

/** Thời gian bị hút vào quả cầu trước khi đổi sang không gian này. */
const SUCK_SECONDS = 0.62
/** Thời gian trôi từ cửa vào tới tấm đầu. */
const ENTER_SECONDS = 1.15
/** Thời gian lùi ra khỏi không gian. */
const LEAVE_SECONDS = 0.9
/** Độ bám của camera theo ý người xem (1/giây). */
const SETTLE = 6.5

/**
 * Độ lệch của từng tấm, lấy từ `projects.ts` của bản gốc
 * (`position: { x, y }` của sáu dự án đầu). Tấm không đứng cùng một mặt phẳng
 * tuyệt đối — chính độ lệch nhỏ này làm không gian có chiều sâu chứ không phải
 * một dãy ảnh dán lên tường.
 */
const OFFSETS: [number, number][] = [
  [-0.75, 0.12],
  [0.85, -0.15],
  [-0.82, -0.18],
  [0.8, 0.16],
  [-0.72, 0.14],
  [0.72, -0.1],
  [-0.6, -0.12],
  [0.62, 0.1],
]

const FALLBACK_ACCENT = '#b66bff'

export const GALLERY = { GAP, CAMERA_OFFSET_Z, PLANE_W, PLANE_H, FOV, PROGRESS_PER_WHEEL }

/* ── shader của bản gốc ──────────────────────────────────────────────────── */

const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const ATMOSPHERE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  uniform vec3 uBackgroundColor;
  uniform vec3 uBlob1Color;
  uniform vec3 uBlob2Color;
  uniform vec3 uAccentColor;
  uniform float uTime;
  uniform float uVelocityIntensity;
  uniform vec2 uPointer;

  float random(vec2 coord) {
    return fract(sin(dot(coord, vec2(12.9898, 78.233))) * 43758.5453123);
  }

  void main() {
    vec3 color = uBackgroundColor;

    float animTime = uTime * 0.45;
    vec2 pointerShift = uPointer * 0.08;

    vec2 blob1Center = vec2(
      0.52 + sin(animTime * 1.0) * 0.14 + pointerShift.x,
      0.48 + cos(animTime * 0.8) * 0.10 + pointerShift.y
    );
    vec2 blob2Center = vec2(
      0.32 + cos(animTime * 0.9) * 0.13 - pointerShift.x * 0.7,
      0.58 + sin(animTime * 1.15) * 0.09 - pointerShift.y * 0.7
    );

    float blob1 = smoothstep(0.75, 0.0, distance(vUv, blob1Center));
    float blob2 = smoothstep(0.68, 0.0, distance(vUv, blob2Center));

    vec3 blob1Soft = mix(uBlob1Color, uBackgroundColor, 0.25);
    vec3 blob2Soft = mix(uBlob2Color, uBackgroundColor, 0.30);

    color = mix(color, blob1Soft, blob1 * 0.85);
    color = mix(color, blob2Soft, blob2 * 0.75);

    // Quầng chân trời thể tích
    float horizon = smoothstep(0.45, 0.0, abs(vUv.y - 0.5));
    color += uAccentColor * horizon * (0.04 + uVelocityIntensity * 0.08);

    // Bay xuyên không gian thì sáng hơn
    color += uVelocityIntensity * 0.09;

    // Vignette điện ảnh
    float vig = smoothstep(1.15, 0.25, length((vUv - 0.5) * vec2(1.3, 1.0)));
    color *= mix(0.55, 1.0, vig);

    // Hạt phim
    float grain = random(vUv * vec2(1387.13, 947.91) + fract(uTime)) - 0.5;
    color += grain * 0.025;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`

const MONOLITH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;

  uniform float uTime;
  uniform vec2 uTouchUv;
  uniform float uTouchStrength;
  uniform float uClickPulse;
  uniform float uScrollVelocity;
  uniform float uHover;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Gợn nước dưới con trỏ
    float dist = distance(uv, uTouchUv);
    float ripple = sin(dist * 22.0 - uTime * 8.5) * exp(-dist * 4.2);
    float shockwave = sin((dist - uClickPulse * 1.3) * 28.0) * exp(-abs(dist - uClickPulse * 1.3) * 10.0) * (1.0 - uClickPulse);

    float displacement = (ripple * uTouchStrength * 0.14) + (shockwave * 0.24);

    // Mặt phẳng cong theo tốc độ lướt
    float curve = sin(uv.x * 3.14159265) * uScrollVelocity * 0.18;
    pos.z += displacement + curve + uHover * 0.06;

    vElevation = displacement;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

// Bản gốc có một dòng làm nhạt ảnh ở xa bằng độ sáng trung bình. Dòng đó đã bỏ:
// ảnh giữ nguyên màu gốc ở mọi khoảng cách.
const MONOLITH_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;

  uniform sampler2D uTexture;
  uniform vec2 uTextureSize;
  uniform vec2 uPlaneSize;
  uniform float uTime;
  uniform vec2 uTouchUv;
  uniform float uTouchStrength;
  uniform float uClickPulse;
  uniform float uScrollVelocity;
  uniform float uOpacity;
  uniform float uActiveFocus;
  uniform vec3 uAccentColor;
  uniform float uHasTexture;

  // Cover-fit: ảnh không bị kéo giãn dù khung và ảnh khác tỉ lệ
  vec2 getCoverUv(vec2 uv, vec2 texSize, vec2 planeSize) {
    vec2 s = planeSize;
    vec2 i = texSize;
    float rs = s.x / s.y;
    float ri = i.x / max(i.y, 1.0);
    return rs < ri
      ? vec2(uv.x * (ri / rs) + (1.0 - ri / rs) * 0.5, uv.y)
      : vec2(uv.x, uv.y * (rs / ri) + (1.0 - rs / ri) * 0.5);
  }

  void main() {
    vec2 baseUv = getCoverUv(vUv, uTextureSize, uPlaneSize);

    vec2 toTouch = vUv - uTouchUv;
    float dist = length(toTouch);
    vec2 dir = dist > 0.0001 ? normalize(toTouch) : vec2(0.0);

    float wave = sin(dist * 24.0 - uTime * 9.0) * exp(-dist * 4.5) * uTouchStrength;
    float clickRing = sin((dist - uClickPulse * 1.3) * 32.0) * exp(-abs(dist - uClickPulse * 1.3) * 12.0) * (1.0 - uClickPulse);

    vec2 distortedUv = baseUv + dir * (wave * 0.028 + clickRing * 0.045);

    // Quang sai RGB khi chạm và khi lướt nhanh
    float aberration = (uTouchStrength * 0.012 * exp(-dist * 2.5)) + abs(uScrollVelocity) * 0.008 + clickRing * 0.015;
    float r = texture2D(uTexture, clamp(distortedUv + vec2(aberration, 0.0), 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(distortedUv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(distortedUv - vec2(aberration, 0.0), 0.001, 0.999)).b;

    vec3 color = vec3(r, g, b);

    // Khung trống khi tấm chưa có ảnh được phép hiển thị: một mặt kính tối,
    // vẫn có viền và vẫn nằm trong không gian, chỉ là chưa có ảnh.
    if (uHasTexture < 0.5) {
      color = vec3(0.015, 0.016, 0.028) + step(0.5, fract(vUv.y * 26.0)) * 0.012;
    }

    // Ánh phản chiếu theo gợn bề mặt
    color += vElevation * 0.45 * uAccentColor;

    // Quầng sáng và vòng tròn dưới con trỏ
    float touchGlow = smoothstep(0.26, 0.0, dist) * uTouchStrength;
    float touchRing = smoothstep(0.012, 0.0, abs(dist - (0.06 + sin(uTime * 5.0) * 0.008))) * uTouchStrength;
    color += uAccentColor * (touchGlow * 0.26 + touchRing * 0.55);

    // Lưới LED hiện khi chạm
    vec2 ledGrid = fract(vUv * vec2(120.0, 76.0));
    float ledMask = smoothstep(0.08, 0.2, ledGrid.x) * smoothstep(0.08, 0.2, ledGrid.y);
    color = mix(color, color * (0.86 + 0.14 * ledMask), uTouchStrength * 0.65);

    // Viền kiến trúc phát sáng
    float borderX = step(vUv.x, 0.0045) + step(0.9955, vUv.x);
    float borderY = step(vUv.y, 0.007) + step(0.993, vUv.y);
    float border = clamp(borderX + borderY, 0.0, 1.0);
    color = mix(color, uAccentColor, border * (0.28 + uActiveFocus * 0.45 + uTouchStrength * 0.35));

    gl_FragColor = vec4(color, uOpacity);
  }
`

/* ── màu đọc từ chính tấm ảnh ────────────────────────────────────────────── */

/**
 * Màu nhấn của một tấm ảnh: vẽ ảnh xuống bản 16×16, lấy trung bình, giữ nguyên
 * sắc độ nhưng kéo đủ sáng để làm màu phát sáng. Ảnh sân khấu thường tối; lấy
 * trung bình trần sẽ ra màu bùn.
 *
 * Màu này chỉ dùng cho nền, khung laser, bụi và viền — không đụng vào ảnh.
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
    const { data } = ctx.getImageData(0, 0, 16, 16)
    let r = 0
    let g = 0
    let b = 0
    let weightSum = 0
    for (let i = 0; i < data.length; i += 4) {
      const pr = data[i]
      const pg = data[i + 1]
      const pb = data[i + 2]
      const chroma = (Math.max(pr, pg, pb) - Math.min(pr, pg, pb)) / 255
      const luma = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255
      const w = (0.1 + chroma * 2.2) * (0.25 + luma)
      r += pr * w
      g += pg * w
      b += pb * w
      weightSum += w
    }
    const denom = weightSum || 1
    const color = new THREE.Color(r / denom / 255, g / denom / 255, b / denom / 255)
    const hsl = { h: 0, s: 0, l: 0 }
    color.getHSL(hsl)
    color.setHSL(
      hsl.h,
      Math.min(1, Math.max(0.55, hsl.s)),
      Math.min(0.72, Math.max(0.42, hsl.l + 0.2)),
    )
    return color
  } catch {
    return null
  }
}

/** Ba lớp màu của nền, suy ra từ màu nhấn của tấm — tối dần về phía sau. */
function moodFrom(accent: THREE.Color) {
  return {
    background: accent.clone().multiplyScalar(0.06),
    blob1: accent.clone().multiplyScalar(0.34),
    blob2: accent.clone().multiplyScalar(0.62),
    accent: accent.clone(),
  }
}

/**
 * Ảnh của gallery.
 *
 * Là ảnh biểu diễn của chính chủ portfolio (`PERFORMANCE_PHOTOS`), đã lọc theo
 * MEDIA_POLICY — không phải `photos` của show: đó là tư liệu báo chí và khung
 * hình video của sân khấu chính, đúng cho trang của show, sai cho gallery này.
 */
export function panelsFor(): Photo[] {
  return PERFORMANCE_PHOTOS.filter(photoAllowed).slice(0, STOPS)
}

type PanelFx = {
  touch: number
  hover: number
}

export function OrbSpace({ entry }: { entry: [number, number, number] }) {
  const mode = useOrbVisit((s) => s.mode)
  const progress = useOrbVisit((s) => s.progress)
  const target = useOrbVisit((s) => s.target)
  const settle = useOrbVisit((s) => s.settle)
  const snap = useOrbVisit((s) => s.snap)
  const move = useOrbVisit((s) => s.move)
  const finishLeave = useOrbVisit((s) => s.finishLeave)
  const setFlash = useOrbVisit((s) => s.setFlash)

  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const scene = useThree((s) => s.scene)

  const [arrived, setArrived] = useState(false)
  const photos = useMemo(() => panelsFor(), [])
  const count = Math.max(1, photos.length)

  const root = useRef<THREE.Group>(null!)
  const skyMat = useRef<THREE.ShaderMaterial>(null)
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const portals = useRef<(THREE.LineSegments | null)[]>([])

  // ── bộ đồng phục (uniform) của từng lớp ──────────────────────────────────
  const panels = useMemo(
    () =>
      photos.map((photo, index) => ({
        photo,
        offset: OFFSETS[index % OFFSETS.length],
        frameScale: [1, 1] as [number, number],
        uniforms: {
          uTexture: { value: null as THREE.Texture | null },
          uTextureSize: { value: new THREE.Vector2(1600, 1000) },
          uPlaneSize: { value: new THREE.Vector2(PLANE_W, PLANE_H) },
          uTime: { value: 0 },
          uTouchUv: { value: new THREE.Vector2(0.5, 0.5) },
          uTouchStrength: { value: 0 },
          uClickPulse: { value: 1 },
          uScrollVelocity: { value: 0 },
          uHover: { value: 0 },
          uOpacity: { value: index === 0 ? 1 : 0.25 },
          uActiveFocus: { value: index === 0 ? 1 : 0 },
          uAccentColor: { value: new THREE.Color(FALLBACK_ACCENT) },
          uHasTexture: { value: 0 },
        },
        fx: { touch: 0, hover: 0 } as PanelFx,
      })),
    [photos],
  )

  const sky = useMemo(
    () => ({
      uBackgroundColor: { value: new THREE.Color('#05040b') },
      uBlob1Color: { value: new THREE.Color('#1b1230') },
      uBlob2Color: { value: new THREE.Color('#2a1a46') },
      uAccentColor: { value: new THREE.Color(FALLBACK_ACCENT) },
      uTime: { value: 0 },
      uVelocityIntensity: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    }),
    [],
  )

  const moods = useRef(panels.map(() => moodFrom(new THREE.Color(FALLBACK_ACCENT))))

  const panelUniforms = (index: number) =>
    (meshes.current[index]?.material as THREE.ShaderMaterial | undefined)?.uniforms ??
    panels[index].uniforms

  // ── ảnh: chỉ tải khi đã vào trong, không tải trước từ đảo ────────────────
  const live = mode !== 'out'
  useEffect(() => {
    if (!live) return
    let alive = true
    const loader = new THREE.TextureLoader()
    const loaded: THREE.Texture[] = []
    photos.forEach((photo, index) => {
      const src = photo.texture ?? photo.url
      if (!src) return
      loader.load(
        src,
        (tex) => {
          if (!alive) {
            tex.dispose()
            return
          }
          tex.colorSpace = THREE.SRGBColorSpace
          tex.minFilter = THREE.LinearFilter
          tex.magFilter = THREE.LinearFilter
          tex.needsUpdate = true
          loaded.push(tex)
          const mat = meshes.current[index]?.material as THREE.ShaderMaterial | undefined
          const targets =
            mat?.uniforms && mat.uniforms !== panels[index].uniforms
              ? [panels[index].uniforms, mat.uniforms]
              : [panels[index].uniforms]
          const image = tex.image as { width?: number; height?: number } | undefined
          const accent = accentFromTexture(tex)
          if (accent) moods.current[index] = moodFrom(accent)
          for (const uniforms of targets) {
            uniforms.uTexture.value = tex
            uniforms.uHasTexture.value = 1
            if (image?.width && image?.height) {
              uniforms.uTextureSize.value.set(image.width, image.height)
              const imgAspect = image.width / image.height
              if (imgAspect < 0.95) {
                const targetH = 3.15
                const targetW = Math.max(1.4, Math.min(PLANE_W, targetH * imgAspect))
                uniforms.uPlaneSize.value.set(targetW, targetH)
                panels[index].frameScale = [targetW / PLANE_W, targetH / PLANE_H]
              } else {
                const targetW = PLANE_W
                const targetH = Math.max(2.35, Math.min(3.15, targetW / imgAspect))
                uniforms.uPlaneSize.value.set(targetW, targetH)
                panels[index].frameScale = [targetW / PLANE_W, targetH / PLANE_H]
              }
            }
            if (accent) uniforms.uAccentColor.value.copy(accent)
          }
        },
        undefined,
        () => {
          // Ảnh hỏng thì khung vẫn đứng đó; không im lặng bỏ cả tấm.
          panels[index].uniforms.uHasTexture.value = 0
          const mat = meshes.current[index]?.material as THREE.ShaderMaterial | undefined
          if (mat?.uniforms) mat.uniforms.uHasTexture.value = 0
        },
      )
    })
    return () => {
      alive = false
      panels.forEach((panel, index) => {
        panel.uniforms.uTexture.value = null
        panel.uniforms.uHasTexture.value = 0
        const mat = meshes.current[index]?.material as THREE.ShaderMaterial | undefined
        if (mat?.uniforms) {
          mat.uniforms.uTexture.value = null
          mat.uniforms.uHasTexture.value = 0
        }
      })
      loaded.forEach((tex) => tex.dispose())
    }
  }, [live, photos, panels])

  // ── nhập liệu: cuộn, vuốt, phím ──────────────────────────────────────────
  useEffect(() => {
    if (!live) return
    let idle = 0
    const rest = () => {
      window.clearTimeout(idle)
      idle = window.setTimeout(() => snap(), 160)
    }
    const wheel = (event: WheelEvent) => {
      move(event.deltaY * PROGRESS_PER_WHEEL)
      rest()
    }
    let lastY = 0
    const down = (event: TouchEvent) => {
      lastY = event.touches[0]?.clientY ?? 0
    }
    const drag = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY ?? 0
      move((lastY - y) * 0.00065)
      lastY = y
      rest()
    }
    const up = () => rest()
    const pointer = (event: PointerEvent) => {
      rig.current.ndc.set(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1,
      )
    }
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', drag, { passive: true })
    window.addEventListener('touchend', up, { passive: true })
    window.addEventListener('pointermove', pointer, { passive: true })
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', drag)
      window.removeEventListener('touchend', up)
      window.removeEventListener('pointermove', pointer)
      window.clearTimeout(idle)
    }
  }, [live, move, snap])

  // ── không gian riêng: ẩn cả cảnh của đảo khi đã vào ───────────────────────
  useEffect(() => {
    if (!arrived) return
    const saved: { object: THREE.Object3D; visible: boolean }[] = []
    for (const child of scene.children) {
      if (child === root.current) continue
      saved.push({ object: child, visible: child.visible })
      child.visible = false
    }
    // Sương của đảo cũng là của đảo: bụi và khung laser ở đây không bị nó nuốt.
    const fog = scene.fog
    scene.fog = null
    return () => {
      for (const item of saved) item.object.visible = item.visible
      scene.fog = fog
    }
  }, [arrived, scene])

  // ── dải sáng theo con trỏ ────────────────────────────────────────────────
  const portalGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.PlaneGeometry(7.6, 4.7)), [])
  useEffect(() => () => portalGeo.dispose(), [portalGeo])

  const trail = useMemo(() => new CursorTrail(), [])
  useEffect(() => () => trail.dispose(), [trail])

  const rig = useRef({
    captured: false,
    islandP: new THREE.Vector3(),
    islandQ: new THREE.Quaternion(),
    baseFov: FOV,
    suckT: 0,
    enterT: 0,
    leaveT: 0,
    depth: 0,
    velocity: 0,
    ndc: new THREE.Vector2(),
    smooth: new THREE.Vector2(),
    plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    raycaster: new THREE.Raycaster(),
    hit: new THREE.Vector3(),
    look: new THREE.Vector3(),
  })

  // Ra khỏi không gian: trả camera về đúng fov cũ, báo cho store.
  useEffect(() => {
    if (mode !== 'out') return
    setArrived(false)
    rig.current.captured = false
    rig.current.suckT = 0
    rig.current.enterT = 0
    rig.current.leaveT = 0
    rig.current.depth = 0
  }, [mode])

  useEffect(
    () => () => {
      camera.fov = rig.current.baseFov
      camera.updateProjectionMatrix()
    },
    [camera],
  )

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const r = rig.current

    // ── 1. Bị hút vào quả cầu ────────────────────────────────────────────
    // Trong lúc này đảo vẫn hiện: khách thấy mình lao vào quả cầu, không phải
    // một cú cắt cảnh. Quả cầu phình ra cho tới khi choán hết khung.
    if (mode === 'in' && !arrived) {
      if (!r.captured) {
        r.captured = true
        r.islandP.copy(camera.position)
        r.islandQ.copy(camera.quaternion)
        r.baseFov = camera.fov
        r.suckT = 0
      }
      r.suckT += dt
      const p = Math.min(1, r.suckT / SUCK_SECONDS)
      const ease = p * p * (3 - 2 * p) * p
      r.look.set(entry[0], entry[1], entry[2])
      camera.position.lerpVectors(r.islandP, r.look, ease)
      const targetQ = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(camera.position, r.look, new THREE.Vector3(0, 1, 0)),
      )
      camera.quaternion.slerpQuaternions(r.islandQ, targetQ, ease)
      camera.fov = r.baseFov + 26 * ease
      camera.updateProjectionMatrix()
      if (p >= 1) {
        setArrived(true)
        setFlash(true)
        window.setTimeout(() => setFlash(false), 220)
        r.enterT = 0
      }
      return
    }

    if (mode === 'out') return

    // ── 2. Bám theo ý người xem, không nhảy ──────────────────────────────
    if (mode === 'in') {
      const next = progress + (target - progress) * Math.min(1, dt * SETTLE)
      if (Math.abs(next - progress) > 0.0002) settle(next)
    }

    // ── 3. Camera trong không gian ───────────────────────────────────────
    if (mode === 'in') {
      r.enterT = Math.min(ENTER_SECONDS, r.enterT + dt)
      const base = progress * (count - 1) * GAP
      const prev = r.depth
      r.depth = base
      const raw = (r.depth - prev) / Math.max(dt, 0.001)
      r.velocity = THREE.MathUtils.lerp(
        r.velocity,
        THREE.MathUtils.clamp(raw * 0.08, -1.2, 1.2),
        0.12,
      )
    } else if (mode === 'leaving') {
      r.leaveT = Math.min(LEAVE_SECONDS, r.leaveT + dt)
      if (r.leaveT >= LEAVE_SECONDS) {
        camera.fov = r.baseFov
        camera.updateProjectionMatrix()
        finishLeave()
      }
    }

    const focalZ = -r.depth
    const pullBack = mode === 'leaving' ? (r.leaveT / LEAVE_SECONDS) * 8 : 0
    const pushOut = mode === 'in' ? (1 - Math.min(1, r.enterT / ENTER_SECONDS)) * 7 : 0
    const camZ = focalZ + CAMERA_OFFSET_Z + pushOut + pullBack

    r.smooth.lerp(r.ndc, 0.08)
    camera.position.set(r.smooth.x * 0.42, r.smooth.y * 0.24, camZ)
    camera.lookAt(r.smooth.x * 0.12, r.smooth.y * 0.08, focalZ - 3.5)
    if (camera.fov !== FOV) {
      camera.fov = FOV
      camera.updateProjectionMatrix()
    }

    // ── 4. Màu của nền trộn theo tấm đang ở trước mắt ────────────────────
    const raw = progress * (count - 1)
    const floorIdx = Math.min(count - 1, Math.floor(raw))
    const ceilIdx = Math.min(count - 1, floorIdx + 1)
    const blend = raw - floorIdx
    const a = moods.current[floorIdx]
    const b = moods.current[ceilIdx]

    const skyU = skyMat.current?.uniforms ?? sky
    skyU.uBackgroundColor.value.copy(a.background).lerp(b.background, blend)
    skyU.uBlob1Color.value.copy(a.blob1).lerp(b.blob1, blend)
    skyU.uBlob2Color.value.copy(a.blob2).lerp(b.blob2, blend)
    skyU.uAccentColor.value.copy(a.accent).lerp(b.accent, blend)
    skyU.uTime.value = state.clock.elapsedTime
    skyU.uVelocityIntensity.value = Math.min(Math.abs(r.velocity), 1)
    skyU.uPointer.value.copy(r.smooth)

    // ── 5. Từng tấm ──────────────────────────────────────────────────────
    const activeIdx = Math.round(raw)
    const baseScale = typeof window !== 'undefined' && window.innerWidth < 768 ? 0.68 : 1
    panels.forEach((panel, index) => {
      const mesh = meshes.current[index]
      if (!mesh) return
      const mat = mesh.material as THREE.ShaderMaterial | undefined
      const u = mat?.uniforms ?? panel.uniforms
      if (u !== panel.uniforms) {
        if (u.uTexture.value !== panel.uniforms.uTexture.value) {
          u.uTexture.value = panel.uniforms.uTexture.value
        }
        if (u.uHasTexture.value !== panel.uniforms.uHasTexture.value) {
          u.uHasTexture.value = panel.uniforms.uHasTexture.value
        }
      }
      const dist = mesh.position.z - focalZ
      let opacity = 1
      if (dist > 1.2) {
        opacity = THREE.MathUtils.clamp(1 - (dist - 1.2) / 2.2, 0, 1)
      } else if (dist < -2) {
        opacity = THREE.MathUtils.clamp(1 - (-dist - 2) / 18, 0.14, 1)
      }
      const focus = THREE.MathUtils.clamp(1 - Math.abs(dist) / (GAP * 0.85), 0, 1)

      u.uTime.value = state.clock.elapsedTime
      u.uScrollVelocity.value = r.velocity
      u.uTouchStrength.value = THREE.MathUtils.lerp(u.uTouchStrength.value, panel.fx.touch, 0.12)
      u.uHover.value = THREE.MathUtils.lerp(u.uHover.value, panel.fx.hover, 0.1)
      u.uOpacity.value = THREE.MathUtils.lerp(u.uOpacity.value, opacity, 0.14)
      u.uActiveFocus.value = THREE.MathUtils.lerp(u.uActiveFocus.value, focus, 0.12)
      if (u.uClickPulse.value < 1) {
        u.uClickPulse.value = Math.min(1, u.uClickPulse.value + dt * 1.35)
      }
      if (panel.fx.touch < 0.5) {
        mesh.rotation.x = THREE.MathUtils.lerp(
          mesh.rotation.x,
          Math.cos(state.clock.elapsedTime * 0.55 + index * 1.3) * 0.02,
          0.06,
        )
        mesh.rotation.y = THREE.MathUtils.lerp(
          mesh.rotation.y,
          Math.sin(state.clock.elapsedTime * 0.7 + index) * 0.035,
          0.06,
        )
      }
      mesh.position.y =
        panel.offset[1] + Math.sin(state.clock.elapsedTime * 0.9 + index * 1.5) * 0.045
      mesh.scale.set(baseScale * panel.frameScale[0], baseScale * panel.frameScale[1], 1)

      const portal = portals.current[index]
      if (portal) {
        portal.scale.set(
          baseScale * Math.max(0.58, panel.frameScale[0]),
          baseScale * panel.frameScale[1],
          1,
        )
        const material = portal.material as THREE.LineBasicMaterial
        material.opacity = 0.14 * (0.35 + focus * 0.65)
        material.color.lerp(index === activeIdx ? moods.current[index].accent : moods.current[index].accent, 0.1)
      }
    })

    // ── 6. Dải sáng trên mặt phẳng đang lấy nét ──────────────────────────
    trail.setColor(moods.current[activeIdx]?.accent ?? new THREE.Color(FALLBACK_ACCENT))
    r.plane.constant = -focalZ
    r.raycaster.setFromCamera(r.ndc, camera)
    if (r.raycaster.ray.intersectPlane(r.plane, r.hit)) trail.addPoint(r.hit)
    else trail.tick()
  })

  if (mode === 'out') return null

  const mobile = typeof window !== 'undefined' && window.innerWidth < 768
  const spread = mobile ? 0.22 : 1
  const scale = mobile ? 0.68 : 1

  return (
    <group ref={root} visible={arrived}>
      {/* 1. Nền khí quyển: một tấm phủ toàn màn hình, vẽ trước tất cả. */}
      <mesh frustumCulled={false} renderOrder={-100}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={skyMat}
          vertexShader={ATMOSPHERE_VERTEX}
          fragmentShader={ATMOSPHERE_FRAGMENT}
          uniforms={sky}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      {/* 2. Khung laser của từng tấm, lùi dần vào sương. */}
      {panels.map((_panel, index) => (
        <lineSegments
          key={`portal-${index}`}
          ref={(node) => {
            portals.current[index] = node
          }}
          position={[0, 0, -index * GAP - 0.35]}
          geometry={portalGeo}
        >
          <lineBasicMaterial
            color={FALLBACK_ACCENT}
            transparent
            opacity={0.14}
            depthWrite={false}
          />
        </lineSegments>
      ))}

      {/* 3. Bụi sương thể tích. */}
      <Dust count={650} accent={sky.uAccentColor} spread={count * GAP} />

      {/* 4. Tấm ảnh. */}
      {panels.map((panel, index) => (
        <mesh
          key={`panel-${index}`}
          ref={(node) => {
            meshes.current[index] = node
          }}
          position={[panel.offset[0] * spread, panel.offset[1], -index * GAP]}
          scale={[scale, scale, 1]}
          onPointerMove={(event: ThreeEvent<PointerEvent>) => {
            if (!event.uv) return
            panel.uniforms.uTouchUv.value.lerp(event.uv, 0.25)
            panel.fx.touch = 1
            panel.fx.hover = 1
            const tiltX = (event.uv.y - 0.5) * -0.14
            const tiltY = (event.uv.x - 0.5) * 0.18
            const mesh = meshes.current[index]
            if (mesh) {
              mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, tiltX, 0.1)
              mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, tiltY, 0.1)
            }
          }}
          onPointerOut={() => {
            panel.fx.touch = 0
            panel.fx.hover = 0
          }}
          onClick={(event: ThreeEvent<MouseEvent>) => {
            event.stopPropagation()
            const u = panelUniforms(index)
            u.uClickPulse.value = 0.01
            u.uTouchStrength.value = 1
            if (panel.photo) openExternal(panel.photo.url)
          }}
        >
          <planeGeometry args={[PLANE_W, PLANE_H, 56, 40]} />
          <shaderMaterial
            vertexShader={MONOLITH_VERTEX}
            fragmentShader={MONOLITH_FRAGMENT}
            uniforms={panel.uniforms}
            transparent
            side={THREE.FrontSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* 5. Dải sáng đi theo con trỏ. */}
      <primitive object={trail.group} />
    </group>
  )
}

/** Bụi sương: hạt cộng sáng, trôi và đổi màu theo tấm đang mở. */
function Dust({
  count,
  accent,
  spread,
}: {
  count: number
  accent: { value: THREE.Color }
  spread: number
}) {
  const points = useRef<THREE.Points>(null)
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 18
      positions[i * 3 + 1] = (Math.random() - 0.5) * 11
      positions[i * 3 + 2] = 6 - Math.random() * (spread + 8)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geo
  }, [count, spread])
  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((state) => {
    if (!points.current) return
    points.current.rotation.z = state.clock.elapsedTime * 0.025
    const material = points.current.material as THREE.PointsMaterial
    material.color.copy(accent.value)
  })

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        size={0.045}
        transparent
        opacity={0.52}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}
