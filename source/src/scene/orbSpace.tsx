/**
 * Không gian của Performance Gallery — không gian triển lãm ánh sáng riêng.
 *
 * Năm lớp kiến trúc ánh sáng chồng lên nhau:
 *
 *   1. Nền khí quyển toàn màn hình — màn sương cực quang FBM hai tông màu từ
 *      chính ảnh, tia sáng sân khấu volumetric, quầng chân trời anamorphic,
 *      vignette điện ảnh và hạt phim.
 *   2. Sàn phản chiếu & đường dẫn ánh sáng — mặt sàn kính tối có lưới kiến
 *      trúc mờ dần, hai dải ray sáng dẫn lối và quầng đèn rọi dưới tấm ảnh
 *      đang lấy nét.
 *   3. Khung laser hai tầng — cổng ánh sáng đồng tâm co giãn theo đúng tỉ lệ
 *      từng bức ảnh, phát sáng HDR để hòa vào bloom của hậu kỳ.
 *   4. Bụi sương bokeh (650 hạt cộng sáng mềm) + tia sáng tốc độ dọc hành lang.
 *   5. Tấm ảnh monolith — shader riêng: cover-fit, viền kính quang học phát
 *      sáng cùng 4 góc ngắm kiến trúc, ánh phản chiếu mặt kính, gợn nước dưới
 *      con trỏ, vòng xung kích khi bấm, quang sai RGB và lưới LED khi chạm.
 *   6. Dải sáng đi theo con trỏ, nằm trên đúng mặt phẳng đang lấy nét.
 *
 * Ảnh giữ nguyên màu gốc ở mọi khoảng cách (không làm nhạt màu), chỉ một mặt
 * (`FrontSide`, không soi gương), và toàn bộ bảng màu hai tông của không gian
 * được trích trực tiếp từ từng bức ảnh.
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
const SETTLE = 6.8

/**
 * Độ lệch của từng tấm trong hành lang — tạo nhịp so le kiến trúc khi tiến
 * vào chiều sâu, rồi khẽ xoay nhẹ hướng về trục nhìn.
 */
const OFFSETS: [number, number][] = [
  [-1.38, 0.16],
  [1.42, -0.14],
  [-1.48, -0.18],
  [1.36, 0.2],
  [-1.28, 0.18],
  [1.34, -0.12],
  [-1.18, -0.16],
  [1.24, 0.14],
]

const FALLBACK_ACCENT = '#b66bff'
const FALLBACK_SECONDARY = '#52c8ff'

export const GALLERY = { GAP, CAMERA_OFFSET_Z, PLANE_W, PLANE_H, FOV, PROGRESS_PER_WHEEL }

/* ── shader nền khí quyển ────────────────────────────────────────────────── */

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
  uniform vec3 uSecondaryColor;
  uniform float uTime;
  uniform float uVelocityIntensity;
  uniform float uDepthProgress;
  uniform vec2 uPointer;

  float random(vec2 coord) {
    return fract(sin(dot(coord, vec2(12.9898, 78.233))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 color = uBackgroundColor;

    float animTime = uTime * 0.38;
    vec2 pointerShift = uPointer * 0.09;

    // Dải cực quang / khói sân khấu uốn lượn theo thời gian và độ sâu
    vec2 flowUv = vUv * vec2(2.4, 1.8) + pointerShift * 1.4;
    float q = fbm(flowUv + vec2(animTime * 0.28, -animTime * 0.16 + uDepthProgress * 2.4));
    float r = fbm(flowUv + q * 1.35 + vec2(-animTime * 0.22, animTime * 0.19));
    float aurora = smoothstep(0.18, 0.88, r);

    vec2 blob1Center = vec2(
      0.56 + sin(animTime * 0.95) * 0.16 + pointerShift.x,
      0.46 + cos(animTime * 0.78) * 0.11 + pointerShift.y
    );
    vec2 blob2Center = vec2(
      0.34 + cos(animTime * 0.85) * 0.15 - pointerShift.x * 0.75,
      0.58 + sin(animTime * 1.08) * 0.10 - pointerShift.y * 0.75
    );

    float blob1 = smoothstep(0.82, 0.0, distance(vUv + (q - 0.5) * 0.14, blob1Center));
    float blob2 = smoothstep(0.76, 0.0, distance(vUv + (r - 0.5) * 0.14, blob2Center));

    vec3 blob1Soft = mix(uBlob1Color, uBackgroundColor, 0.12);
    vec3 blob2Soft = mix(uBlob2Color, uBackgroundColor, 0.16);

    color = mix(color, blob1Soft, blob1 * 0.92);
    color = mix(color, blob2Soft, blob2 * 0.86);
    color += mix(uBlob1Color, uBlob2Color, q) * aurora * 0.42;

    // Luồng đèn sân khấu volumetric rọi từ tâm chiều sâu
    vec2 centered = vUv - vec2(0.5 + pointerShift.x * 0.4, 0.52 + pointerShift.y * 0.3);
    float angle = atan(centered.y, centered.x);
    float radius = length(centered);
    float rays = pow(0.5 + 0.5 * sin(angle * 5.0 + animTime * 0.65 + q * 1.6), 2.6);
    float radialFade = smoothstep(0.98, 0.06, radius) * smoothstep(0.02, 0.24, radius);
    color += mix(uAccentColor, uSecondaryColor, 0.45) * rays * radialFade * (0.20 + uVelocityIntensity * 0.24);

    // Quầng tâm sau bức ảnh đang lấy nét
    float coreHalo = exp(-radius * 3.8);
    color += mix(uAccentColor, uSecondaryColor, 0.35) * coreHalo * (0.18 + uVelocityIntensity * 0.18);

    // Quầng chân trời thể tích & vệt sáng anamorphic mỏng
    float horizon = smoothstep(0.42, 0.0, abs(vUv.y - 0.5));
    float anamorphic = exp(-abs(vUv.y - 0.5) * 28.0) * smoothstep(0.82, 0.0, abs(vUv.x - 0.5));
    color += uAccentColor * horizon * (0.09 + uVelocityIntensity * 0.14);
    color += mix(uAccentColor, uSecondaryColor, 0.5) * anamorphic * (0.30 + uVelocityIntensity * 0.45);

    // Bay xuyên không gian thì sáng hơn
    color += uVelocityIntensity * 0.09;

    // Vignette điện ảnh
    float vig = smoothstep(1.26, 0.24, length((vUv - 0.5) * vec2(1.24, 1.0)));
    color *= mix(0.46, 1.0, vig);

    // Hạt phim
    float grain = random(vUv * vec2(1387.13, 947.91) + fract(uTime)) - 0.5;
    color += grain * 0.02;

    gl_FragColor = vec4(max(color, 0.0), 1.0);
  }
`

/* ── shader sàn kính đường dẫn ánh sáng ─────────────────────────────────── */

const FLOOR_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const FLOOR_FRAGMENT = /* glsl */ `
  varying vec3 vWorld;

  uniform float uFocalZ;
  uniform float uFocalX;
  uniform float uTime;
  uniform float uGap;
  uniform float uVelocityIntensity;
  uniform vec3 uAccentColor;
  uniform vec3 uSecondaryColor;

  void main() {
    float x = vWorld.x;
    float z = vWorld.z;

    float dz = z - uFocalZ;
    // Chỉ hiện mượt trong tầm mắt phía trước và lân cận camera
    float zFade = smoothstep(-36.0, -6.5, dz) * smoothstep(5.5, -0.4, dz);
    float xFade = smoothstep(12.0, 1.8, abs(x));
    float distAtten = exp(-max(0.0, -dz) * 0.048);
    float mask = zFade * xFade;
    if (mask < 0.002) discard;

    // Lưới phối cảnh mượt, không moire ở góc nhìn thấp
    float gx = pow(max(0.0, cos(x * 3.14159265 * 0.65)), 24.0);
    float gz = pow(max(0.0, cos(z * 3.14159265 * 0.32)), 28.0);
    float gridLine = clamp(gx + gz, 0.0, 1.0) * distAtten;

    // Hai dải ray sáng dẫn lối dọc hành lang
    float railDist = abs(abs(x) - 3.65);
    float railCore = exp(-railDist * 26.0);
    float railHalo = exp(-railDist * 3.6);
    float railPulse = 0.78 + 0.22 * sin(z * 0.42 + uTime * 2.4);

    // Vệt ánh sáng phản chiếu trực tiếp từ bức ảnh đang lấy nét xuống mặt sàn
    float dxFocal = x - uFocalX;
    float focalPool = exp(-(dz * dz) * 0.075 - (dxFocal * dxFocal) * 0.18);
    float focalReflection = exp(-(dz * dz) * 0.022 - (dxFocal * dxFocal) * 0.36) * 0.55;

    // Điểm nhấn ánh sáng tại từng khoang ảnh (mỗi GAP)
    float bayBeat = pow(max(0.0, cos((z / uGap) * 6.2831853)), 8.0) * exp(-abs(x) * 0.28);

    vec3 tone = mix(uAccentColor, uSecondaryColor, clamp(abs(x) / 6.0, 0.0, 1.0));
    vec3 color = vec3(0.0);
    color += tone * gridLine * 0.24;
    color += tone * (railCore * 2.4 + railHalo * 0.52) * railPulse * (1.0 + uVelocityIntensity * 0.55);
    color += mix(uAccentColor, uSecondaryColor, 0.28) * (focalPool * 0.95 + focalReflection * 0.7);
    color += uSecondaryColor * bayBeat * 0.42;

    float alpha = clamp((gridLine * 0.22 + railCore * 0.95 + railHalo * 0.38 + focalPool * 0.65 + bayBeat * 0.34) * mask, 0.0, 0.94);
    gl_FragColor = vec4(color * mask, alpha);
  }
`

/* ── shader quầng sáng hào quang sau mỗi tấm ảnh ─────────────────────────── */

const HALO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const HALO_FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uActiveFocus;
  uniform float uTouchStrength;
  uniform vec3 uAccentColor;
  uniform vec3 uSecondaryColor;

  void main() {
    // Khung chữ nhật mềm bao ngoài mép ảnh (vùng ảnh nằm ở [0.16..0.84])
    vec2 d = abs(vUv - 0.5) - vec2(0.32, 0.30);
    float boxDist = length(max(d, 0.0));
    float innerFade = smoothstep(0.0, 0.06, boxDist);
    float outerGlow = exp(-boxDist * 14.5) * innerFade;
    float ambientWash = exp(-boxDist * 5.2) * 0.24;
    float pulse = 0.92 + 0.08 * sin(uTime * 1.9);

    vec3 tone = mix(uAccentColor, uSecondaryColor, clamp(vUv.x * 0.75 + vUv.y * 0.25, 0.0, 1.0));
    float intensity = (outerGlow * 1.85 + ambientWash) * (0.28 + uActiveFocus * 1.15 + uTouchStrength * 0.55) * pulse;
    gl_FragColor = vec4(tone * intensity * uOpacity, clamp(intensity * uOpacity, 0.0, 1.0));
  }
`

/* ── shader tấm ảnh monolith ─────────────────────────────────────────────── */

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

    float displacement = (ripple * uTouchStrength * 0.13) + (shockwave * 0.22);

    // Mặt phẳng cong nhẹ theo tốc độ lướt
    float curve = sin(uv.x * 3.14159265) * uScrollVelocity * 0.16;
    pos.z += displacement + curve + uHover * 0.07;

    vElevation = displacement;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

// Ảnh giữ nguyên màu gốc ở mọi khoảng cách — không làm nhạt màu theo độ sáng.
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
  uniform vec3 uSecondaryColor;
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

    vec2 distortedUv = baseUv + dir * (wave * 0.024 + clickRing * 0.042);

    // Quang sai RGB khi chạm và khi lướt nhanh
    float aberration = (uTouchStrength * 0.011 * exp(-dist * 2.5)) + abs(uScrollVelocity) * 0.0065 + clickRing * 0.014;
    float r = texture2D(uTexture, clamp(distortedUv + vec2(aberration, 0.0), 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(distortedUv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(distortedUv - vec2(aberration, 0.0), 0.001, 0.999)).b;

    vec3 color = vec3(r, g, b);

    // Khung trống khi tấm chưa có ảnh được phép hiển thị: một mặt kính tối,
    // vẫn có viền và vẫn nằm trong không gian, chỉ là chưa có ảnh.
    if (uHasTexture < 0.5) {
      color = vec3(0.015, 0.016, 0.028) + step(0.5, fract(vUv.y * 26.0)) * 0.012;
    }

    // Ánh phản chiếu mặt kính quang học lướt nhẹ qua mép kính khi đang lấy nét
    float sweepPos = fract(uTime * 0.14) * 2.2 - 0.6;
    float glassDiag = (vUv.x * 0.72 + vUv.y * 0.42) - sweepPos;
    float glassSheen = exp(-glassDiag * glassDiag * 38.0) * (0.045 + uActiveFocus * 0.055 + uTouchStrength * 0.05);
    vec3 rimTone = mix(uAccentColor, uSecondaryColor, clamp(vUv.x * 0.65 + vUv.y * 0.35, 0.0, 1.0));
    color += mix(vec3(1.0), rimTone, 0.55) * glassSheen;

    // Ánh phản chiếu theo gợn bề mặt
    color += max(vElevation, 0.0) * 0.55 * rimTone;

    // Quầng sáng và vòng tròn dưới con trỏ
    float touchGlow = smoothstep(0.28, 0.0, dist) * uTouchStrength;
    float touchRing = smoothstep(0.011, 0.0, abs(dist - (0.058 + sin(uTime * 5.0) * 0.007))) * uTouchStrength;
    color += rimTone * (touchGlow * 0.24 + touchRing * 0.72);

    // Lưới LED hiện khi chạm
    vec2 ledGrid = fract(vUv * vec2(120.0, 76.0));
    float ledMask = smoothstep(0.08, 0.2, ledGrid.x) * smoothstep(0.08, 0.2, ledGrid.y);
    color = mix(color, color * (0.88 + 0.12 * ledMask), uTouchStrength * 0.55);

    // Viền kiến trúc phát sáng (mịn & đủ ngưỡng HDR để ăn bloom)
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float borderX = smoothstep(0.0065, 0.0012, edgeX);
    float borderY = smoothstep(0.0095, 0.0018, edgeY);
    float border = clamp(borderX + borderY, 0.0, 1.0);

    // Quầng phát sáng mềm quanh mép khung
    float innerHalo = clamp(smoothstep(0.042, 0.0, edgeX) + smoothstep(0.056, 0.0, edgeY), 0.0, 1.0);
    color += rimTone * innerHalo * (0.06 + uActiveFocus * 0.14);

    // Bốn góc ngắm kiến trúc (L-reticles) tinh tế ở 4 góc tấm
    float cornerX = smoothstep(0.068, 0.064, edgeX);
    float cornerY = smoothstep(0.095, 0.090, edgeY);
    float bracket = clamp(
      smoothstep(0.007, 0.002, edgeX) * cornerY + smoothstep(0.011, 0.003, edgeY) * cornerX,
      0.0,
      1.0
    );

    vec3 hdrRim = rimTone * (1.55 + uActiveFocus * 1.95 + uTouchStrength * 0.9);
    color = mix(color, hdrRim, border * (0.48 + uActiveFocus * 0.48 + uTouchStrength * 0.28));
    color += hdrRim * bracket * (0.42 + uActiveFocus * 0.72);

    gl_FragColor = vec4(color, uOpacity);
  }
`

/* ── trích bảng màu hai tông từ chính tấm ảnh ────────────────────────────── */

/**
 * Màu nhấn chính của một tấm ảnh: vẽ ảnh xuống bản 16×16, ưu tiên điểm có
 * độ bão hòa và độ sáng rõ nét để tránh ra màu bùn.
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
      const w = (0.1 + chroma * 2.4) * (0.22 + luma)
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
      Math.min(1, Math.max(0.64, hsl.s)),
      Math.min(0.68, Math.max(0.46, hsl.l + 0.16)),
    )
    return color
  } catch {
    return null
  }
}

/**
 * Tông màu thứ hai từ chính bức ảnh: tách cụm màu khác biệt rõ với màu nhấn
 * chính để tạo chiều sâu ánh sáng sân khấu hai tông (nếu ảnh đơn sắc thì dịch
 * sắc độ tương hỗ nhẹ nhàng).
 */
function secondaryFromTexture(texture: THREE.Texture, primary: THREE.Color): THREE.Color {
  const fallback = () => {
    const hsl = { h: 0, s: 0, l: 0 }
    primary.getHSL(hsl)
    return new THREE.Color().setHSL(
      (hsl.h + 0.13) % 1,
      Math.min(1, Math.max(0.6, hsl.s)),
      Math.min(0.7, Math.max(0.48, hsl.l + 0.04)),
    )
  }
  const image = texture.image as CanvasImageSource | undefined
  if (!image || typeof document === 'undefined') return fallback()
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext('2d')
  if (!ctx) return fallback()
  try {
    ctx.drawImage(image, 0, 0, 16, 16)
    const { data } = ctx.getImageData(0, 0, 16, 16)
    const primaryHsl = { h: 0, s: 0, l: 0 }
    primary.getHSL(primaryHsl)
    const sample = new THREE.Color()
    const hsl = { h: 0, s: 0, l: 0 }
    let r = 0
    let g = 0
    let b = 0
    let weightSum = 0
    for (let i = 0; i < data.length; i += 4) {
      const pr = data[i]
      const pg = data[i + 1]
      const pb = data[i + 2]
      sample.setRGB(pr / 255, pg / 255, pb / 255)
      sample.getHSL(hsl)
      const rawDiff = Math.abs(hsl.h - primaryHsl.h)
      const hueDiff = Math.min(rawDiff, 1 - rawDiff)
      if (hueDiff < 0.1) continue
      const chroma = (Math.max(pr, pg, pb) - Math.min(pr, pg, pb)) / 255
      const luma = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255
      const w = (0.05 + chroma * 2.5) * (0.2 + luma) * (0.4 + hueDiff * 2.0)
      r += pr * w
      g += pg * w
      b += pb * w
      weightSum += w
    }
    if (weightSum < 1.2) return fallback()
    const color = new THREE.Color(r / weightSum / 255, g / weightSum / 255, b / weightSum / 255)
    color.getHSL(hsl)
    color.setHSL(
      hsl.h,
      Math.min(1, Math.max(0.64, hsl.s)),
      Math.min(0.7, Math.max(0.48, hsl.l + 0.14)),
    )
    return color
  } catch {
    return fallback()
  }
}

/** Bốn lớp màu của nền và ánh sáng, suy ra từ hai tông màu của tấm ảnh. */
function moodFrom(accent: THREE.Color, secondary: THREE.Color = accent) {
  return {
    background: accent.clone().multiplyScalar(0.065),
    blob1: accent.clone().multiplyScalar(0.54),
    blob2: secondary.clone().multiplyScalar(0.66),
    accent: accent.clone(),
    secondary: secondary.clone(),
  }
}

/** Tạo hạt ánh sáng bokeh tròn mềm trên canvas để bụi sương không bị vuông. */
function createBokehTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.28, 'rgba(255,255,255,0.82)')
  grad.addColorStop(0.62, 'rgba(255,255,255,0.22)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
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
  const floorMat = useRef<THREE.ShaderMaterial>(null)
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const halos = useRef<(THREE.Mesh | null)[]>([])
  const portals = useRef<(THREE.LineSegments | null)[]>([])
  const outerPortals = useRef<(THREE.LineSegments | null)[]>([])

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
          uSecondaryColor: { value: new THREE.Color(FALLBACK_SECONDARY) },
          uHasTexture: { value: 0 },
        },
        haloUniforms: {
          uTime: { value: 0 },
          uOpacity: { value: index === 0 ? 1 : 0.25 },
          uActiveFocus: { value: index === 0 ? 1 : 0 },
          uTouchStrength: { value: 0 },
          uAccentColor: { value: new THREE.Color(FALLBACK_ACCENT) },
          uSecondaryColor: { value: new THREE.Color(FALLBACK_SECONDARY) },
        },
        fx: { touch: 0, hover: 0 } as PanelFx,
      })),
    [photos],
  )

  const sky = useMemo(
    () => ({
      uBackgroundColor: { value: new THREE.Color('#05040b') },
      uBlob1Color: { value: new THREE.Color('#1b1230') },
      uBlob2Color: { value: new THREE.Color('#182a4a') },
      uAccentColor: { value: new THREE.Color(FALLBACK_ACCENT) },
      uSecondaryColor: { value: new THREE.Color(FALLBACK_SECONDARY) },
      uTime: { value: 0 },
      uVelocityIntensity: { value: 0 },
      uDepthProgress: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    }),
    [],
  )

  const floorUniforms = useMemo(
    () => ({
      uFocalZ: { value: 0 },
      uFocalX: { value: 0 },
      uTime: { value: 0 },
      uGap: { value: GAP },
      uVelocityIntensity: { value: 0 },
      uAccentColor: { value: new THREE.Color(FALLBACK_ACCENT) },
      uSecondaryColor: { value: new THREE.Color(FALLBACK_SECONDARY) },
    }),
    [],
  )

  const moods = useRef(
    panels.map(() => moodFrom(new THREE.Color(FALLBACK_ACCENT), new THREE.Color(FALLBACK_SECONDARY))),
  )

  const panelUniforms = (index: number) =>
    (meshes.current[index]?.material as THREE.ShaderMaterial | undefined)?.uniforms ??
    panels[index].uniforms

  // ── ảnh: ưu tiên tải trước 5 tấm đầu để vào mượt, phần còn lại tải nối tiếp ──
  const live = mode !== 'out'
  useEffect(() => {
    if (!live) return
    let alive = true
    const loader = new THREE.TextureLoader()
    const loaded: THREE.Texture[] = []
    const timers: number[] = []
    const loadOne = (photo: Photo, index: number) => {
      if (!alive) return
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
          const secondary = accent ? secondaryFromTexture(tex, accent) : null
          if (accent) moods.current[index] = moodFrom(accent, secondary ?? accent)
          for (const uniforms of targets) {
            uniforms.uTexture.value = tex
            uniforms.uHasTexture.value = 1
            if (image?.width && image?.height) {
              uniforms.uTextureSize.value.set(image.width, image.height)
              const imgAspect = image.width / image.height
              if (imgAspect < 0.95) {
                const targetH = 3.18
                const targetW = Math.max(1.45, Math.min(PLANE_W, targetH * imgAspect))
                uniforms.uPlaneSize.value.set(targetW, targetH)
                panels[index].frameScale = [targetW / PLANE_W, targetH / PLANE_H]
              } else {
                const targetW = PLANE_W
                const targetH = Math.max(2.38, Math.min(3.18, targetW / imgAspect))
                uniforms.uPlaneSize.value.set(targetW, targetH)
                panels[index].frameScale = [targetW / PLANE_W, targetH / PLANE_H]
              }
            }
            if (accent) uniforms.uAccentColor.value.copy(accent)
            if (secondary) uniforms.uSecondaryColor.value.copy(secondary)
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
    }

    photos.forEach((photo, index) => {
      if (index < 5) {
        loadOne(photo, index)
      } else {
        const delay = Math.floor((index - 5) / 4) * 90 + 40
        const id = window.setTimeout(() => loadOne(photo, index), delay)
        timers.push(id)
      }
    })
    return () => {
      alive = false
      timers.forEach((id) => window.clearTimeout(id))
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

  // ── nhập liệu: cuộn, vuốt, phím mũi tên ───────────────────────────────────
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
    const key = (event: KeyboardEvent) => {
      if (event.repeat) return
      const step = 1 / Math.max(1, count - 1)
      if (event.code === 'ArrowDown' || event.code === 'ArrowRight' || event.code === 'PageDown') {
        move(step)
        snap()
      } else if (event.code === 'ArrowUp' || event.code === 'ArrowLeft' || event.code === 'PageUp') {
        move(-step)
        snap()
      }
    }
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
    window.addEventListener('keydown', key)
    window.addEventListener('pointermove', pointer, { passive: true })
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', drag)
      window.removeEventListener('touchend', up)
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointermove', pointer)
      window.clearTimeout(idle)
    }
  }, [live, count, move, snap])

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

  // ── khung laser đồng tâm & dải sáng theo con trỏ ─────────────────────────
  const portalGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.15, 3.35)),
    [],
  )
  const outerPortalGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.PlaneGeometry(7.35, 4.75)),
    [],
  )
  useEffect(
    () => () => {
      portalGeo.dispose()
      outerPortalGeo.dispose()
    },
    [portalGeo, outerPortalGeo],
  )

  const trail = useMemo(() => new CursorTrail(), [])
  useEffect(() => () => trail.dispose(), [trail])

  const hdrScratch = useMemo(() => new THREE.Color(), [])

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
    camera.position.set(r.smooth.x * 0.45, r.smooth.y * 0.24, camZ)
    camera.lookAt(r.smooth.x * 0.14, r.smooth.y * 0.08, focalZ - 3.6)
    camera.rotation.z += THREE.MathUtils.clamp(-r.smooth.x * 0.015 - r.velocity * 0.01, -0.025, 0.025)
    const warpFov = FOV + Math.min(4.2, Math.abs(r.velocity) * 3.1)
    if (Math.abs(camera.fov - warpFov) > 0.02) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, warpFov, 0.14)
      camera.updateProjectionMatrix()
    }

    // ── 4. Màu hai tông của nền & sàn trộn theo tấm đang ở trước mắt ──────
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
    skyU.uSecondaryColor.value.copy(a.secondary).lerp(b.secondary, blend)
    skyU.uTime.value = state.clock.elapsedTime
    skyU.uVelocityIntensity.value = Math.min(Math.abs(r.velocity), 1)
    skyU.uDepthProgress.value = progress
    skyU.uPointer.value.copy(r.smooth)

    const activeIdx = Math.round(raw)
    const floorU = floorMat.current?.uniforms ?? floorUniforms
    floorU.uFocalZ.value = focalZ
    floorU.uFocalX.value = meshes.current[activeIdx]?.position.x ?? 0
    floorU.uTime.value = state.clock.elapsedTime
    floorU.uVelocityIntensity.value = Math.min(Math.abs(r.velocity), 1)
    floorU.uAccentColor.value.copy(skyU.uAccentColor.value)
    floorU.uSecondaryColor.value.copy(skyU.uSecondaryColor.value)

    // ── 5. Từng tấm & hai lớp khung laser kiến trúc ─────────────────────
    const mobile = typeof window !== 'undefined' && window.innerWidth < 768
    const baseScale = mobile ? 0.68 : 1
    const spread = mobile ? 0.24 : 1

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
      // Ẩn mềm cả những tấm quá xa ở chiều sâu lẫn những tấm đã trôi ra sau lưng
      let opacity = 1
      if (dist > 0.65) {
        opacity = THREE.MathUtils.clamp(1 - (dist - 0.65) / 1.85, 0, 1)
      } else if (dist < -2.4) {
        opacity = THREE.MathUtils.clamp(1 - (-dist - 2.4) / 18.5, 0, 1)
      }
      const focus = THREE.MathUtils.clamp(1 - Math.abs(dist) / (GAP * 0.85), 0, 1)

      u.uTime.value = state.clock.elapsedTime
      u.uScrollVelocity.value = r.velocity
      u.uTouchStrength.value = THREE.MathUtils.lerp(u.uTouchStrength.value, panel.fx.touch, 0.12)
      u.uHover.value = THREE.MathUtils.lerp(u.uHover.value, panel.fx.hover, 0.1)
      u.uOpacity.value = THREE.MathUtils.lerp(u.uOpacity.value, opacity, 0.16)
      u.uActiveFocus.value = THREE.MathUtils.lerp(u.uActiveFocus.value, focus, 0.14)
      if (u.uClickPulse.value < 1) {
        u.uClickPulse.value = Math.min(1, u.uClickPulse.value + dt * 1.35)
      }

      // Tấm đang lấy nét tự lướt gọn về trung tâm sân khấu; tấm chờ nghiêng nhẹ hướng vào lòng hành lang
      const centerPull = 1 - focus * 0.65
      const targetX = panel.offset[0] * spread * centerPull
      const targetY =
        panel.offset[1] * (1 - focus * 0.45) +
        Math.sin(state.clock.elapsedTime * 0.85 + index * 1.45) * 0.042
      mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, targetX, 0.12)
      mesh.position.y = targetY

      if (panel.fx.touch < 0.5) {
        const inwardYaw = -Math.sign(panel.offset[0]) * 0.095 * (1 - focus)
        mesh.rotation.x = THREE.MathUtils.lerp(
          mesh.rotation.x,
          Math.cos(state.clock.elapsedTime * 0.52 + index * 1.3) * 0.018,
          0.06,
        )
        mesh.rotation.y = THREE.MathUtils.lerp(
          mesh.rotation.y,
          inwardYaw + Math.sin(state.clock.elapsedTime * 0.65 + index) * 0.028,
          0.07,
        )
      }

      const heroBoost = 1 + focus * 0.05
      mesh.scale.set(
        baseScale * panel.frameScale[0] * heroBoost,
        baseScale * panel.frameScale[1] * heroBoost,
        1,
      )

      // Quầng sáng hào quang sau lưng tấm ảnh + hai khung laser đồng tâm
      const panelMood = moods.current[index]
      const halo = halos.current[index]
      if (halo) {
        halo.position.x = mesh.position.x
        halo.position.y = mesh.position.y
        halo.rotation.x = mesh.rotation.x
        halo.rotation.y = mesh.rotation.y
        halo.scale.set(
          baseScale * panel.frameScale[0] * heroBoost * 1.48,
          baseScale * panel.frameScale[1] * heroBoost * 1.54,
          1,
        )
        const hMat = halo.material as THREE.ShaderMaterial | undefined
        const hu = hMat?.uniforms ?? panel.haloUniforms
        hu.uTime.value = state.clock.elapsedTime
        hu.uOpacity.value = u.uOpacity.value
        hu.uActiveFocus.value = u.uActiveFocus.value
        hu.uTouchStrength.value = u.uTouchStrength.value
        hu.uAccentColor.value.copy(panelMood.accent)
        hu.uSecondaryColor.value.copy(panelMood.secondary)
      }

      const portal = portals.current[index]
      if (portal) {
        portal.position.x = mesh.position.x * 0.65
        portal.position.y = mesh.position.y * 0.65
        portal.scale.set(
          baseScale * Math.max(0.56, panel.frameScale[0]) * (1 + focus * 0.05),
          baseScale * panel.frameScale[1] * (1 + focus * 0.05),
          1,
        )
        const material = portal.material as THREE.LineBasicMaterial
        const pVis = opacity * (0.16 + focus * 0.7)
        material.opacity = THREE.MathUtils.lerp(material.opacity, pVis, 0.16)
        hdrScratch.copy(panelMood.accent).multiplyScalar(1.35 + focus * 1.55)
        material.color.lerp(hdrScratch, 0.15)
      }

      const outer = outerPortals.current[index]
      if (outer) {
        outer.scale.set(
          baseScale * Math.max(0.75, panel.frameScale[0] * 0.92 + 0.12),
          baseScale * (panel.frameScale[1] * 0.9 + 0.12),
          1,
        )
        const outerMat = outer.material as THREE.LineBasicMaterial
        outerMat.opacity = THREE.MathUtils.lerp(
          outerMat.opacity,
          opacity * (0.06 + focus * 0.22),
          0.14,
        )
        hdrScratch.copy(panelMood.secondary).multiplyScalar(1.25 + focus * 0.95)
        outerMat.color.lerp(hdrScratch, 0.12)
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
  const spread = mobile ? 0.24 : 1
  const scale = mobile ? 0.68 : 1
  const floorLen = count * GAP + 34

  return (
    <group ref={root} visible={arrived}>
      {/* 1. Nền khí quyển: tấm phủ toàn màn hình, vẽ trước tất cả. */}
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

      {/* 2. Sàn kính đường dẫn ánh sáng chạy suốt hành lang. */}
      <mesh
        position={[0, -2.32, -(count * GAP) * 0.5 - 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={-20}
      >
        <planeGeometry args={[26, floorLen]} />
        <shaderMaterial
          ref={floorMat}
          vertexShader={FLOOR_VERTEX}
          fragmentShader={FLOOR_FRAGMENT}
          uniforms={floorUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 3. Hai lớp khung laser kiến trúc cho từng tấm. */}
      {panels.map((_panel, index) => (
        <group key={`portal-pair-${index}`}>
          <lineSegments
            ref={(node) => {
              portals.current[index] = node
            }}
            position={[0, 0, -index * GAP - 0.35]}
            geometry={portalGeo}
          >
            <lineBasicMaterial
              color={FALLBACK_ACCENT}
              transparent
              opacity={0.22}
              toneMapped={false}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </lineSegments>
          <lineSegments
            ref={(node) => {
              outerPortals.current[index] = node
            }}
            position={[0, 0, -index * GAP - 0.95]}
            geometry={outerPortalGeo}
          >
            <lineBasicMaterial
              color={FALLBACK_SECONDARY}
              transparent
              opacity={0.08}
              toneMapped={false}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </lineSegments>
        </group>
      ))}

      {/* 4. Bụi sương bokeh thể tích & tia sáng dọc hành lang. */}
      <Dust count={650} accent={sky.uAccentColor} spread={count * GAP} />
      <CorridorSparks secondary={sky.uSecondaryColor} spread={count * GAP} />

      {/* 4.5. Quầng sáng hào quang sau từng tấm ảnh. */}
      {panels.map((panel, index) => (
        <mesh
          key={`halo-${index}`}
          ref={(node) => {
            halos.current[index] = node
          }}
          position={[panel.offset[0] * spread, panel.offset[1], -index * GAP - 0.08]}
          scale={[scale * 1.48, scale * 1.54, 1]}
          renderOrder={-5}
        >
          <planeGeometry args={[PLANE_W, PLANE_H]} />
          <shaderMaterial
            vertexShader={HALO_VERTEX}
            fragmentShader={HALO_FRAGMENT}
            uniforms={panel.haloUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}

      {/* 5. Tấm ảnh monolith. */}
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

      {/* 6. Dải sáng đi theo con trỏ. */}
      <primitive object={trail.group} />
    </group>
  )
}

/** Bụi sương bokeh: 650 hạt sáng tròn mềm cộng sáng, đổi màu theo tấm đang mở. */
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
  const bokehMap = useMemo(() => createBokehTexture(), [])
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 19
      positions[i * 3 + 1] = (Math.random() - 0.5) * 11.5
      positions[i * 3 + 2] = 6 - Math.random() * (spread + 10)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geo
  }, [count, spread])
  useEffect(
    () => () => {
      geometry.dispose()
      bokehMap?.dispose()
    },
    [geometry, bokehMap],
  )

  useFrame((state) => {
    if (!points.current) return
    const t = state.clock.elapsedTime
    points.current.rotation.z = t * 0.018
    points.current.position.x = Math.sin(t * 0.25) * 0.28
    points.current.position.y = Math.cos(t * 0.32) * 0.18
    const material = points.current.material as THREE.PointsMaterial
    material.color.copy(accent.value).multiplyScalar(2.1)
  })

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        size={0.11}
        map={bokehMap}
        transparent
        opacity={0.62}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}

/** Hạt sáng rìa hành lang: tạo chiều sâu tốc độ và sắc độ thứ hai đối trọng với bụi chính. */
function CorridorSparks({
  secondary,
  spread,
}: {
  secondary: { value: THREE.Color }
  spread: number
}) {
  const points = useRef<THREE.Points>(null)
  const bokehMap = useMemo(() => createBokehTexture(), [])
  const geometry = useMemo(() => {
    const total = 180
    const positions = new Float32Array(total * 3)
    for (let i = 0; i < total; i += 1) {
      const side = i % 2 === 0 ? -1 : 1
      positions[i * 3] = side * (3.6 + Math.random() * 5.2)
      positions[i * 3 + 1] = (Math.random() - 0.5) * 7.5
      positions[i * 3 + 2] = 5 - Math.random() * (spread + 10)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geo
  }, [spread])
  useEffect(
    () => () => {
      geometry.dispose()
      bokehMap?.dispose()
    },
    [geometry, bokehMap],
  )

  useFrame((state) => {
    if (!points.current) return
    const t = state.clock.elapsedTime
    points.current.position.y = Math.sin(t * 0.4) * 0.14
    const material = points.current.material as THREE.PointsMaterial
    material.color.copy(secondary.value).multiplyScalar(2.3)
  })

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        size={0.14}
        map={bokehMap}
        transparent
        opacity={0.46}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}
