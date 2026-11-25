import { RELAY_L_SCORE, RELAY_R_IMPACT } from './relayNativeScore';
import * as THREE from 'three';
import { MOVES, type MoveDef } from '../moves';
import type { Player } from '../player';
import { P, type ArtDef, type ArtScene, type TeamArtDef } from './director';
import { ART_BY_CHAR } from './index';
import { castL } from './relayUltimates';
import { hoalucStorm } from './kastelArt';
import { cover } from './blocking';

/** Every stage owns its clock, vars and participant order. The outer director
 * alone owns capture, damage budget, KO and the two-bar debit. */
function view(s: ArtScene, def: ArtDef, caster: Player, mates: Player[], offset: number, vars: Record<string, unknown>) {
  return new Proxy(s, { get(target, key, receiver) {
    if (key === 't') return Math.max(0, s.t - offset);
    if (key === 'prevT') return s.prevT - offset;
    if (key === 'c') return caster;
    if (key === 'mates') return mates;
    if (key === 'def') return def;
    if (key === 'vars') return vars;
    if (key === 'hit' || key === 'finish') return s[key].bind(s);
    return Reflect.get(target, key, receiver);
  } });
}
interface NativeL {
  p: Player; cast?: ReturnType<typeof castL>; vars: Record<string, unknown>;
  time: number; previous: number; holdAt: number; impact: number; duration: number;
}
interface Link {
  from: Player; to: Player; move: MoveDef; runner: ReturnType<ReturnType<typeof castL>['connect']>;
  cast: ReturnType<typeof castL>; at: number; origin: THREE.Vector3; dir: THREE.Vector3;
  launched?: number; kb: number; up: number; caught?: boolean; catchAt?: number; catchMove?: MoveDef;
}
interface Score {
  phase: 'L' | 'link' | 'R'; at: number; seat: number; casts: NativeL[];
  link?: Link; vars: Record<string, unknown>; shared: boolean;
}
const reveal = (s: ArtScene, p: Player, on: boolean) => { if (p.root.visible !== on) s.show(p, on); };
/** Prefer an actual launcher from this kit, not an arbitrary normal with an
 * invented upward impulse. Gun/utility kits may hand off horizontally. */
function connectingMove(actor: Player, launch: boolean) {
  const grounded = actor.grounded; actor.grounded = true;
  try {
    if (launch) {
      const candidates = actor.hudSkills.map(skill => MOVES[skill.id]).filter((move): move is MoveDef =>
        !!move && !move.air && !['dive', 'counter', 'parry'].includes(move.special ?? '') && !!move.hits?.some(hit => (hit.up ?? 0) >= 3));
      candidates.sort((a,b) => a.dur - b.dur);
      if (candidates.length) return candidates[0].id;
    }
    return actor.selectAttack();
  } finally { actor.grounded = grounded; }
}


export function universalRelay(caster: Player, supports: Player[], story?: { art: TeamArtDef; mates: Player[] }): TeamArtDef {
  const people = [caster, ...supports];
  const pairCaster = story && !story.art.members.some(sl => sl.includes(caster.char))
    ? supports.find(p => story.art.members.some(sl => sl.includes(p.char)))! : caster;
  const pairMates = story ? people.filter(p => p !== pairCaster && story.art.members.some(sl => sl.includes(p.char))) : [];
  const solo = story ? people.filter(p => p !== pairCaster && !pairMates.includes(p)) : supports;
  const native = story?.art ?? ART_BY_CHAR[caster.char];
  let nativeAt: number | undefined;
  const expectedImpact = RELAY_R_IMPACT[native.id] ?? native.dur * .8;

  function nativeView(s: ArtScene, score: Score) {
    const cut = view(s, native, pairCaster, pairMates, score.at, score.vars);
    return new Proxy(cut, { get(target, key, receiver) {
      if (key === 'finish') return (options: Parameters<ArtScene['finish']>[0]) => {
        // The actual native R contact is the authoritative shared cue, not a
        // second generic explosion scheduled after the native scene is over.
        release(s, score, true);
        score.shared = true; s.vars.relaySharedImpact = s.t;
        s.vars.relaySplit = false;
        for (const p of people) reveal(s, p, true);
        cover(s, () => [...people, s.v], { yaw: -.8, radius: 23, rise: 6.5, fov: 54, blend: .04 });
        s.finish(options);
      };
      return Reflect.get(target, key, receiver);
    } });
  }
  function sample(s: ArtScene, l: NativeL, target: number, hold = false) {
    // A held support owns its local effects, never the Main R's full-screen
    // palette. Otherwise an old L can overwrite R grading on every held tick.
    if ((s.vars.universal as Score)?.phase !== 'R') return s.g.fx.withRelayPanel(l.p.root, () => sampleNative(s, l, target, hold));
    const g = s.g, post = g.post, grade = post.grade.clone();
    const saved = { gradeTarget: post.gradeTarget, gradeAmt: post.gradeAmt, barsTarget: post.barsTarget,
      darkA: g.darkA, tintA: g.tintA };
    try { s.g.fx.withRelayPanel(l.p.root, () => sampleNative(s, l, target, hold)); }
    finally {
      post.grade.copy(grade); post.gradeTarget = saved.gradeTarget; post.gradeAmt = saved.gradeAmt;
      post.barsTarget = saved.barsTarget; g.darkA = saved.darkA; g.tintA = saved.tintA;
    }
  }
  function sampleNative(s: ArtScene, l: NativeL, target: number, hold = false) {
    const advance = Math.max(0, target - l.time);
    if (l.cast) {
      if (hold && advance < 1e-6) l.cast.hold(s.dt);
      else {
        let left = advance;
        while (left > 1e-6) { const dt = Math.min(1 / 60, left); l.cast.tick(dt); left -= dt; }
      }
    } else {
      // Kastel's approved L is its old R, with its own persistent vars/clock.
      const cut = view(s, hoalucStorm, l.p, [], 0, l.vars);
      const local = new Proxy(cut, { get(t, k, r) {
        if (k === 't') return target;
        if (k === 'prevT') return l.previous;
        if (k === 'dt') return advance;
        if (k === 'finish') return () => {};
        return Reflect.get(t, k, r);
      } });
      hoalucStorm.script(local);
      // This Art owns a pooled ballistic/smoke system outside ordinary FX.
      // Running script alone allocates it but never advances/uploads its data.
      hoalucStorm.afterStep?.(local, hold ? s.dt : advance);
    }
    l.previous = target; l.time = target;
    s.v.frozen = true;
  }
  function release(s: ArtScene, score: Score, contact: boolean) {
    for (const l of score.casts) {
      const local = Math.max(0, s.t - score.at - expectedImpact + .3);
      const desired = contact ? Math.max(l.time, l.impact + .045) : Math.min(l.impact - .015, l.holdAt + local);
      sample(s, l, desired, desired <= l.time);
    }
  }
  return {
    ...native, id: `relay:${people.map(p => p.char).join(':')}:${story?.art.id ?? 'llr'}`,
    name: story ? `TIẾP VIỆN · ${native.name}` : 'LIÊN KÍCH · L–L–R',
    vi: 'Trao mục tiêu native · giữ tuyệt kỹ · đồng thời kết liễu',
    desc: 'Tuyệt kỹ hỗ trợ sống xuyên cảnh, launch–catch từ bộ chiêu gốc và chung nhịp kết thúc.',
    members: people.map(p => [p.char]), strict: true, dur: 90,
    trigger: ART_BY_CHAR[caster.char].trigger,
    sceneDuration: s => (s.vars.universalEnd as number | undefined) ?? 90,
    startup: undefined, travelFx: undefined, shotProp: undefined,
    sceneStep: (time, dt) => nativeAt === undefined ? dt : (native.sceneStep?.(Math.max(0, time - nativeAt), dt) ?? dt),
    afterStep(s, dt) { const q = s.vars.universal as Score | undefined; if (q?.phase === 'R') native.afterStep?.(nativeView(s, q), dt); },
    paint(s) { const q = s.vars.universal as Score | undefined; if (q?.phase === 'R') native.paint?.(nativeView(s, q)); },
    script(s) {
      s.at(0, () => {
        nativeAt = undefined;
        s.vars.universal = { at: .75, phase: 'L', seat: 0, casts: [], vars: {}, shared: false } satisfies Score;
        s.vars.relayLHits = []; s.vars.relayNativeContacts = []; s.vars.relayTransfers = [];
        for (const p of people) { reveal(s, p, p === caster); s.pose(p, P.ready, true); }
        cover(s, () => [caster], { radius: 3.1, rise: 1.2, yaw: 2.7, fov: 35 });
      });
      const q = s.vars.universal as Score;
      if (s.t < q.at) return;
      // Held kits keep their real private update/postUpdate/VFX loop alive.
      for (const l of q.casts) if (q.phase !== 'R' && !(q.phase === 'L' && l.p === solo[q.seat]) && !(q.phase === 'link' && !q.link?.catchAt && l.p === q.link?.from)) sample(s, l, l.time, true);
      if (q.phase === 'L') {
        const p = solo[q.seat];
        let l = q.casts[q.seat];
        if (!l) {
          const profile = RELAY_L_SCORE[p.char];
          // Capture the receiver at the LIVE hand-off destination, not origin.
          if (q.seat === 0) s.place(p, s.v.pos.clone().addScaledVector(s.fwd, -3).addScaledVector(s.right, -1.3), s.v.pos);
          else s.face(p, s.v.pos); // the native catch already placed this fighter
          reveal(s, p, true);
          l = { p, time: 0, previous: -1, holdAt: Math.max(.5, profile.impact - .3), impact: profile.impact, duration: profile.duration, vars: {} };
          if (p.char !== 'hoaluc') l.cast = castL(s, p, q.seat, true);
          q.casts.push(l);
          for (const actor of people) reveal(s, actor, actor === p);
          cover(s, () => [p], { radius: 3.2, rise: 1.3, yaw: 2.4, fov: 34 });
        }
        s.at(q.at + .65, () => cover(s, () => [p, s.v], { radius: 8, rise: 2.4, yaw: 1.8, fov: 49 }));
        sample(s, l, Math.min(l.holdAt, l.time + s.dt));
        if (l.time < l.holdAt - 1e-5) return;
        const receiver = solo[q.seat + 1] ?? pairCaster;
        const connector = l.cast ?? castL(s, p, q.seat, true, false);
        // Select from this kit's actual native normal/skill table. Execute its
        // moveStarted/moveTick/strike path, not a pose-only MOVES transcription.
        const id = connectingMove(connector.actor, true), move = MOVES[id];
        if (!move) throw new Error(`Missing native handoff: ${p.char}/${id}`);
        const origin = s.v.pos.clone(), dir = s.right.clone().multiplyScalar(q.seat % 2 ? -1 : 1);
        s.place(p, origin.clone().addScaledVector(dir, -1.6).setY(Math.max(0, origin.y - .5)), origin);
        const runner = connector.connect(id);
        q.link = { from: p, to: receiver, move, runner, cast: connector, at: s.t, origin, dir, kb: 8, up: 4 };
        q.phase = 'link';
        reveal(s, receiver, true);
        s.place(receiver, origin.clone().addScaledVector(dir, 5).setY(0), origin);
        cover(s, () => [p, receiver, s.v], { radius: 12, rise: 3, yaw: 1.6, fov: 51 });
        return;
      }
      if (q.phase === 'link') {
        const b = q.link!, local = s.t - b.at;
        if (b.catchAt !== undefined) {
          b.runner.tick(s.dt); s.v.frozen = true;
          const contact = b.catchMove!.hits?.[0]?.t ?? b.catchMove!.dur * .5;
          if (!b.caught && s.t >= b.catchAt + contact) {
            b.caught = true; s.stop(.055); s.react('thrust');
            const transfer = (s.vars.relayTransfers as { catch?: number; catchMove?: string; destination?: number[] }[]).at(-1)!;
            transfer.catch = s.t; transfer.catchMove = b.catchMove!.id; transfer.destination = s.v.pos.toArray();
          }
          if (s.t < b.catchAt + b.catchMove!.dur) return;
          b.runner.restore();
          q.seat++; q.at = s.t; q.link = undefined;
          if (q.seat < solo.length) q.phase = 'L';
          else { s.g.post.setGrade(0xffffff, 0); s.g.darkA = 0; s.g.tintA = 0; q.phase = 'R'; q.at = s.t + 1e-5; nativeAt = q.at; q.vars = {}; (s.vars.relayNativeActors as Set<Player>)?.delete(pairCaster); s.origin.copy(s.v.pos).setY(0); s.place(pairCaster, s.v.pos.clone().addScaledVector(s.fwd, -3), s.v.pos); }
          return;
        }
        // Don't tick the L and the connecting attack against the same rig twice.
        b.runner.tick(s.dt);
        const contact = b.move.hits?.[0];
        const hitTime = contact?.t ?? b.move.proj?.[0]?.t ?? b.move.dur * .5;
        if (b.launched === undefined && local >= hitTime) {
          b.launched = s.t; b.origin.copy(s.v.pos);
          b.kb = contact?.kb ?? 8; b.up = contact?.up ?? 0;
          // Native strike owns particles; fallback launch only supplies the
          // connecting impulse for projectile/utility normals with no hitbox.
          s.react('thrust'); s.pose(s.v, P.float, true);
          (s.vars.relayTransfers as unknown[]).push({ from: b.from.char, to: b.to.char, move: b.move.id, launch: s.t, at: b.origin.toArray() });
        }
        if (b.launched !== undefined) {
          const dt = s.t - b.launched;
          const point = b.origin.clone().addScaledVector(b.dir, Math.min(5, b.kb * (1 - Math.exp(-2 * dt)) / 2));
          point.y = Math.max(0, b.origin.y + b.up * dt - 4.9 * dt * dt);
          const radius = Math.hypot(point.x, point.z), limit = s.g.world.limit - 4;
          if (radius > limit) { point.x *= limit / radius; point.z *= limit / radius; }
          s.place(s.v, point); s.pose(s.v, point.y > .3 ? P.float : P.hurt, true);
          s.glide(b.to, point.clone().addScaledVector(b.dir, 1.7).setY(Math.max(0, point.y - .4)), 10); s.face(b.to, point);
        }
        s.v.frozen = true;
        if (local < Math.max(b.move.dur, hitTime + .38)) return;
        b.runner.restore();
        // Receiver executes its own existing move's callbacks and hitboxes at
        // the flight endpoint BEFORE entering the L, rather than a pose-only catch.
        const receiver = castL(s, b.to, q.seat + 1, true, false);
        const catchId = connectingMove(receiver.actor, false), catchMove = MOVES[catchId];
        if (!catchMove) throw new Error(`Missing native catch: ${b.to.char}/${catchId}`);
        s.place(b.to, s.v.pos.clone().addScaledVector(b.dir, 1.5).setY(Math.max(0, s.v.pos.y - .4)), s.v.pos);
        b.runner = receiver.connect(catchId); b.catchMove = catchMove; b.catchAt = s.t;

        return;
      }
      const local = s.t - q.at;
      if (!q.shared) release(s, q, false);
      else for (const l of q.casts) sample(s, l, Math.min(l.duration, l.time + s.dt));
      s.g.fx.withRelayPanel(pairCaster.root, () => native.script(nativeView(s, q)));
      // The supports are still performing their held native takes, not
      // dismissed reserves waiting off-screen for a final canned explosion.
      for (const p of people) reveal(s, p, true);
      const signal = local >= expectedImpact - .95;
      if (signal) {
        // The shared frame is live, not three portraits pasted over a solo R.
        for (const p of people) reveal(s, p, true);
        s.vars.relaySplit = !q.shared && local < expectedImpact - .3;
        s.vars.relaySplitAge = local - expectedImpact + .95;
        if (local >= expectedImpact - .3 || q.shared) cover(s, () => [...people, s.v], { yaw: -.8, radius: 23, rise: 6.5, fov: 54, blend: .08 });
      }
      s.vars.universalEnd = q.at + (native.sceneDuration?.(nativeView(s, q)) ?? native.dur);
    },
  };
}
