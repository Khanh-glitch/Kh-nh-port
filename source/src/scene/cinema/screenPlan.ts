/** One owner for the projector. No generated/demo movie is ever substituted
 * for a real clip. Before the first decoded frame show a truthful programme
 * card; external players own their own controls and cannot change selection. */
export type ScreenMode = 'frozen' | 'film' | 'embed' | 'chooser' | 'loading' | 'lobby'
export type ScreenInput = {
  realityPhase: string
  filmIndex: number | null
  filmSrc: boolean
  filmReady: boolean
  seated: boolean
  chooser: boolean
  facing: boolean
  near: boolean
  sincePaint: number
}
export type ScreenDecision = { mode: ScreenMode; redraw: boolean }
export const SCREEN_INTERVAL = { chooser: 1 / 24, loading: 1 / 6, lobby: 1 / 6 } as const
export function paintsScreen(mode: ScreenMode): boolean {
  return mode === 'chooser' || mode === 'loading' || mode === 'lobby'
}
export function screenPlan(input: ScreenInput): ScreenDecision {
  const {realityPhase,filmIndex,filmSrc,filmReady,seated,chooser,near,sincePaint}=input
  const due=(interval:number)=>!(sincePaint>=0)||sincePaint>=interval
  if(realityPhase!=='idle')return {mode:'frozen',redraw:false}
  if(filmIndex!==null){
    if(filmSrc&&filmReady)return {mode:'film',redraw:false}
    if(!filmSrc)return {mode:'embed',redraw:false}
    return {mode:'loading',redraw:near&&due(SCREEN_INTERVAL.loading)}
  }
  if(!near)return {mode:'frozen',redraw:false}
  if(seated&&chooser)return {mode:'chooser',redraw:due(SCREEN_INTERVAL.chooser)}
  return {mode:'lobby',redraw:due(SCREEN_INTERVAL.lobby)}
}

/** Picking and playback are deliberately disjoint. A gesture on a running or
 * buffering film is NEVER an implicit next-channel action. */
export function projectorAction(filmIndex:number|null,seated:boolean,chooser:boolean,aimRow:number):'pick'|'resume'|'sit'|'programme'|'none' {
  if(filmIndex!==null)return 'resume'
  if(seated&&chooser)return aimRow>=0?'pick':'none'
  return seated?'programme':'sit'
}
