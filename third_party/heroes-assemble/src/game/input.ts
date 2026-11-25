export type Action = 'atk' | 'skl' | 'dodge' | 'jump' | 'ult';
export const TEAM_COMMANDS = ['assist1', 'assist2', 'tag1', 'tag2', 'chase', 'art', 'teamArt'] as const;
export type TeamCommand = typeof TEAM_COMMANDS[number];
export const TEAM_KEYS: Readonly<Partial<Record<string, TeamCommand>>> = {
  Digit1: 'assist1', Digit2: 'assist2', KeyZ: 'tag1', KeyX: 'tag2', KeyC: 'chase',
  KeyR: 'art', KeyO: 'art', KeyT: 'teamArt', KeyY: 'teamArt',
};
export type TeamControls = DuelControls & { commands: TeamCommand[] };
export type CombatKeys = { pressed: Action[]; released: Action[]; held: Record<Action, boolean> };
/** World-space movement and combat keys from one human seat, not from a camera or AI. */
export type DuelControls = CombatKeys & { x: number; z: number };
/** Use the same screen-relative WASD basis and ground response offline and in the preview. */
export function cameraWish(x: number, y: number, yaw: number) {
  const scale = 1 / Math.max(1, Math.hypot(x, y));
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return { x: (sin * y - cos * x) * scale, z: (cos * y + sin * x) * scale };
}
export const groundAccel = (moving: boolean) => moving ? 14 : 18;
export const GROUND_TURN = 16;

export class Input implements CombatKeys {
  keys=new Set<string>();readonly keyPresses:string[]=[];pressed:Action[]=[];released:Action[]=[];held:Record<Action,boolean>={atk:false,skl:false,dodge:false,jump:false,ult:false};
  mouseDX=0;mouseDY=0;zoomDelta=0;locked=false;enabled=true;orbitMode=false;
  onEsc?:(event:KeyboardEvent)=>void;onToggleList?:()=>boolean;onUnlock?:()=>void;onLink?:()=>void;
  /** Notify netplay after an input edge; offline polling still uses the per-frame queues. */
  onCombatChange?:(action?:Action)=>void;
  onTeamCommand?:(command: TeamCommand)=>void;
  onClear?:()=>void;
  private el?:HTMLElement;private ac=new AbortController();private contacts=new Map<number,{x:number;y:number}>();private pinch=0;
  private map:Record<string,Action>={KeyJ:'atk',KeyK:'skl',ShiftLeft:'dodge',ShiftRight:'dodge',KeyF:'ult',KeyL:'ult',Space:'jump'};
  constructor(el?:HTMLElement){this.el=el;if(!el)return;const sig={signal:this.ac.signal};el.style.touchAction='none';
    window.addEventListener('keydown',this.kd,sig);window.addEventListener('keyup',this.ku,sig);window.addEventListener('blur',this.clear,sig);
    el.addEventListener('contextmenu',e=>e.preventDefault(),sig);el.addEventListener('pointerdown',this.down,sig);window.addEventListener('pointermove',this.move,sig);window.addEventListener('pointerup',this.up,sig);window.addEventListener('pointercancel',this.up,sig);
    document.addEventListener('mousemove',this.lockMove,sig);document.addEventListener('pointerlockchange',this.lockChange,sig);
    el.addEventListener('wheel',e=>{if(this.enabled&&this.orbitMode){e.preventDefault();this.zoomDelta+=Math.max(-150,Math.min(150,e.deltaY*(e.deltaMode===1?16:1)));}},{...sig,passive:false});
  }
  clear=()=>{this.keys.clear();this.contacts.clear();this.endFrame();this.pinch=0;(Object.keys(this.held) as Action[]).forEach(a=>this.held[a]=false);this.onClear?.();};
  private press(a:Action){if(!this.held[a]){this.pressed.push(a);this.held[a]=true;this.onCombatChange?.(a);}}
  private release(a:Action){if(this.held[a]){this.held[a]=false;this.released.push(a);this.onCombatChange?.();}}
  private kd=(e:KeyboardEvent)=>{if(!this.enabled||e.defaultPrevented||(e.target instanceof HTMLElement&&e.target.matches('input,select,textarea,[contenteditable=true]')))return;if(e.code==='Tab'){if(!e.shiftKey&&this.onToggleList?.())e.preventDefault();return;}if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)this.onEsc?.(e);return;}if(e.code==='KeyG'){if(!e.repeat)this.onLink?.();return;}if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){if(e.target instanceof HTMLElement&&e.target.closest('button,a[href]'))return;e.preventDefault();}const fresh=!this.keys.has(e.code);this.keys.add(e.code);if(fresh&&!e.repeat){this.keyPresses.push(e.code);const team=TEAM_KEYS[e.code];if(team)this.onTeamCommand?.(team);}const a=this.map[e.code];if(a&&!e.repeat)this.press(a);else if(fresh&&/^Key[WASD]$/.test(e.code))this.onCombatChange?.();};
  private ku=(e:KeyboardEvent)=>{const had=this.keys.delete(e.code);const a=this.map[e.code];if(a&&!Object.keys(this.map).some(code=>this.map[code]===a&&this.keys.has(code)))this.release(a);else if(had&&/^Key[WASD]$/.test(e.code))this.onCombatChange?.();};
  private down=(e:PointerEvent)=>{if(!this.enabled)return;
    if(this.orbitMode&&!this.locked){
      if(e.pointerType==='touch'||e.button===2||e.button===1){e.preventDefault();this.contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{this.el?.setPointerCapture(e.pointerId);}catch{}this.pinch=this.distance();return;}
      if(e.button===0){this.requestLock();return;}
    }
    if(e.button===0)this.press('atk');if(e.button===2)this.press('skl');if(e.button===1)this.press('ult');
  };
  private distance(){const a=[...this.contacts.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;}
  private move=(e:PointerEvent)=>{if(!this.enabled||this.locked)return;const old=this.contacts.get(e.pointerId);if(!old)return;const dx=e.clientX-old.x,dy=e.clientY-old.y;old.x=e.clientX;old.y=e.clientY;
    if(this.contacts.size>1){const now=this.distance();if(now&&this.pinch)this.zoomDelta+=Math.log(this.pinch/now)*650;this.pinch=now;}else{this.mouseDX+=dx;this.mouseDY+=dy;}
  };
  private up=(e:PointerEvent)=>{this.contacts.delete(e.pointerId);this.pinch=this.distance();if(e.button===0)this.release('atk');if(e.button===2)this.release('skl');if(e.button===1)this.release('ult');};
  private lockMove=(e:MouseEvent)=>{if(this.enabled&&this.locked){this.mouseDX+=Math.max(-250,Math.min(250,e.movementX));this.mouseDY+=Math.max(-250,Math.min(250,e.movementY));}};
  private lockChange=()=>{const was=this.locked;this.locked=document.pointerLockElement===this.el;this.mouseDX=0;this.mouseDY=0;if(was&&!this.locked)this.onUnlock?.();};
  requestLock(){if(!this.enabled)return;try{const p=this.el?.requestPointerLock?.() as Promise<void>|undefined;p?.catch(()=>{});}catch{/* Embedded browsers can use right-drag instead. */}}
  exitLock(){if(this.el&&document.pointerLockElement===this.el)document.exitPointerLock();}
  axis(){return{x:Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),y:Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS'))};}
  camAxis(){return Number(this.keys.has('KeyE')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyQ')||this.keys.has('ArrowLeft'));}
  endFrame(){this.keyPresses.length=0;this.pressed.length=0;this.released.length=0;this.mouseDX=0;this.mouseDY=0;this.zoomDelta=0;}
  dispose(){this.ac.abort();this.clear();this.exitLock();}
}
