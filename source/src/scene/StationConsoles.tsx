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
import { ISLAND_PROJECTS, type PanelId } from '../content'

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
      detail: 'Thiết kế trải nghiệm, hệ thống game và nhịp dựng hình. Khám phá công việc qua dự án, không chỉ chức danh.',
      facts: ['TRẢI NGHIỆM', 'GAME / TƯƠNG TÁC', 'VIDEO / SÂN KHẤU'],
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
      detail: focus ? 'Đang chọn: '+EXHIBITS[focus].name+'. Mở hồ sơ để xem vai trò, cách làm và tư liệu gốc.' : 'Chọn công trình trên mô hình đảo hoặc duyệt hai nút bên dưới. Mỗi điểm mở hồ sơ dự án tương ứng.',
      facts: [String(ISLAND_PROJECTS.length)+' DỰ ÁN', String(nodes.length)+' ĐIỂM KHÁM PHÁ', 'MÔ HÌNH ĐẢO THẬT'],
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
      heading: 'Cùng làm điều có ý nghĩa.',
      detail: 'Xem sản phẩm, tìm hiểu cách làm hoặc kết nối cộng tác. Mỗi lựa chọn mở đúng kênh ở tab riêng.',
      facts: ['SẢN PHẨM', 'HẬU TRƯỜNG', 'KẾT NỐI'],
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
      child.position.y = 2.5 + Math.sin(t * 0.72 + i * 2.1) * 0.022
    })
  })

  return (
    <group ref={groupRef} name="station-editorial-panels">
      {cards.map((card, index) => (
        <group
          key={card.title}
          position={[Math.sin(card.angle) * 5.15, 2.5, Math.cos(card.angle) * 5.15]}
          rotation={[0, card.angle + Math.PI, 0]}
          userData={{consoleIndex:index}}
        >
          <mesh position={[0,0,-.025]}><planeGeometry args={[3.6,2.86]}/><meshBasicMaterial color="#08151e" transparent opacity={.96} depthWrite toneMapped={false}/></mesh>
          <SpatialGlass width={3.6} height={2.86} accent={card.color} variant="editorial" />
          {/* Recessed frame and offset spine give each pane architectural depth. */}
          <mesh position={[-1.87,0,-.075]}><boxGeometry args={[.045,2.7,.14]}/><meshStandardMaterial color="#243847" metalness={.85} roughness={.24}/></mesh>
          <mesh position={[0,-1.49,-.06]}><boxGeometry args={[3.7,.055,.16]}/><meshStandardMaterial color="#243847" metalness={.85} roughness={.24}/></mesh>
          {[-1,1].map(side=><mesh key={side} position={[side*1.72,1.3,.02]}><circleGeometry args={[.025,12]}/><meshBasicMaterial color={card.color}/></mesh>)}
          <group visible={!(panelOpen && panelSurface?.userData.consoleIndex===index)}>
          <SpatialRule length={3.12} position={[0, .15, 0.015]} color={card.color} opacity={0.28} />
          <Suspense fallback={null}>
            <PanelText width={3.06} height={0.095} font={SPATIAL_FONT} fontSize={0.056} anchorX="left" position={[-1.54, 1.15, 0.025]} color={card.color}>
              {'0' + (index + 1) + ' / ' + card.title}
            </PanelText>
            <PanelText width={3.06} height={0.40} font={SPATIAL_FONT} fontSize={0.205} anchorX="left" textAlign="left" position={[-1.54, .82, 0.025]} color="#f4f9fd">
              {card.heading}
            </PanelText>
            <PanelText width={3.06} height={0.30} font={SPATIAL_FONT} fontSize={0.079} anchorX="left" textAlign="left" position={[-1.54, .41, 0.025]} color="#b8ceda">
              {card.detail}
            </PanelText>
            {card.facts.map((fact,i)=><PanelText key={fact} font={SPATIAL_FONT} width={.97} height={.12} fontSize={.047} anchorX="center" position={[-1.03+i*1.03,.03,.025]} color={card.color}>{fact}</PanelText>)}
            <PanelText font={SPATIAL_FONT} width={3.06} height={.12} fontSize={.048} anchorX="left" position={[-1.54,-1.29,.025]} color="#8da9b9">{index===1?'CHỌN → XEM VAI TRÒ → KIỂM CHỨNG TƯ LIỆU':index===0?'LÊ QUỐC KHÁNH / SELECTED WORK & PROCESS':'LIÊN KẾT NGOÀI ↗ / BẠN CHỦ ĐỘNG CHỌN'}</PanelText>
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
                      x={col === 0 ? -.8 : .8}
                      y={-.34 - row * .33}
                      width={1.46}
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
                    y={-.34 - i * .33}
                    width={3.05}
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
