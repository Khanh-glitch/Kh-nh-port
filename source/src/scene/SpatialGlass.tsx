import { Suspense, useEffect, useMemo } from 'react'
import { useStore } from '../store'
import * as THREE from 'three'
import { PanelText } from './PanelText'
import { SPATIAL_FONT } from './Label'
import { Hit } from './Hit'

/** Stage-programme vocabulary: a veil fading into space, luminous type,
 * a single fine accent and open action rows. No monitor case or opaque slab. */
export function SpatialGlass({width,height,accent,opacity=1}:{width:number;height:number;accent:string;opacity?:number}){
 const material=useMemo(()=>new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
  uniforms:{uAccent:{value:new THREE.Color(accent)},uOpacity:{value:opacity}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform vec3 uAccent;uniform float uOpacity;
   void main(){vec2 e=min(vUv,1.-vUv);float veil=smoothstep(0.,.075,e.x)*smoothstep(0.,.08,e.y);
   float glow=exp(-length((vUv-vec2(.04,.94))*vec2(2.,1.))*6.);
   gl_FragColor=vec4(vec3(.012,.024,.043)+uAccent*glow*.065,veil*.84*uOpacity);}`,
 }),[])
 useEffect(()=>()=>material.dispose(),[material])
 material.uniforms.uAccent.value.set(accent);material.uniforms.uOpacity.value=opacity
 return <group name="spatial-editorial-glass">
  <mesh material={material} renderOrder={10}><planeGeometry args={[width,height]}/></mesh>
  <mesh renderOrder={11} position={[-width*.445,height*.25,.008]}><planeGeometry args={[.007,height*.32]}/><meshBasicMaterial color={accent} transparent opacity={.85*opacity} toneMapped={false} depthWrite={false}/></mesh>
 </group>
}

export function SpatialAction({id,label,onClick,x=0,y=0,width=1,accent='#9cf0dc'}:{id:string;label:string;onClick:()=>void;x?:number;y?:number;width?:number;accent?:string}){
 const hovered=useStore(s=>s.hover?.label===label)
 return <group position={[x,y,.035]}>
  <mesh position={[0,-.075,0]}><planeGeometry args={[width,.0025]}/><meshBasicMaterial color={accent} transparent opacity={hovered?.9:.22} toneMapped={false} depthWrite={false}/></mesh>
  <Suspense fallback={null}><PanelText width={width-.035} height={.115} font={SPATIAL_FONT} fontSize={.055} anchorX="left" position={[-width/2+.012,0,.006]} color={hovered?'#ffffff':accent}>{label}</PanelText></Suspense>
  <Hit id={id} label={label} hint="Chọn · E / Esc để đóng" maxDist={12} size={[width,.16,.035]} onClick={onClick}/>
 </group>
}
