import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildMihawk, type MihawkModel } from './mihawkModel';
import { MST, M_CHAINS, M_HUD_SKILLS } from './mihawkMoves';
import { merge, torso, L_STANCE, L_LUNGE, L_LUNGE_R, A_LOW_R, POSE_SHEATHE } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('mihawk');

const MA_L: Pose = { armL: [0.15, 0.1, 0.3], elbowL: [-0.55, 0, 0], handL: [0, 0, 0] };

/** Dracule Mihawk — the world's greatest swordsman. Same fighter engine, wholly different tempo. */
export class Mihawk extends Player {
  private ultOpp: Target | null = null;
  mm: MihawkModel;
  constructor(g: Game) {
    super(g);
    this.mm = this.m as MihawkModel;
    this.char = 'mihawk';
    this.maxHp = 250; this.hp = 250;
    this.walkSpeed = 6.5; this.runSpeed = 9.2;
    this.auraCols = [0xa01838, 0xffc030];
    this.chargeStyle = 1;
    this.chargeMoves = { atk: 'm_daizan', skl: 'm_senmetsu' };
    this.chargeTimes = { atk: 0.6, skl: 0.65 };
    this.hudSkills = M_HUD_SKILLS;
  }
  protected build(): HeroModel { return buildMihawk(); }
  protected trailColors() { return [0xff3a5a, 0xffc8a0]; }
  protected trailInk() { return true; }
  stance(s: number): Pose { return MST[s] ?? MST[1]; }
  updateSpirit() { /* Mihawk needs no spirit blade */ }
  setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; }

  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = M_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'm_hangeki'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'm_kage';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'm_parry';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 5.4 && d < 13) { this.chainStep = 1; return 'm_tsuki'; }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = M_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'm_tenou';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'm_shadow';
    else { const r = this.intent(); id = r === 'fwd' ? 'm_kokuto' : r === 'back' ? 'm_sansen' : 'm_hawk'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['m_hawk', 'm_kokuto', 'm_sansen', 'm_shadow'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- Ōgi: Kokutō · Tenchi Katsu (World-Splitting Slash) ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear();
    this.applyStyle(1);
    const o = this.cinematicTarget();
    this.ultOpp = o;
    if (o && o.state !== 'ult') o.frozen = true;
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.mihawk, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Kokutō Yoru. Tenchi Katsu');
    g.cineShot('mult', this);
    g.say2(this, 'Hãy để ta xem... ngươi chịu được bao nhiêu nhát.');
    audio.gong();
    g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 1.7, 0xff2448, 4.2);
    g.fx.inkBurst(this.pos.clone().setY(this.pos.y+1.2), 6, 0x0c0207, 0.6);
    g.post.shockAt(this.pos.clone().setY(this.pos.y+1), 0.9, 1.5, 0.7);
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    const N = 7, step = 0.12;
    const T1 = 1.5, T2 = T1 + N * step + 0.2, T3 = T2 + 1.25;
    let pose: Pose = merge(torso(0, -0.1), L_STANCE, A_LOW_R, MA_L);
    const eyes = this.mm.eyes;
    if (t < T1) {
      g.fx.aura(this.pos, Math.random() < 0.5 ? 0xff2a4a : 0xffc030, 4, 2.4);
      g.fx.chargeIn(this.pos, Math.random() < 0.6 ? 0xff2448 : 0xffc030, 3, 3.8);
      if (Math.random() < 0.35) g.fx.dust.spawn(this.pos.x + (Math.random() - 0.5) * 2, this.pos.y + Math.random() * 0.4, this.pos.z + (Math.random() - 0.5) * 2, 0, 1.5 + Math.random() * 2, 0, 0.7, 0.14 + Math.random() * 0.1, 0x14040a, -0.5, 1);
      if (Math.random() < 0.04) g.fx.light(this.pos.clone().setY(this.pos.y+1.7), 0xffc030, 10, 0.2, 6);
      if (Math.random() < 0.1 && o) { g.fx.lightning(o.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8))); audio.thunder(); }
      if (t > 0.5 && !this.fired.has('c1')) { this.fired.add('c1'); audio.charge(); g.fx.ring(this.pos, 4, 0xff2a4a, 0.7); g.shake(0.3); g.fx.pillar(this.pos.clone(), 0xff2448, 1.0, 1.1, 14); }
      if (t > 1.1 && !this.fired.has('c2')) { this.fired.add('c2'); audio.charge(); g.fx.ring(this.pos, 6, 0xffc030, 0.6); g.flash(0.4); g.fx.star(this.pos.clone().setY(this.pos.y+1.75), 0xffc030, 3.5, 0.3, 2, 0xffffff, 0); g.post.punch(0.6); }
      if (t > 0.6) pose = merge(torso(0, -0.3), L_STANCE, { armR: [-2.9, 0.1, -0.35], elbowR: [-0.4, 0, 0], handR: [1.3, 0, 0] }, MA_L);
      eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissive.setHex(0xffe040)));
    } else if (t < T2) {
      if (!this.fired.has('u1')) { this.fired.add('u1'); g.flash(1); audio.thunder(); g.shake(0.6); g.post.impactFrame(0.07, 0xff4060); }
      const i = Math.floor((t - T1) / step);
      if (o && i < N && i >= this.ultIdx) {
        this.ultIdx = i + 1;
        g.fx.ghost(this.root, 0xff4060, 0.5, 0.7);
        const from = this.pos.clone();
        const a = i * 2.4 + 0.6;
        if(!g.tower)this.pos.set(o.pos.x + Math.sin(a) * 3.6,0,o.pos.z + Math.cos(a) * 3.6);
        this.collideTerrain();
        const dd = this.dirTo(o);
        this.yaw = Math.atan2(dd.x, dd.z);
        g.fx.dashLine(from, this.pos, this.theme);
        g.fx.slash(o.pos, this.yaw + (i % 2 ? 0.3 : -0.3), { roll: (i % 3) * 1.1 - 1.0, a0: -130, a1: 120, r: 3.0, w: 1.4, col: i % 2 ? 0xff3050 : 0xffffff }, 1.3, 1, { power: 0.8, theme: this.theme });
        g.fx.sparks(o.center(), 8, i % 2 ? 0xff3050 : 0xffe066, 9);
        audio.swing(1.4);
        this.strike(o, 6, 0.4, 0, 'light', dd, 'heavy', 0.02, 0.3);
      }
      pose = merge(torso(this.ultIdx % 2 ? 0.7 : -0.7, 0.4), this.ultIdx % 2 ? L_LUNGE : L_LUNGE_R, A_LOW_R, MA_L);
    } else if (t < T3) {
      pose = POSE_SHEATHE;
      if (!this.fired.has('u2') && o) {
        this.fired.add('u2');
        const dd = this.dirTo(o);
        // step back to the end of the line; the world is about to be cut
        if(!g.tower)this.pos.copy(o.pos).addScaledVector(dd,-(7+o.radius)).setY(0);
        this.collideTerrain();
        this.yaw = Math.atan2(dd.x, dd.z);
        g.cineShot('multEnd', this);
        g.fx.ring(this.pos, 5, 0xffc030, 0.8);
        g.fx.inkBurst(this.pos.clone().setY(this.pos.y+1.2), 4, 0x0c0207, 0.4);
        audio.sheathe();
      }
      if (t > T2 + 0.55 && !this.fired.has('u3')) {
        this.fired.add('u3');
        const fw = this.facing();
        if (o) o.frozen = false;
        audio.boom(); audio.thunder(); audio.clang();
        g.flash(1); g.shake(1.4); g.slowmo(0.2, 1.1);
        g.fx.worldCut(this.pos.clone().addScaledVector(fw, 1.5), this.yaw, 48, 0xff2a4a, true);
        g.fx.ring(this.pos, 10, 0xff2a4a, 0.9); g.fx.ring(this.pos, 16, 0xffffff, 0.7);
        for (let k = 1; k < 9; k++) { const p = this.pos.clone().addScaledVector(fw, k * 4); g.fx.crack(p, 3.2, 0xff2448); g.fx.debris(p, 6, 0x2a1a18); }
        g.world.blast(this.pos.clone().addScaledVector(fw, 12), 26, 16);
        if (o) {
          g.fx.lightning(o.pos.clone());
          for (let k = 0; k < 3; k++) g.fx.slash(o.pos, this.yaw + k, { roll: Math.PI / 2 + k * 0.3, a0: 130, a1: -60, r: 3.8 + k * 0.4, w: 1.8, col: k ? 0xff2a4a : 0xffffff }, 1.2, 1, { power: 1.0, theme: this.theme });
          g.fx.impact(o.center(), fw, 1.4, this.theme);
          this.strike(o, 80, 12, 13, 'launch', this.dirTo(o), 'huge', 0.02, 0.2);
        }
        g.say2(this, 'Đó là giới hạn của ngươi.');
      }
      if (t > T2 + 0.9) this.applyStyle(0);
    } else {
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      if (o) o.frozen = false;
      eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissive.setHex(0xffa800)));
    }
    return pose;
  }

  protected postUpdate(_dt: number) {
    const g = this.g;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const t = g.time;
    this.mm.coat.rotation.x = 0.08 + Math.min(0.9, sp * 0.07) + Math.sin(t * 3 + 1) * 0.03 + (this.state === 'attack' ? 0.25 : 0);
    this.mm.feather.rotation.x = -0.1 - Math.min(0.5, sp * 0.05) + Math.sin(t * 5) * 0.05;
    this.mm.feather.rotation.z = Math.sin(t * 3.3) * 0.06;
    if (this.state !== 'ult') {
      const hot = this.haki >= 100 ? 1 : 0;
      this.mm.eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissive.setHex(hot ? 0xffe040 : 0xffa800)));
    }
  }
}
