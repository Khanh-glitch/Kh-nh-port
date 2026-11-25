import * as THREE from 'three';
import type { Player } from '../player';
import { DuelAI } from '../ai';
import { FIGHTER_INFO, type CharId } from '../roster';
import { audio } from '../audio';
import type { MarinefordCampaign } from './campaign';

/**
 * Ngũ Trụ Hải Quân — the five existing fighters (Akaikai, Kuzin, Borsolino, Garb, Senguko) are spawned
 * as real Player actors: same voxel model, rig animation, move list and kit VFX, driven by the duel AI.
 * The campaign scales size, reach, damage, armour and poise per phase, and layers legendary
 * battlefield techniques on top of each kit.
 */
export type MfBossId = 'bangvuc' | 'thietquyen' | 'quangtoc' | 'cuongnham' | 'kimquang';
export interface PhaseSpec { at: number; scale: number; dmg: number; armor: number; level: number; title: string; line: string }
export interface BossSpec { id: MfBossId; rank: string; epithet: string; color: number; hp: number; poise: number; techCd: number[]; phases: PhaseSpec[]; intro: string; defeat: string }

export const MF_BOSSES: Record<MfBossId, BossSpec> = {
  bangvuc: {
    id: 'bangvuc', rank: 'ĐẠI TƯỚNG', epithet: 'Thanh Trĩ · Kỷ Băng Hà', color: 0x8fe3ff, hp: 1650, poise: 120, techCd: [9, 7, 5.5],
    intro: 'Ồn ào quá... Để ta làm cái vịnh này im lặng mãi mãi.', defeat: 'Hừm... lạnh thật đấy... ta thua rồi.',
    phases: [
      { at: 1, scale: 1.5, dmg: 1.05, armor: 1, level: 2, title: 'Băng Vực', line: '' },
      { at: 0.62, scale: 2.0, dmg: 1.2, armor: 0.92, level: 2, title: 'Băng Đài Lĩnh Vực', line: 'Băng Đài... đóng băng cả chiến trường.' },
      { at: 0.28, scale: 2.6, dmg: 1.35, armor: 0.85, level: 3, title: 'Kỷ Nguyên Băng Hà', line: 'BĂNG THỜI ĐẠI — mọi thứ hóa thành băng!' },
    ],
  },
  thietquyen: {
    id: 'thietquyen', rank: 'PHÓ ĐÔ ĐỐC HUYỀN THOẠI', epithet: 'Anh Hùng Hải Quân · Thiết Quyền', color: 0x6fb8ff, hp: 2100, poise: 150, techCd: [8, 6.5, 5],
    intro: 'Bwahaha! Nắm đấm của lòng yêu thương — chịu được thì cứ việc lên!', defeat: 'Bwahaha... lâu lắm rồi mới gặp nắm đấm ra trò...',
    phases: [
      { at: 1, scale: 1.6, dmg: 1.15, armor: 1, level: 2, title: 'Thiết Quyền', line: '' },
      { at: 0.6, scale: 2.2, dmg: 1.3, armor: 0.9, level: 3, title: 'Bá Khí Thiết Quyền', line: 'Hết đùa rồi. BÁ KHÍ — XUYÊN MỌI GIÁP!' },
      { at: 0.25, scale: 2.8, dmg: 1.45, armor: 0.82, level: 3, title: 'Quyền Lật Hạm Đội', line: 'Đưa ta CẢ CHIẾN HẠM đây!!' },
    ],
  },
  quangtoc: {
    id: 'quangtoc', rank: 'ĐẠI TƯỚNG', epithet: 'Hoàng Viên · Tia Chớp Thờ Ơ', color: 0xffd94a, hp: 1950, poise: 110, techCd: [7.5, 6, 4.6],
    intro: 'Ô~ đáng sợ quá đi~ Tốc độ ánh sáng... ngươi có né kịp không nhỉ~?', defeat: 'Ô... đau quá đi mất~...',
    phases: [
      { at: 1, scale: 1.45, dmg: 1.1, armor: 1, level: 3, title: 'Quang Tốc', line: '' },
      { at: 0.6, scale: 1.9, dmg: 1.25, armor: 0.9, level: 3, title: 'Quang Ảnh Phân Thân', line: 'Ánh sáng thì... có mặt ở mọi nơi đấy~' },
      { at: 0.26, scale: 2.4, dmg: 1.4, armor: 0.82, level: 3, title: 'Thiên Quang Phán Xét', line: 'Bát Xích Quỳnh Câu Ngọc — mưa ánh sáng~!' },
    ],
  },
  cuongnham: {
    id: 'cuongnham', rank: 'ĐẠI TƯỚNG', epithet: 'Xích Khuyển · Chính Nghĩa Tuyệt Đối', color: 0xff865e, hp: 2650, poise: 170, techCd: [7, 5.5, 4.2],
    intro: 'Hải tặc là cái ác. Cái ác phải bị thiêu rụi đến tận gốc!', defeat: 'Chính nghĩa... không thể... gục ngã...',
    phases: [
      { at: 1, scale: 1.7, dmg: 1.2, armor: 1, level: 3, title: 'Dung Nham Quyền', line: '' },
      { at: 0.62, scale: 2.3, dmg: 1.4, armor: 0.88, level: 3, title: 'Địa Ngục Dung Nham', line: 'Cả quảng trường này sẽ hóa thành lò luyện!' },
      { at: 0.28, scale: 3.0, dmg: 1.6, armor: 0.8, level: 3, title: 'Lưu Tinh Hỏa Sơn', line: 'MINH CẨU — LƯU TINH HỎA SƠN!!' },
    ],
  },
  kimquang: {
    id: 'kimquang', rank: 'ĐẠI THỐNG SOÁI', epithet: 'Phật Senguko · Kim Thân Pháp Tướng', color: 0xffcf5a, hp: 3600, poise: 220, techCd: [7.5, 5.8, 4.2],
    intro: 'Các ngươi đã đi đến tận đây... Vậy hãy đối diện với công lý của toàn Hải Quân.', defeat: 'Thời đại... đã thật sự thay đổi rồi sao...',
    phases: [
      { at: 1, scale: 1.8, dmg: 1.25, armor: 0.95, level: 3, title: 'Đại Thống Soái', line: '' },
      { at: 0.66, scale: 3.1, dmg: 1.45, armor: 0.85, level: 3, title: 'Kim Thân Pháp Tướng', line: 'PHẬT TƯỢNG — HIỆN THÂN!' },
      { at: 0.3, scale: 4.6, dmg: 1.7, armor: 0.75, level: 3, title: 'Đại Pháp Tướng', line: 'Kim quang phổ chiếu — thanh tẩy toàn bộ chiến trường!' },
    ],
  },
};

const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class FighterBoss {
  p: Player; spec: BossSpec; mf: MarinefordCampaign;
  phase = 0; scaleCur: number; techT: number; altT = 4; cine = 0; dead = false; clone: boolean;
  private base: { scale: number; hp: number; radius: number; height: number };
  private ai: DuelAI;
  get name() { return FIGHTER_INFO[this.spec.id].name; }
  get alias() { return FIGHTER_INFO[this.spec.id].alias ?? ''; }
  get ph() { return this.spec.phases[this.phase]; }
  get hpFrac() { return Math.max(0, this.p.hp / this.p.maxHp); }

  constructor(mf: MarinefordCampaign, spec: BossSpec, p: Player, pos: THREE.Vector3, opts: { clone?: boolean; hp?: number } = {}) {
    this.mf = mf; this.spec = spec; this.p = p; this.clone = !!opts.clone;
    const g = mf.g;
    this.base = { scale: p.root.scale.x, hp: p.maxHp, radius: p.radius, height: p.height };
    p.maxHp = Math.round((opts.hp ?? spec.hp) * mf.diff);
    p.reset(pos.x, pos.z, Math.atan2(g.player.pos.x - pos.x, g.player.pos.z - pos.z));
    p.setVisible(true);
    p.bossActor = true; p.opp = g.player; p.poiseMax = p.poiseCur = this.clone ? 0 : spec.poise;
    this.scaleCur = spec.phases[0].scale * (this.clone ? 0.85 : 1);
    this.ai = new DuelAI(g, p, g.player, spec.phases[0].level);
    p.ai = this.ai;
    this.techT = spec.techCd[0] * 0.6;
    this.applyPhase(0, true);
  }

  private applyPhase(i: number, instant = false) {
    this.phase = i;
    const ph = this.spec.phases[i], p = this.p;
    p.dmgOut = ph.dmg * (this.clone ? 0.6 : 1) * this.mf.diff;
    p.armorMul = ph.armor;
    this.ai.lv = { ...this.ai.lv, ...{ react: 0.5 + ph.level * 0.12, aggr: 0.7 + ph.level * 0.08 } };
    if (instant) this.syncScale(this.scaleCur);
  }

  private syncScale(s: number) {
    const p = this.p;
    p.root.scale.setScalar(this.base.scale * s);
    p.reachMul = Math.pow(s, 0.8);
    p.radius = 0.5 * Math.pow(s, 0.9);
    p.height = 1.8 * s;
  }

  release() {
    const p = this.p;
    p.ai = null; p.opp = null; p.bossActor = false; p.reachMul = p.dmgOut = p.armorMul = 1; p.poiseMax = p.poiseCur = 0;
    p.root.scale.setScalar(this.base.scale); p.radius = this.base.radius; p.height = this.base.height; p.maxHp = this.base.hp;
    p.reset(); p.setVisible(false);
    if (this.mf.g.player.opp === p) this.mf.g.player.opp = null;
  }

  update(dt: number) {
    const p = this.p, g = this.mf.g;
    if (this.dead) return;
    if (!p.alive) return;
    p.opp = g.player;
    // The boss does not keep performing scripted techniques through a hold.
    if (p.frozen) { p.update(dt); return; }
    if (g.enemyFreeze && g.player.state === 'ult') return;
    // phase transitions
    const next = this.spec.phases[this.phase + 1];
    if (!this.clone && next && this.hpFrac <= next.at) this.enterPhase(this.phase + 1);
    // grow toward the phase silhouette
    const target = this.ph.scale * (this.clone ? 0.85 : 1);
    if (Math.abs(this.scaleCur - target) > 0.002) { this.scaleCur += (target - this.scaleCur) * Math.min(1, dt * 2.2); this.syncScale(this.scaleCur); }
    if (this.cine > 0) { this.cine -= dt; p.invulnT = Math.max(p.invulnT, 0.1); return; }
    this.ai.update(dt);
    p.update(dt);
    // legendary pressure: no turtling — haki builds faster, HP soft-capped at 0 so the AI can burst
    p.haki = Math.min(100, p.haki + dt * (0.5 + this.phase * 0.6));
    // the arena edge
    const d = Math.hypot(p.pos.x, p.pos.z), lim = this.mf.g.world.limit - 2;
    if (d > lim) { p.pos.x *= lim / d; p.pos.z *= lim / d; }
    // scripted techniques layered on top of the kit
    if (this.clone || this.mf.locksInput || !g.player.alive) return;
    this.techT -= dt * this.mf.techRate;
    if (this.techT <= 0) {
      this.techT = this.spec.techCd[this.phase] * (0.85 + Math.random() * 0.3);
      this.mf.bossTechnique(this);
    }
    this.altT -= dt;
    if (this.altT <= 0) { this.altT = 9 + Math.random() * 4; this.mf.bossAltTechnique(this); }
  }

  enterPhase(i: number) {
    const p = this.p, g = this.mf.g;
    this.applyPhase(i);
    this.cine = 1.6;
    p.invulnT = 2; p.poiseCur = p.poiseMax;
    const col = this.spec.color;
    this.mf.wfx.dome(p.pos, 10 + i * 6, col, 0.9);
    this.mf.wfx.explosion(p.pos.clone().setY(1), 2.2 + i, col, { fire: 10, scorch: true });
    g.fx.ring(p.pos, 14 + i * 4, col, 0.8); g.fx.pillar(p.pos, col, 1.4, 3 + i, 30);
    g.flash(0.6); g.shake(1.2); g.slowmo(0.35, 0.8);
    audio.warHorn(); audio.boom();
    // shove everyone back from the transformation
    this.mf.aoe(p.pos, 7 + i * 2, 8, null, true);
    this.mf.alienAoe(p.pos, 0, 0);
    g.banner = { text: `${this.name.toUpperCase()} — ${this.ph.title.toUpperCase()}`, sub: `Giai đoạn ${i + 1}/${this.spec.phases.length}`, t: g.realTime };
    this.mf.bossSayRaw(this.name.toUpperCase(), this.ph.line);
    this.mf.onBossPhase(this, i);
  }

  /** world-space chest point (scaled) */
  chest(out = _v) { return out.copy(this.p.pos).setY(this.p.pos.y + 1.1 * this.scaleCur); }
  toPlayer(out = _w) { const g = this.mf.g; return out.set(g.player.pos.x - this.p.pos.x, 0, g.player.pos.z - this.p.pos.z).normalize(); }
}
