import * as THREE from 'three';
import type { CharId } from '../roster';
import type { Player } from '../player';
import type { Pattern } from './vfx';
import type { ArtScene } from './director';
import type { HoaLucModel } from '../hoalucModel';
import type { ThienCoModel } from '../thiencoModel';
import type { TranSonModel } from '../transonModel';
import { hand, joint, tip } from './blocking';
import { build, V } from './kit';
import { audio } from '../audio';

export type OpenerAnchor = 'blade' | 'shield' | 'nozzle' | 'muzzle' | 'right' | 'left' | 'heel' | 'eye';
type Shape = 'edge' | 'star' | 'disc' | 'splinter' | 'ember' | 'shell' | 'pulse';
type Cue = { load: string; use: string; from: OpenerAnchor; glyph: Pattern; shape?: Shape };
const cue = (load: string, use: string, from: OpenerAnchor, glyph: Pattern, shape?: Shape): Cue => ({ load, use, from, glyph, shape });

// Keep the tell tied to the fighter's implement, not a recolored generic cast.
// The director still owns the original six volumes, speeds and capture gates.
export const OPENERS: Record<CharId, Cue> = {
  kaito: cue('sheathe', 'slashSide', 'blade', 'cut'),
  mihawk: cue('slashHigh', 'slashDown', 'blade', 'cut', 'edge'),
  transon: cue('guard', 'throwFwd', 'shield', 'star', 'star'),
  thienco: cue('ready', 'point', 'nozzle', 'circuit', 'pulse'),
  sasuke: cue('castOne', 'point', 'right', 'rune'),
  garou: cue('prepR', 'punchR', 'right', 'wave'),
  huyenvan: cue('meditate', 'castOne', 'left', 'wave'),
  cuongnham: cue('prepR', 'thrust', 'right', 'flame', 'ember'),
  imu: cue('cross', 'armsWide', 'left', 'void'),
  naruto: cue('ready', 'palm', 'right', 'wave'),
  bangvuc: cue('throwBack', 'palm', 'left', 'hex', 'splinter'),
  quangtoc: cue('ready', 'kickR', 'heel', 'star'),
  kagetsu: cue('cross', 'castOne', 'right', 'moon'),
  bathien: cue('prepR', 'thrust', 'right', 'hex'),
  thietquyen: cue('prepR', 'punchR', 'right', 'wave'),
  kimquang: cue('meditate', 'palm', 'right', 'petal'),
  vocuc: cue('cross', 'point', 'left', 'void'),
  tramvuong: cue('cross', 'slashSide', 'right', 'cut'),
  linhhau: cue('slashHigh', 'dive', 'blade', 'wave'),
  hoaluc: cue('ready', 'point', 'muzzle', 'circuit', 'shell'),
  thachhoc: cue('guard', 'castOne', 'right', 'grid'),
  quanvu: cue('slashBack', 'slashSide', 'blade', 'moon'),
  missile: cue('point', 'castOne', 'left', 'grid'),
  chienthan: cue('slashHigh', 'thrust', 'blade', 'flame'),
  nuvuong: cue('ready', 'kickHigh', 'heel', 'petal'),
  odin: cue('throwBack', 'thrust', 'blade', 'rune', 'splinter'),
  loki: cue('guard', 'slashBack', 'blade', 'void'),
  thor: cue('slashHigh', 'dive', 'blade', 'rune'),
  shiva: cue('ready', 'castOne', 'eye', 'flame'),
  vishnu: cue('throwBack', 'throwFwd', 'right', 'petal', 'disc'),
  brahma: cue('meditate', 'palm', 'left', 'petal'),
};
export function source(p: Player, anchor: OpenerAnchor) {
  switch (anchor) {
    case 'blade': return tip(p);
    case 'shield': return (p.m as TranSonModel).shield.getWorldPosition(V());
    case 'nozzle': return (p.m as ThienCoModel).palmNozzles[0].getWorldPosition(V());
    case 'muzzle': {
      const guns = Object.values((p.m as HoaLucModel).hand);
      return (guns.find(gun => gun.group.visible)?.muzzle ?? p.rig.gripR).getWorldPosition(V());
    }
    case 'heel': return joint(p, 'footR');
    case 'eye': return joint(p, 'head');
    default: return hand(p, anchor === 'left' ? 'L' : 'R');
  }
}
export function pulse(s: ArtScene, type: Cue, target: THREE.Vector3, velocity: THREE.Vector3, age: () => number, expiry: number) {
  const from = source(s.c, type.from);
  const shape = type.shape ?? (s.def.id === 'lienminh' ? 'star' : 'pulse');
  const middle = V();
  const point = () => middle.copy(from).lerp(target, Math.min(1, age() / .055));
  const obj = s.vfx.solid((m, gl) => {
    if (shape === 'disc' || shape === 'star') return build.disc(m, gl, shape === 'star' ? .56 : .45, shape === 'star' ? 5 : 10);
    if (shape === 'shell') return build.missile(m, gl, .39);
    if (shape === 'splinter') { const p = new THREE.Mesh(new THREE.OctahedronGeometry(.38), m); p.scale.set(.6, .65, 3.1); return p; }
    if (shape === 'edge') {
      const o = new THREE.Group();
      const edge = new THREE.Mesh(new THREE.BoxGeometry(.095, 1.27, .64), m); edge.rotation.x = -.44; o.add(edge);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(.072, 1.16, .058), gl); lip.rotation.x = -.44; lip.position.z = .27; o.add(lip); return o;
    }
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(shape === 'ember' ? .46 : .24, 0), m);
    p.scale.set(1, shape === 'ember' ? 1.07 : .82, 1.38); return p;
  }, shape === 'edge' ? 0x211321 : s.col[1], s.col[0], expiry, (o) => {
    o.position.copy(point()); o.lookAt(o.position.clone().add(velocity));
    if (shape === 'disc' || shape === 'star') o.rotateZ(age() * 16);
  }, .95);
  if (shape === 'shell') audio.rifleShot();
  else if (shape === 'edge' || shape === 'disc') s.sfx.slash(.87);
  else if (shape === 'star') audio.shieldWhirr(.32);
  else if (shape === 'splinter') s.sfx.ice();
  else s.sfx.whoosh(.29, shape === 'ember' ? 1100 : 2600, .22);
  return obj;
}
