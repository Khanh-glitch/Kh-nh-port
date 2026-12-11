import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ComponentProps } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles as DreiSparkles } from '@react-three/drei'
import { useStore } from '../store'
import * as THREE from 'three'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { Hit } from './Hit'

export type GlassVariant = 'editorial' | 'cinema' | 'stage' | 'music' | 'tech' | 'hint' | 'welcome'

const VARIANT_ID: Record<GlassVariant, number> = {
  editorial: 0,
  cinema: 1,
  stage: 2,
  music: 3,
  tech: 4,
  hint: 5,
  welcome: 6,
}

/** Shared stage-programme veil: soft feathered atmospheric backing, oblique
 *  Fresnel glass sheen so grazing perspectives catch depth cleanly, subtle
 *  zone-tinted illumination, and restrained luminous registration marks.
 *  Zero extra canvases, zero hard neon slabs. */
export function SpatialGlass({
  width,
  height,
  accent,
  opacity = 1,
  variant = 'editorial',
}: {
  width: number
  height: number
  accent: string
  opacity?: number
  variant?: GlassVariant
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        uniforms: {
          uAccent: { value: new THREE.Color(accent) },
          uOpacity: { value: opacity },
          uVariant: { value: VARIANT_ID[variant] },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying float vGrazing;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 n = normalize(normalMatrix * normal);
            vec3 v = normalize(-mv.xyz);
            vGrazing = pow(1.0 - abs(dot(n, v)), 2.2);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          varying float vGrazing;
          uniform vec3 uAccent;
          uniform float uOpacity;
          uniform float uVariant;
          void main() {
            vec2 e = min(vUv, 1.0 - vUv);
            float fx = uVariant > 4.5 ? 0.08 : 0.055;
            float fy = uVariant > 4.5 ? 0.14 : 0.068;
            float veil = smoothstep(0.0, fx, e.x) * smoothstep(0.0, fy, e.y);

            // Base optical ink calibrated per exhibition zone so bloom behind
            // the glass never washes out foreground SDF typography.
            vec3 ink = vec3(0.011, 0.021, 0.036);
            if (uVariant > 0.5 && uVariant < 1.5) ink = vec3(0.022, 0.016, 0.014);      // cinema obsidian-sepia
            else if (uVariant >= 1.5 && uVariant < 2.5) ink = vec3(0.018, 0.014, 0.026); // stage velvet
            else if (uVariant >= 2.5 && uVariant < 3.5) ink = vec3(0.010, 0.018, 0.038); // music nocturnal
            else if (uVariant >= 3.5 && uVariant < 4.5) ink = vec3(0.008, 0.022, 0.030); // tech precision

            // Directional ambient wash evocative of floating stage spill.
            vec2 source = uVariant >= 1.5 && uVariant < 2.5 ? vec2(0.84, 1.02) : vec2(0.06, 0.94);
            float wash = exp(-length((vUv - source) * vec2(1.45, 0.95)) * (uVariant >= 1.5 && uVariant < 2.5 ? 3.1 : 4.2));
            float musicHalo = (uVariant >= 2.5 && uVariant < 3.5)
              ? exp(-length((vUv - vec2(0.5, 0.12)) * vec2(1.1, 1.8)) * 3.8) * 0.065
              : 0.0;

            // Delicate top-edge specular hairline & grazing Fresnel edge lift.
            float edgeBand = smoothstep(0.026, 0.0, min(e.x, e.y)) * veil;
            float topDatum = smoothstep(0.009, 0.0, 1.0 - vUv.y) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.42, vUv.x);
            float bottomDatum = (uVariant > 0.5 && uVariant < 1.5)
              ? smoothstep(0.008, 0.0, vUv.y) * smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.25, vUv.x) * 0.18
              : 0.0;

            vec3 col = ink
              + uAccent * (wash * 0.095 + musicHalo + topDatum * 0.34 + bottomDatum + edgeBand * vGrazing * 0.42)
              + vec3(0.75, 0.88, 0.96) * (vGrazing * 0.045 * veil);

            // Slightly stronger core backing guarantees comfortable readability.
            float core = smoothstep(0.0, 0.22, e.x) * smoothstep(0.0, 0.22, e.y);
            float alpha = veil * (0.80 + 0.11 * core) * uOpacity;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  material.uniforms.uAccent.value.set(accent)
  material.uniforms.uOpacity.value = opacity
  material.uniforms.uVariant.value = VARIANT_ID[variant]

  const isCompact = variant === 'hint' || variant === 'welcome'
  const spineH = variant === 'stage' ? height * 0.56 : isCompact ? height * 0.52 : height * 0.36
  const spineY = variant === 'stage' ? height * 0.14 : isCompact ? 0 : height * 0.24

  return (
    <group name="spatial-editorial-glass">
      <mesh material={material} renderOrder={10}>
        <planeGeometry args={[width, height]} />
      </mesh>
      {/* Leading luminous blade anchored in negative space. */}
      <mesh renderOrder={11} position={[-width * 0.458, spineY, 0.008]}>
        <planeGeometry args={[isCompact ? 0.006 : 0.0075, spineH]} />
        <meshBasicMaterial color={accent} transparent opacity={0.88 * opacity} toneMapped={false} depthWrite={false} />
      </mesh>
      {/* Minimal corner registration ticks for architectural tech/cinema framing. */}
      {(variant === 'tech' || variant === 'cinema') &&
        ([-1, 1] as const).map((sx) => (
          <mesh key={sx} renderOrder={11} position={[sx * width * 0.468, height * 0.462, 0.008]}>
            <planeGeometry args={[0.045, 0.0035]} />
            <meshBasicMaterial color={accent} transparent opacity={0.48 * opacity} toneMapped={false} depthWrite={false} />
          </mesh>
        ))}
    </group>
  )
}

/** Tapered gradient hairline divider — melts gently into glass without hard ends. */
export function SpatialRule({
  length,
  thickness = 0.0035,
  vertical = false,
  position = [0, 0, 0.012],
  color = '#a6d8cc',
  opacity = 0.32,
}: {
  length: number
  thickness?: number
  vertical?: boolean
  position?: [number, number, number]
  color?: string
  opacity?: number
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
          uVert: { value: vertical ? 1 : 0 },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uVert;
          void main(){
            float t = uVert > 0.5 ? vUv.y : vUv.x;
            float fade = smoothstep(0.0, 0.16, t) * smoothstep(1.0, 0.84, t);
            gl_FragColor = vec4(uColor, fade * uOpacity);
          }
        `,
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])
  mat.uniforms.uColor.value.set(color)
  mat.uniforms.uOpacity.value = opacity
  mat.uniforms.uVert.value = vertical ? 1 : 0
  return (
    <mesh position={position} material={mat} renderOrder={11}>
      <planeGeometry args={vertical ? [thickness, length] : [length, thickness]} />
    </mesh>
  )
}

export function SpatialAction({
  id,
  label,
  onClick,
  x = 0,
  y = 0,
  width = 1,
  accent = '#9cf0dc',
  hint = 'Chọn · E / Esc để đóng',
  align = 'left',
  opacity = 1,
}: {
  id: string
  label: string
  onClick: () => void
  x?: number
  y?: number
  width?: number
  accent?: string
  hint?: string
  align?: 'left' | 'center'
  opacity?: number
}) {
  const hovered = useStore((s) => s.hover?.label === label)
  const grp = useRef<THREE.Group>(null)
  const lineRef = useRef<THREE.Mesh>(null)
  const washRef = useRef<THREE.MeshBasicMaterial>(null)
  const hoverVal = useRef(0)

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-12 * Math.min(dt, 0.05))
    hoverVal.current += ((hovered ? 1 : 0) - hoverVal.current) * k
    const h = hoverVal.current
    if (grp.current) grp.current.position.z = 0.032 + h * 0.018
    if (lineRef.current) {
      lineRef.current.scale.x = 0.24 + h * 0.76
      lineRef.current.position.x = align === 'left' ? -width * 0.5 * (1 - lineRef.current.scale.x) : 0
      const m = lineRef.current.material as THREE.MeshBasicMaterial
      m.opacity = (0.3 + h * 0.7) * opacity
    }
    if (washRef.current) washRef.current.opacity = h * 0.13 * opacity
  })

  return (
    <group ref={grp} position={[x, y, 0.032]}>
      <mesh position={[0, 0, -0.002]} renderOrder={11}>
        <planeGeometry args={[width, 0.138]} />
        <meshBasicMaterial ref={washRef} color={accent} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.072, 0]} renderOrder={12}>
        <planeGeometry args={[width, 0.002]} />
        <meshBasicMaterial color={accent} transparent opacity={0.18 * opacity} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={lineRef} position={[0, -0.072, 0.001]} renderOrder={12}>
        <planeGeometry args={[width, 0.0042]} />
        <meshBasicMaterial color={accent} transparent opacity={0.3 * opacity} toneMapped={false} depthWrite={false} />
      </mesh>
      <Suspense fallback={null}>
        <PanelText
          width={width - 0.04}
          height={0.11}
          font={SPATIAL_FONT}
          fontSize={0.054}
          anchorX={align}
          textAlign={align}
          position={[align === 'left' ? -width / 2 + 0.016 : 0, 0.002, 0.006]}
          color={hovered ? '#ffffff' : accent}
          fillOpacity={opacity}
        >
          {label}
        </PanelText>
      </Suspense>
      <Hit id={id} label={label} hint={hint} maxDist={12} size={[width, 0.158, 0.04]} onClick={onClick} />
    </group>
  )
}

/** Preserve Drei's particle geometry, animation, density and glow while fixing
 * its unbounded 0.05/r - 0.1 alpha. Negative corner alpha darkens an HDR sky
 * into visible squares; r=0 can also produce non-finite values before bloom. */
export function OpticalSparkles(props: ComponentProps<typeof DreiSparkles>) {
  const points=useRef<THREE.Points>(null)
  useLayoutEffect(()=>{
    const material=points.current?.material as THREE.ShaderMaterial|undefined
    if(!material)return
    if(material.userData.opticalRadialAlpha)return
    const original='float strength = 0.05 / distanceToCenter - 0.1;'
    if(!material.fragmentShader.includes(original))throw new Error('Sparkle shader contract changed; review radial alpha before shipping')
    material.fragmentShader=material.fragmentShader.replace(original,`float strength = clamp(0.05 / max(distanceToCenter, 0.0001) - 0.1, 0.0, 1.0);
          if (strength <= 0.0) discard;`)
    material.userData.opticalRadialAlpha=true
    material.needsUpdate=true
  },[props.count,props.scale])
  return <DreiSparkles {...props} ref={points}/>
}
