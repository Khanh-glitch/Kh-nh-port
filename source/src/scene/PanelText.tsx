import { Text } from '@react-three/drei'
import { FrontSide } from 'three'
import type { ComponentProps } from 'react'

/** Fit the complete copy into a measured physical rectangle. maxWidth alone
 * only wraps; it does NOT constrain the resulting height. Never crop glyphs.
 * An initial fontSize is an upper bound; fitting preserves all source text.
 */
export function PanelText({ width, height, fontSize = .2, ...props }: ComponentProps<typeof Text> & {width:number;height:number;curveRadius?:number;glyphGeometryDetail?:number}) {
 return <Text material-side={FrontSide} material-depthWrite={false} outlineWidth={fontSize*.025} outlineColor="#030a10" outlineOpacity={.85} renderOrder={12} name="station-panel-copy" userData={{panelWidth:width,panelHeight:height}} {...props} fontSize={fontSize} maxWidth={width} lineHeight={1.25} textAlign={props.textAlign ?? 'center'} anchorX={props.anchorX ?? 'center'} anchorY={props.anchorY ?? 'middle'} onSync={text=>{
  const bounds=text.textRenderInfo?.blockBounds
  if(!bounds)return
  const w=bounds[2]-bounds[0],h=bounds[3]-bounds[1]
  const factor=Math.min(1,width/Math.max(w,.00001),height/Math.max(h,.00001))
  if(factor<.995){text.fontSize*=factor*.98;text.sync()}
 }}/>
}
