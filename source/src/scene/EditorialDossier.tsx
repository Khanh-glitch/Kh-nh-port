import { Suspense, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useStore } from '../store'
import { PANELS, type PanelId } from '../content'
import { openExternal } from '../layout'
import { closePanel } from './Player'
import { SpatialGlass, SpatialAction, SpatialRule, type GlassVariant } from './SpatialGlass'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { Hit } from './Hit'

function variantFor(id: PanelId): GlassVariant {
  if (id === 'cinema') return 'cinema'
  if (id === 'stage' || id === 'orb') return 'stage'
  if (id === 'piano') return 'music'
  if (['products', 'robot', 'apex', 'ragnarok', 'heroes', 'ripple', 'vng'].includes(id)) return 'tech'
  return 'editorial'
}

/** One anchored architectural editorial composition matching the floating stage
 *  programme aesthetic. Opening it preserves both look AND walking freedom;
 *  strolling far past the anchored veil softly dissolves and closes it. */
export function EditorialDossier() {
  const id = useStore((s) => s.panel)
  const hoverLabel = useStore((s) => s.hover?.label ?? null)
  const { camera, size } = useThree()
  const root = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const anchorPos = useRef(new THREE.Vector3())
  const reveal = useRef(0)
  const [page, setPage] = useState(0)
  const [tab, setTab] = useState<'story' | 'works'>('story')
  const [fade, setFade] = useState(1)
  const lastFade = useRef(1)
  const panel = id ? PANELS[id] : null
  const narrow = size.width / size.height < 1.1
  const width = narrow ? 1.68 : 3.12
  const height = 2.02
  const pages = panel ? Math.max(1, Math.ceil(panel.items.length / 3)) : 1

  useEffect(() => {
    setPage(0)
    setTab('story')
    setFade(1)
    lastFade.current = 1
    if (!panel || !root.current) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    reveal.current = reduced ? 1 : 0.08
    const direction = new THREE.Vector3()
    camera.getWorldDirection(direction)
    root.current.position.copy(camera.position).addScaledVector(direction,2.4)
    anchorPos.current.copy(root.current.position)
    root.current.quaternion.copy(camera.quaternion)
  }, [panel, camera])

  // Keyboard pagination ([ / ]) forwarded cleanly while a dossier is open.
  useEffect(() => {
    if (!panel || pages <= 1) return
    const onPage = (event: Event) => {
      const step = Number((event as CustomEvent<number>).detail)
      if (step === -1 || step === 1) setPage((p) => (p + step + pages) % pages)
    }
    window.addEventListener('orbita-dossier-page', onPage)
    return () => window.removeEventListener('orbita-dossier-page', onPage)
  }, [panel, pages])

  useFrame((_, dtRaw) => {
    if (!root.current || !panel) return
    const dt = Math.min(dtRaw, 0.05)
    reveal.current += (1 - reveal.current) * (1 - Math.exp(-12 * dt))
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 58
    const viewH = 4.96 * Math.tan(THREE.MathUtils.degToRad(fov / 2))
    const baseScale = Math.min(1, (viewH * 0.87) / height, (viewH * (size.width / Math.max(1, size.height)) * 0.91) / width)
    root.current.scale.setScalar(baseScale * (0.94 + reveal.current * 0.06))
    if (inner.current) inner.current.position.y = -(1 - reveal.current) * 0.065

    // Walking freely past ~8.6m releases the anchored dossier naturally instead of pinning the sky.
    const dist = camera.position.distanceTo(anchorPos.current)
    if (dist > 8.6) {
      closePanel(true)
      return
    }
    const nextFade = dist <= 5.4 ? 1 : THREE.MathUtils.clamp(1 - (dist - 5.4) / 3.0, 0.12, 1)
    if (Math.abs(nextFade - lastFade.current) > 0.04) {
      lastFade.current = nextFade
      setFade(nextFade)
    }
  })

  const type = (text: string, x: number, y: number, w: number, h: number, fontSize: number, color = '#ecf4f8') => (
    <PanelText font={SPATIAL_FONT}
      fontSize={fontSize}
      width={w}
      height={h}
      anchorX="left"
      anchorY="top"
      textAlign="left"
      position={[x, y, 0.024]}
      color={color}
      fillOpacity={fade}
    >
      {text}
    </PanelText>
  )
  if (!panel) return null

  const left = narrow ? -0.68 : -1.31
  const right = narrow ? -0.68 : 0.25
  const colW = narrow ? 1.36 : 1.34
  const variant = variantFor(panel.id)

  return (
    <group ref={root} name="editorial-dossier">
     <group ref={inner}>
      <SpatialGlass width={width} height={height} accent={panel.accent} opacity={fade} variant={variant} />
      {/* Subtle architectural grid hairlines separating header, columns, stats, and footer. */}
      <SpatialRule length={width * 0.86} position={[0, 0.69, 0.014]} color={panel.accent} opacity={0.28 * fade} />
      {!narrow && <SpatialRule vertical length={1.26} position={[0.11, -0.02, 0.014]} color={panel.accent} opacity={0.22 * fade} />}
      <SpatialRule length={width * 0.86} position={[0, -0.87, 0.014]} color="#b4ced8" opacity={0.14 * fade} />

      <Suspense fallback={null}>
        {type(panel.kicker, left, 0.84, narrow ? 1.0 : 2.1, 0.085, 0.048, panel.accent)}
        <SpatialAction
          id="panel-close"
          label="Đóng ×"
          hint="E / Esc để đóng"
          align="center"
          x={width / 2 - 0.30}
          y={0.81}
          width={0.34}
          accent={panel.accent}
          opacity={fade}
          onClick={() => closePanel(true)}
        />

        {(!narrow || tab === 'story') && (
          <>
            {type(panel.title, left, 0.61, colW, 0.30, 0.168, '#f5fafd')}
            {type(panel.subtitle, left, 0.24, colW, 0.22, 0.075, '#d1e4ec')}
            {panel.body.length > 0 && type(panel.body.join('\n\n'), left, -0.02, colW, 0.36, 0.058, '#aec5d2')}
            {panel.stats.length > 0 && (
              <>
                <SpatialRule length={colW} position={[left + colW / 2, -0.43, 0.014]} color={panel.accent} opacity={0.2 * fade} />
                {panel.stats.slice(0, 3).map((s, i) => (
                  <group key={s.k}>
                    {type(s.v, left + i * 0.455, -0.48, 0.42, 0.125, 0.102, panel.accent)}
                    {type(s.k, left + i * 0.455, -0.615, 0.42, 0.09, 0.041, '#b6cbd7')}
                  </group>
                ))}
              </>
            )}
            {panel.action && (
              <SpatialAction
                id="panel-original"
                label={panel.action.label + ' ↗'}
                hint="Mở liên kết gốc ở tab mới"
                x={left + colW / 2}
                y={-0.76}
                width={colW}
                accent={panel.accent}
                opacity={fade}
                onClick={() => openExternal(panel.action!.url)}
              />
            )}
          </>
        )}

        {(!narrow || tab === 'works') && (
          <>
            {type('KHÁM PHÁ', right, 0.60, 1.24, 0.09, 0.048, panel.accent)}
            {panel.items.slice(page*3,page*3+3).map((item, i) => {
              const hot = Boolean(item.url) && hoverLabel === item.name
              return (
                <group key={page + ':' + i} position={[0, -i * 0.385, hot ? 0.016 : 0]}>
                  {hot && (
                    <mesh position={[right + 0.64, 0.25, 0.016]} renderOrder={11}>
                      <planeGeometry args={[1.3, 0.34]} />
                      <meshBasicMaterial color={panel.accent} transparent opacity={0.12 * fade} toneMapped={false} depthWrite={false} />
                    </mesh>
                  )}
                  <mesh position={[right - 0.032, 0.27, 0.018]} renderOrder={12}>
                    <planeGeometry args={[hot ? 0.009 : 0.004, hot ? 0.28 : 0.16]} />
                    <meshBasicMaterial color={panel.accent} transparent opacity={(hot ? 0.95 : 0.34) * fade} toneMapped={false} depthWrite={false} />
                  </mesh>
                  {type(String(page * 3 + i + 1).padStart(2, '0') + ' / ' + item.meta.replace(/^\d{2}\s*[·/\-]\s*/, ''), right, 0.42, 1.26, 0.075, 0.037, panel.accent)}
                  {type(item.name + (item.url ? ' ↗' : ''), right, 0.32, 1.26, 0.125, 0.076, hot ? '#ffffff' : '#eef6fa')}
                  {item.desc && type(item.desc, right, 0.175, 1.26, 0.135, 0.045, hot ? '#cfe2ec' : '#aac1cf')}
                  <SpatialRule length={1.26} position={[right + 0.63, 0.07, 0.014]} color={hot ? panel.accent : '#9ab9c8'} opacity={(hot ? 0.62 : 0.14) * fade} />
                  {item.url && (
                    <Hit
                      id={'panel-item-' + (page * 3 + i)}
                      label={item.name}
                      hint="Mở tư liệu gốc ↗"
                      size={[1.28, 0.34, 0.04]}
                      position={[right + 0.64, 0.25, 0.04]}
                      maxDist={12}
                      onClick={() => openExternal(item.url!)}
                    />
                  )}
                </group>
              )
            })}
            {pages > 1 && (
              <>
                <SpatialAction id="panel-prev" label="‹ Trước" hint="Phím [" x={right + 0.21} y={-0.76} width={0.40} accent={panel.accent} opacity={fade} onClick={() => setPage((page - 1 + pages) % pages)} />
                <group position={[right + 0.63, -0.76, 0.022]}>
                  {Array.from({ length: pages }).map((_, di) => (
                    <mesh key={di} position={[(di - (pages - 1) / 2) * 0.055, 0, 0]} renderOrder={12}>
                      <planeGeometry args={[di === page ? 0.032 : 0.012, 0.008]} />
                      <meshBasicMaterial color={panel.accent} transparent opacity={(di === page ? 0.95 : 0.3) * fade} toneMapped={false} depthWrite={false} />
                    </mesh>
                  ))}
                </group>
                <SpatialAction id="panel-next" label="Tiếp ›" hint="Phím ]" align="center" x={right + 1.05} y={-0.76} width={0.40} accent={panel.accent} opacity={fade} onClick={() => setPage((page + 1) % pages)} />
              </>
            )}
          </>
        )}

        {/* Quiet navigation continuity whisper inside the veil footer. */}
        <PanelText
          font={SPATIAL_FONT}
          fontSize={0.034}
          width={width * 0.84}
          height={0.065}
          anchorX="center"
          anchorY="middle"
          position={[0, -0.94, 0.022]}
          color="#98b4c2"
          fillOpacity={0.78 * fade}
        >
          {pages > 1 ? 'WASD vẫn di chuyển  ·  [ / ] đổi trang  ·  đi xa hoặc E / Esc để đóng' : 'WASD vẫn di chuyển  ·  đi xa hoặc nhấn E / Esc để đóng'}
        </PanelText>

        {narrow && (
          <SpatialAction
            id="panel-tab"
            label={tab === 'story' ? 'Khám phá →' : '← Câu chuyện'}
            align="center"
            x={0}
            y={-1.08}
            width={1.25}
            accent={panel.accent}
            opacity={fade}
            onClick={() => setTab(tab === 'story' ? 'works' : 'story')}
          />
        )}
      </Suspense>
     </group>
    </group>
  )
}
