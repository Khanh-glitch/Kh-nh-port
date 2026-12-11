import { Suspense, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { PROFILES, EXHIBIT_LIST, EXHIBITS, openExternal } from '../layout'
import { openPanel, attachPanelSurface, panelSurface } from './Player'
import { useStation } from './Station'
import { useStore } from '../store'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { SpatialGlass, SpatialAction, SpatialRule } from './SpatialGlass'
import type { PanelId } from '../content'

const panels: Record<string, PanelId> = {
  orb: 'orb',
  piano: 'piano',
  rubik: 'rubik',
  robot: 'robot',
  cinema: 'cinema',
  stage: 'stage',
  products: 'products',
  beacon: 'beacon',
  station: 'about',
}
const nodes = EXHIBIT_LIST.filter((e) => e.id !== 'station')

/** Shared with the floating stage-programme dossier: three suspended architectural
 *  editorial panes encircling the central miniature island without kiosk desks. */
export function StationConsoles() {
  const focus = useStation((s) => s.focus)
  const panelOpen=useStore(s=>s.panel!==null)
  const groupRef = useRef<THREE.Group>(null)
  const cycle = (direction: number) => {
    const i = nodes.findIndex((e) => e.id === useStation.getState().focus)
    useStation.getState().setFocus(nodes[(i + direction + nodes.length) % nodes.length].id)
  }
  const links = Object.entries(PROFILES).filter(([, p]) => p.confirmed)
  const cards = [
    {
      angle: Math.PI / 2,
      title: 'CREATOR',
      heading: 'Lê Quốc Khánh',
      detail: 'UX Creator · Game Product · Video Editor',
      color: '#8ff2d5',
      grid: false,
      actions: [
        { label: '01 · HỒ SƠ CÁ NHÂN', run: () => openPanel('about') },
        { label: '02 · PRODUCT LAB', run: () => openPanel('products') },
        { label: '03 · MINI CINEMA', run: () => openPanel('cinema') },
      ],
    },
    {
      angle: Math.PI / 2 + (Math.PI * 2) / 3,
      title: 'EXPLORE',
      heading: focus ? EXHIBITS[focus].name : 'Bắt đầu khám phá',
      detail: 'Bàn mô hình phản chiếu đảo thật · chọn công trình để mở hồ sơ',
      color: '#92d4ff',
      grid: false,
      actions: [
        { label: '‹  CÔNG TRÌNH TRƯỚC', run: () => cycle(-1) },
        { label: 'CÔNG TRÌNH TIẾP  ›', run: () => cycle(1) },
        { label: focus ? 'MỞ HỒ SƠ · ' + EXHIBITS[focus].name : 'MỞ TỔNG QUAN', run: () => openPanel(focus ? panels[focus] : 'about') },
      ],
    },
    {
      angle: Math.PI / 2 + (Math.PI * 4) / 3,
      title: 'CONNECT',
      heading: 'Kênh chính thức',
      detail: 'Mở trực tiếp khi bạn chọn · không rời không gian hiện tại',
      color: '#ffd396',
      grid: links.length > 3,
      actions: links.map(([name, p]) => ({ label: name.toUpperCase() + '  ↗', run: () => openExternal(p.url) })),
    },
  ]

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = clock.elapsedTime
    groupRef.current.children.forEach((child, i) => {
      child.position.y = 2.26 + Math.sin(t * 0.72 + i * 2.1) * 0.022
    })
  })

  return (
    <group ref={groupRef} name="station-editorial-panels">
      {cards.map((card, index) => (
        <group
          key={card.title}
          position={[Math.sin(card.angle) * 4.7, 2.26, Math.cos(card.angle) * 4.7]}
          rotation={[0, card.angle + Math.PI, 0]}
          userData={{consoleIndex:index}}
        >
          <SpatialGlass width={2.88} height={1.96} accent={card.color} variant="editorial" />
          <group visible={!(panelOpen && panelSurface?.userData.consoleIndex===index)}>
          <SpatialRule length={2.36} position={[0, 0.08, 0.015]} color={card.color} opacity={0.28} />
          <Suspense fallback={null}>
            <PanelText width={2.26} height={0.095} font={SPATIAL_FONT} fontSize={0.056} anchorX="left" position={[-1.16, 0.76, 0.025]} color={card.color}>
              {'0' + (index + 1) + ' / ' + card.title}
            </PanelText>
            <PanelText width={2.26} height={0.29} font={SPATIAL_FONT} fontSize={0.168} anchorX="left" textAlign="left" position={[-1.16, 0.48, 0.025]} color="#f4f9fd">
              {card.heading}
            </PanelText>
            <PanelText width={2.26} height={0.15} font={SPATIAL_FONT} fontSize={0.068} anchorX="left" textAlign="left" position={[-1.16, 0.22, 0.025]} color="#b8ceda">
              {card.detail}
            </PanelText>
            {card.grid
              ? card.actions.map((action, i) => {
                  const col = i % 2
                  const row = Math.floor(i / 2)
                  return (
                    <SpatialAction
                      key={action.label}
                      id={'station-console-' + index + '-' + i}
                      label={action.label}
                      hint="Mở kênh gốc ↗"
                      x={col === 0 ? -0.59 : 0.59}
                      y={-0.12 - row * 0.255}
                      width={1.08}
                      accent={card.color}
                      onClick={()=>{action.run();if(useStore.getState().panel)attachPanelSurface(groupRef.current?.children[index]??null)}}
                    />
                  )
                })
              : card.actions.map((action, i) => (
                  <SpatialAction
                    key={action.label}
                    id={'station-console-' + index + '-' + i}
                    label={action.label}
                    hint="Click hoặc nhấn E"
                    x={0}
                    y={-0.12 - i * 0.26}
                    width={2.28}
                    accent={card.color}
                    onClick={()=>{action.run();if(useStore.getState().panel)attachPanelSurface(groupRef.current?.children[index]??null)}}
                  />
                ))}
          </Suspense>
          </group>
        </group>
      ))}
    </group>
  )
}
