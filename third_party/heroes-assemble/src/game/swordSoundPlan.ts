/** Move-specific sword phrasing. Times come from authored hit/proj/dash events, not wall-clock timers. */
export type SwordPhrase = 'single' | 'cross' | 'flurry' | 'thrust' | 'sweep' | 'drop' | 'draw-cut' | 'wave' | 'guard' | 'charged';
export interface SwordTake { phrase: SwordPhrase; weight: number; tail: number }
const take=(phrase:SwordPhrase,weight:number,tail:number):SwordTake=>({phrase,weight,tail});
export const SWORD_SCORE: Record<string,SwordTake> = {
 kazekiri:take('single',.74,.12),tsubame:take('single',.8,.15),juji:take('cross',.86,.18),tenrai:take('drop',1.16,.36),
 hayabusa:take('thrust',.72,.1),kaiten:take('sweep',.84,.2),ranbu:take('flurry',.65,.1),goshin:take('cross',1.04,.29),
 ryusui:take('sweep',.72,.17),gyakuryu:take('cross',.8,.16),uzumaki:take('sweep',1.02,.28),tenku:take('guard',.7,.11),
 kuzan1:take('single',.64,.09),kuzan2:take('single',.71,.1),kuzan3:take('cross',.84,.17),tsuiraku:take('drop',1.12,.33),
 kagero:take('draw-cut',.88,.16),utsusemi:take('draw-cut',1.04,.22),sanren:take('flurry',.76,.15),tenchi:take('charged',1.25,.42),
 arashi:take('sweep',.85,.24),mikazuki:take('wave',.89,.3),kojin:take('draw-cut',1.18,.3),hien:take('wave',.72,.2),
 rakurai:take('drop',1.23,.4),senko:take('charged',1.34,.48),
 m_ichi:take('single',.93,.22),m_ni:take('single',.98,.25),m_san:take('sweep',1.12,.35),m_yon:take('drop',1.25,.45),
 m_tsuki:take('thrust',.9,.14),m_ren:take('flurry',.84,.18),m_kuro:take('sweep',1.12,.35),m_hayate:take('thrust',1.18,.32),
 m_ryu:take('sweep',.88,.24),m_ryu2:take('single',.94,.22),m_parry:take('guard',.8,.12),m_hangeki:take('draw-cut',1.19,.36),
 m_kuu1:take('single',.77,.16),m_kuu2:take('single',.83,.18),m_kuu3:take('cross',.99,.26),m_tsui:take('drop',1.2,.39),
 m_kage:take('draw-cut',1.05,.29),m_hawk:take('wave',1.04,.42),m_kokuto:take('draw-cut',1.32,.5),m_sansen:take('wave',.87,.31),
 m_tenou:take('drop',1.33,.48),m_shadow:take('draw-cut',1.16,.34),m_daizan:take('charged',1.4,.55),m_senmetsu:take('charged',1.48,.65),
};
export type SwordPhase = 'ready' | 'swing' | 'launch' | 'contact' | 'dash' | 'seat' | 'bind';
export const isSwordFighter=(id:string):id is 'kaito'|'mihawk'=>id==='kaito'||id==='mihawk';
