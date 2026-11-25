/** Thin host adapter for the supplied Heroes Assemble engine. The game rules,
 * fighters, animations and AI are the original runtime, not a recreation. */
import * as THREE from 'three';
import { Game } from './src/game/game';
import { audio } from './src/game/audio';
import { FIGHTERS, FIGHTER_INFO, isCharId } from './src/game/roster';
import { LEVELS } from './src/game/duelLevels';
import { TEAM_KEYS, type Action } from './src/game/input';

export function createHeroesDuel(width=768,height=432) {
  const holder=document.createElement('div'),overlay=document.createElement('div');
  Object.assign(holder.style,{position:'fixed',left:'-10000px',top:'0',width:width+'px',height:height+'px',pointerEvents:'none',overflow:'hidden'});
  Object.assign(overlay.style,{position:'absolute',inset:'0',pointerEvents:'none'});
  document.body.append(holder);holder.append(overlay);
  let renderer:THREE.WebGLRenderer | undefined, game:Game | undefined;
  try {
    renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    renderer.setSize(width,height,false);holder.insertBefore(renderer.domElement,overlay);
    game=new Game(holder,overlay,false,'kaito','full',renderer);
    game.input.enabled=false;audio.setMuted(true);game.startDuel('kaito',1,'mihawk');game.input.enabled=false;
    const engine=game, output=renderer, keys=engine.input;
    const map:Record<string,Action>={KeyJ:'atk',KeyK:'skl',ShiftLeft:'dodge',Space:'jump',KeyF:'ult'};
    let stopped=false;
    function input(code:string,down:boolean) {
      if(stopped)return;
      const was=keys.keys.has(code), action=map[code];
      if(down && !was){keys.keys.add(code);keys.keyPresses.push(code);const command=TEAM_KEYS[code];if(command)keys.onTeamCommand?.(command);if(action&&!keys.held[action]){keys.held[action]=true;keys.pressed.push(action)}}
      if(!down && was){keys.keys.delete(code);if(action&&keys.held[action]){keys.held[action]=false;keys.released.push(action)}}
    }
    function clear(){keys.clear()}
    function step(dt:number){if(stopped || engine.mode==='paused')return;engine.update(Math.max(0,Math.min(.05,dt)));keys.endFrame();engine.render()}
    function sound(on:boolean){if(stopped)return;if(on)audio.init();audio.setMuted(!on)}
    const roster=FIGHTERS.map(id=>({id,name:FIGHTER_INFO[id].name}));const levels=LEVELS.map(level=>level.name);
    function configure(hero:string,foe:string,level:number){if(stopped||!isCharId(hero)||!isCharId(foe)||!Number.isInteger(level)||level<0||level>=levels.length)return false;keys.clear();engine.startDuel(hero,level,foe);keys.enabled=false;return true}
    function restart(){if(stopped)return;keys.clear();engine.restartDuel();keys.enabled=false}
    function state(){const p=engine.player,b=engine.bot,d=engine.duel;return {mode:engine.mode,phase:d?.phase||'intro',timer:Math.max(0,Math.ceil(d?.timer||0)),round:d?.round||1,wins:d?.wins||[0,0],hero:p.displayName,heroHP:p.hp,heroMax:p.maxHp,foe:b?.displayName||'MIHAWK',foeHP:b?.hp||0,foeMax:b?.maxHp||1,winner:d?.winner??null,position:[p.pos.x,p.pos.y,p.pos.z],keys:[...keys.keys],time:engine.time}}
    function dispose(){if(stopped)return;stopped=true;clear();audio.setMuted(true);engine.dispose();output.dispose();output.forceContextLoss();holder.remove();if(audio.ctx){void audio.ctx.close().catch(()=>{});audio.ctx=null}}
    return {canvas:output.domElement,step,input,clear,restart,state,sound,dispose,roster,levels,configure};
  } catch(error) {game?.dispose();renderer?.dispose();holder.remove();throw error;}
}
