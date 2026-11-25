import { LLR, llrPilot } from './relayUltimates';
import * as THREE from 'three';
import { P, type ArtDef, type ArtScene, type Shot, type TeamArtDef } from './director';
import { thor } from './thor';
import { vishnuCataclysm, makeChakra } from './vishnuCataclysm';
import { DRIVE_ARTS } from './driveArts';
import { MOVES } from '../moves';
import type { Player } from '../player';
import { cover, hand, tip } from './blocking';
import { buildMjolnirMesh, type ThorModel } from '../thorModel';
import { ownProp } from './sceneDetails';
import { relayCamera } from './relayCamera';

// Authored routes use native move clocks/poses/arcs, not the generic P vocabulary.
// Damage stays nonlethal and director-owned until the one native-R finish.
interface Beat { seat: 0 | 1; at: number; move: string; side: number; hits: number[]; lift: number; push?: number; entry?: boolean; transfer?: boolean; receive?: boolean }
interface Route { handoff: number; beats: Beat[]; ordered?: boolean; nativeL?: boolean }
const b = (seat: 0 | 1, at: number, move: string, side: number, hits: number[], lift: number, push = 1, entry = false): Beat =>
  ({ seat, at, move, side, hits, lift, push, entry });
export const RELAY_ROUTES: Record<string, Route> = {
  // Pilot: both real support L implementations, followed by Thor native R.
  'thor:mihawk': { handoff: LLR.handoff, nativeL: true, beats: [] },
  'thor:vishnu': { handoff: 6.65, beats: [
    b(0, .35, 'vs_chuy', -1, [.4], 0, .5, true),
    b(0, 1.42, 'vs_chakra', -1, [.43], 2.2, .9),
    b(1, 2.05, 'm_senmetsu', 1, [.5, .7, .88, 1, 1.1], 5, .3, true),
    b(0, 4.0, 'vs_shankha', -1, [.45], 2.5, 1.2),
    b(1, 5.65, 'm_hawk', 1, [.43], 2, -.6),
  ] },
  'mihawk:thor': { handoff: 6.3, beats: [
    b(0, .35, 'tr_loi_xung', -1, [.44], 6, 1.5, true),
    b(1, 1.75, 'vs_chakra', 1, [.43], 3, -.6, true),
    b(0, 2.65, 'tr_xung_3', -1, [.22], 5, .5),
    b(1, 3.6, 'vs_chakra', 1, [.43], 3, -.5),
    b(1, 5.3, 'vs_shankha', 1, [.45], 5, -1.8),
  ] },
  'mihawk:vishnu': { handoff: 6.5, beats: [
    b(0, .35, 'vs_chakra', -1, [.43], 0, .6, true),
    b(0, 1.35, 'vs_chuy', -1, [.4], 0, 1),
    b(1, 2.35, 'tr_cuong_phong', 1, [.24, .44, .64, .86], 5, -.25, true),
    b(0, 4.25, 'vs_chakra', -1, [.43], 2.5, .5),
    b(1, 5.8, 'tr_goi_sam', 1, [.34], 7, -.4),
  ] },
  'vishnu:thor': { handoff: 6.25, beats: [
    b(0, .35, 'tr_loi_xung', -1, [.44], 6, 1.2, true),
    b(1, 1.65, 'm_senmetsu', 1, [.5, .7, .88, 1, 1.1], 5, -.2, true),
    b(0, 3.4, 'tr_nem_bua', -1, [.46, .76], 3.5, .6),
    b(1, 4.4, 'm_senmetsu', 1, [.5, .7, .88, 1, 1.1], 6, -.1),
  ] },
  'vishnu:mihawk': { handoff: 6.45, beats: [
    b(0, .35, 'm_kokuto', -1, [.86], 6, 1, true),
    b(1, 1.85, 'tr_goi_sam', 1, [.34], 5, -.3, true),
    b(1, 2.95, 'tr_nem_bua', 1, [.46, .76], 3, -.5),
    b(0, 3.95, 'm_hawk', -1, [.43], 3.8, .7),
    b(1, 5.45, 'tr_goi_sam', 1, [.34], 5, -.2),
  ] },
};
const native = (s: ArtScene): ArtDef => s.c.char === 'thor' ? thor : s.c.char === 'vishnu' ? vishnuCataclysm : DRIVE_ARTS.mihawk;
const route = (s: ArtScene) => RELAY_ROUTES[`${s.c.char}:${s.mates[0]?.char}`];
const readyTime = (s: ArtScene) => s.c.char === 'thor' ? 6.35 : s.c.char === 'mihawk' ? 2.18 : .85;
const nativeStart = (s: ArtScene) => route(s).handoff - readyTime(s);
const isLLR = (s: ArtScene) => s.c.char === 'thor' && s.mates[0]?.char === 'mihawk';
const duration = (s: ArtScene) => isLLR(s) ? LLR.end : nativeStart(s) + native(s).dur;
interface Flight { start: number; at: THREE.Vector3; dir: THREE.Vector3; speed: number; up: number }
function flightAt(s: ArtScene, flight: Flight | undefined, t: number) {
  const anchor = s.vars.relayAnchor as THREE.Vector3;
  if (!flight) return anchor.clone();
  const dt = Math.max(0, t - flight.start);
  const point = flight.at.clone().addScaledVector(flight.dir, flight.speed * (1 - Math.exp(-2 * dt)) / 2)
    .setY(Math.max(0, flight.at.y + flight.up * dt - 4.9 * dt * dt));
  const r = Math.hypot(point.x, point.z), limit = s.g.world.limit - .8;
  if (r > limit) { point.x *= limit / r; point.z *= limit / r; }
  return point;
}
function targetAt(s: ArtScene, t = s.t) { return flightAt(s, s.vars.relayFlight as Flight | undefined, t); }
/** Predict the same chained impulses for Thor's nail/camera mark. The native
 * storm prepares at this destination, not the target's old capture point. */
function nailMark(s: ArtScene, r: Route, time = r.handoff) {
  let flight: Flight | undefined;
  const events = r.beats.flatMap(beat => beat.hits.map((hit, j) => ({ beat, last: j === beat.hits.length - 1, time: beat.at + (beat.entry ? .38 : .08) + hit }))).sort((a, b) => a.time - b.time);
  for (const { beat, last, time } of events) {
    const at = flightAt(s, flight, time);
    flight = impulse(s, beat, last, time, at);
  }
  return flightAt(s, flight, time).setY(0);
}

function impulse(s: ArtScene, beat: Beat, last: boolean, time: number, at: THREE.Vector3): Flight {
  const ordered = route(s).ordered;
  return { start: time, at, dir: ordered && beat.transfer && last
    ? s.right.clone().addScaledVector(s.fwd, .22).normalize() : s.right.clone(),
    speed: ordered && beat.transfer && last ? 18 : (beat.push ?? 1) * beat.side * 2,
    up: last ? beat.lift : ordered ? 0 : Math.max(1.4, beat.lift * .35) };
}

function script(s: ArtScene) {
  if (isLLR(s)) return llrPilot(s);
  const r = route(s);
  s.at(0, () => {
    s.vars.relayAnchor = s.origin.clone(); s.vars.relayNative = {};
    s.vars.relayNailMark = nailMark(s, r, r.ordered ? nativeStart(s) + 7.53 : r.handoff);
    s.vars.relayOrdered = r.ordered === true;
    s.place(s.c, s.rel(-12, 0, 0), s.origin); s.pose(s.c, P.ready, true);
    for (const [i, p] of s.mates.entries()) {
      const style = p.style, bodyYaw = p.rig.body.rotation.y;
      s.onExit(() => { p.applyStyle(style, true); p.rig.body.rotation.y = bodyYaw; });
      s.place(p, r.ordered && i === 1 ? s.rel(1.4, 7.3, 0) : s.rel(-7, i ? 5 : -5, 0), s.origin);
      s.show(p, true); s.pose(p, P.ready, true);
    }
    cover(s, () => [s.mates[0], s.v], { yaw: -.72, radius: 8, rise: 4.2, fov: 46, blend: 0 });
  });
  // Main's real R prep runs only in its allocated background interval, never
  // replays at handoff. Its script state and clock stay separate from the route.
  const start = nativeStart(s), local = s.t - start;
  const first = s.c.char === 'thor' ? 1.95 : 0;
  if (local >= first) {
    const vars = s.vars.relayNative as Record<string, unknown>;
    if (s.c.char === 'thor') {
      vars.relayNailAt = readyTime(s);
      vars.relayNailAnchor = s.vars.relayNailMark;
      if (r.ordered) {
        vars.relayAerialCatch = true;
        vars.relayCatchPoint = () => targetAt(s, nativeStart(s) + 7.35).add(new THREE.Vector3(0, 1.15, 0));
      }
    }
    const previous = vars.relayLast as number | undefined;
    const view = new Proxy(s, {
      get(target, key, receiver) {
        if (key === 't') return target.t - start;
        if (key === 'prevT') return previous ?? first - .001;
        if (key === 'vars') return vars;
        if (key === 'def') return native(target);
        if (key === 'cam') return (shot: Shot) => {
          target.vars.relayLens = shot;
          if (target.t >= r.handoff) target.cam(shot);
        };
        // Ledger and KO echo use the real scene clock and total team budget.
        if (key === 'hit') return (...args: Parameters<ArtScene['hit']>) => { target.vars.relayNativeControl = true; target.hit(...args); };
        if (key === 'finish') return target.finish.bind(target);
        if (['flash', 'shake', 'say', 'grade'].includes(String(key)) && target.t < r.handoff) return () => {};
        if (key === 'pose') return (p: Player, ...args: Parameters<ArtScene['pose']> extends [Player, ...infer T] ? T : never) => {
          if (p !== target.v || target.t >= r.handoff) target.pose(p, ...args);
        };
        return Reflect.get(target, key, receiver);
      },
    });
    native(s).script(view);
    vars.relayLast = local;
  }
  if (!s.vars.relayNativeControl) {
    s.place(s.v, targetAt(s)); s.pose(s.v, s.v.pos.y > .2 ? P.float : P.hurt);
  }
  for (const [i, beat] of r.beats.entries()) playMove(s, beat, i);
  s.at(r.handoff, () => {
    const lens = s.vars.relayLens as Shot | undefined;
    if (lens) s.cam({ ...lens, blend: .12 });
    s.vars.relayHandoff = s.t;
  });
  // Show the actual retreat before withdrawing reserve bodies, not a cut-time pop.
  for (const [i, p] of s.mates.entries()) {
    s.at(r.handoff - .35, () => { s.vars[`retreat${i}`] = p.pos.clone(); });
    s.span(r.handoff - .35, r.handoff + .35, u => {
      const from = s.vars[`retreat${i}`] as THREE.Vector3;
      if (from) s.place(p, from.clone().addScaledVector(s.right, (i ? 1 : -1) * u * 4).setY(Math.max(0, from.y * (1 - u))));
      s.pose(p, P.lean);
    });
    s.at(r.handoff + .35, () => s.show(p, false));
  }
  relayCamera(s, r.beats, r.handoff);
}
function rAxis(s: ArtScene, forward: THREE.Vector3) { return route(s).ordered ? forward : s.fwd; }

function playMove(s: ArtScene, beat: Beat, index: number) {
  const p = s.mates[beat.seat], move = MOVES[beat.move];
  if (!move) throw new Error(`Relay missing native move ${beat.move}`);
  const length = move.dur + (beat.entry ? .38 : .08), end = beat.at + length;
  const clock = () => Math.min(move.dur, Math.max(0, s.t - beat.at - (beat.entry ? .38 : .08)));
  const key = `beat${index}`;
  const color = p.char === 'thor' ? 0x8bdcff : p.char === 'mihawk' ? 0x45ffad : 0xffc43a;
  s.at(beat.at, () => {
    const target = targetAt(s);
    const offset = beat.entry ? 7 : 3.5;
    s.vars[key] = { from: p.pos.clone(), mark: target, strike: target.clone(), forward: s.v.pos.clone().sub(p.pos).setY(0).normalize() };
    if (beat.entry) s.place(p, target.clone().addScaledVector(s.fwd, -offset).addScaledVector(s.right, beat.side * 3.8).setY(0), target);
    (s.vars[key] as { from: THREE.Vector3 }).from.copy(p.pos);
    p.applyStyle(move.style);
    if (beat.receive) {
      s.vars.relayReceiver = p;
      s.vars.relayReceipt = s.t;
    }
    s.vars.relayLastMove = beat.move;
    if (!s.g.headless && p.m.swords[0]) s.vfx.edge(() => hand(p), () => tip(p), color, length);
  });
  s.span(beat.at, end, () => {
    const state = s.vars[key] as { from: THREE.Vector3; mark: THREE.Vector3; strike: THREE.Vector3; forward: THREE.Vector3; locked?: boolean };
    if (!state) return;
    const t = clock(), entry = beat.entry ? .38 : .08;
    const k = THREE.MathUtils.smoothstep(s.t - beat.at, 0, entry + Math.min(.25, move.dur * .3));
    const ranged = ['vs_chakra', 'vs_shankha', 'tr_nem_bua', 'tr_goi_sam'].includes(beat.move);
    const reach = ranged ? 4 : 1.65;
    const axis = rAxis(s, state.forward);
    const lateral = new THREE.Vector3(axis.z, 0, -axis.x);
    const to = (state.locked ? state.strike.clone() : targetAt(s)).setY(0).addScaledVector(axis, -reach).addScaledVector(lateral, beat.side * (ranged ? 1.7 : .75));
    if (beat.move === 'm_kokuto') to.addScaledVector(s.fwd, THREE.MathUtils.smoothstep(t, .3, .38) * 3.3);
    if (beat.move === 'm_senmetsu') to.addScaledVector(s.right, Math.sin(t * 10) * 1.5);
    if (move.hop) { const [a, z, height] = move.hop; if (t >= a && t <= z) to.y = Math.sin((t - a) / (z - a) * Math.PI) * height; }
    // Actual root motion to the contact, with no mid-shot actor teleport.
    s.place(p, state.from.clone().lerp(to, k), beat.move === 'm_kokuto' ? state.mark.clone().addScaledVector(s.fwd, 6) : s.v.pos);
    if (s.t < beat.at + entry) s.pose(p, P.lean, true);
    else {
      s.animate(p, move.keys, t, true);
      if (move.arcs) p.applyArcs(move.arcs, t, s.dt);
      if (move.spin) { const [a, z, n] = move.spin; const u = THREE.MathUtils.clamp((t - a) / (z - a), 0, 1); p.rig.body.rotation.y = t >= a && t <= z ? n * Math.PI * 2 * (1 - (1 - u) ** 2) : 0; }
      if (move.styleAt) for (const [time, style] of move.styleAt) if (t >= time) p.applyStyle(style);
      p.root.updateMatrixWorld(true);
    }
  });
  s.at(end, () => { p.rig.body.rotation.y = 0; });
  const windup = beat.at + (beat.entry ? .38 : .08);
  if (beat.move === 'tr_nem_bua') s.at(windup + 1.02, () => { (p.m as ThorModel).hammer.visible = true; });
  const emit = beat.move === 'vs_chakra' ? .22 : beat.move === 'tr_nem_bua' ? .26 : beat.move === 'vs_shankha' ? .28 : undefined;
  if (emit !== undefined) s.at(windup + emit, () => projectile(s, p, beat.move, color));
  for (const [j, hit] of beat.hits.entries()) {
    const contact = windup + hit;
    s.at(contact - .065, () => { if (beat.entry || j === beat.hits.length - 1) s.slow(.32, .13); });
    s.at(contact, () => {
      const here = targetAt(s);
      const state = s.vars[key] as { strike: THREE.Vector3; forward: THREE.Vector3; locked?: boolean };
      state.strike.copy(here); state.locked = true;
      s.place(s.v, here);
      const last = j === beat.hits.length - 1;
      const up = last ? beat.lift : route(s).ordered ? 0 : Math.max(1.4, beat.lift * .35);
      s.vars.relayFlight = impulse(s, beat, last, s.t, here);
      if (beat.transfer && last) {
        const receive = route(s).beats.find(b => b.receive)!;
        s.vars.relayTransfer = { start: s.t, until: receive.at + .08 + receive.hits[0], receiver: s.mates[1] };
      }
      if (beat.receive && j === 0) s.vars.relayReceivedAt = s.t;
      if (route(s).ordered) s.vars.relayContactLog = [...((s.vars.relayContactLog as unknown[]) ?? []), { seat: beat.seat, move: beat.move, t: s.t, at: here.toArray(), up: (s.vars.relayFlight as Flight).up }];
      s.pose(s.v, up > 0 ? P.float : P.hurt, true);
      s.hit(last ? .022 : .009, { power: last ? .8 : .35, stop: last ? .085 : .035 });
      s.vars.relayContacts = ((s.vars.relayContacts as number) ?? 0) + 1;
      const center = s.v.center();
      s.g.fx.sparks(center, last ? 10 : 5, color, last ? 7 : 4);
      s.shake(last ? .5 : .18);
      if (beat.move.startsWith('m_')) {
        s.sfx.slash(last ? .8 : .4);
        if (beat.move !== 'm_kokuto') s.vfx.crescent(center, p.yaw, move.hits?.[0]?.fx && !Array.isArray(move.hits[0].fx) ? move.hits[0].fx.roll : -.4,
          2.6, color, 0x211039, .24, { ink: true, pitch: -.1 });
      } else if (p.char === 'thor') {
        s.sfx.thunder(last ? .6 : .22);
        if (beat.move === 'tr_goi_sam') s.g.fx.bolt(center.clone().setY(14), center, color, .2, .24, .07, false);
        else s.g.fx.bolt(hand(p), center, color, .14, .12, .08, false);
        if (beat.move === 'tr_cuong_phong') s.vfx.shock(p.pos.clone().setY(.1), 4.6, color, .35, { ground: true });
      } else {
        s.sfx.hit(last ? .8 : .4);
        if (beat.move === 'vs_bo3') {
          s.sfx.slash(.6);
          s.vfx.crescent(center, p.yaw, j % 2 ? .5 : -.5, 3.2, 0xfff2b0, color, .22, { pitch: -.1 });
        }
        if (beat.move === 'vs_chuy') { s.g.fx.dustPuff(here, 9, 0xb8a080, 1.6); s.vfx.shock(here.clone().setY(.1), 4, color, .4, { ground: true }); }
      }
    });
  }
}
function projectile(s: ArtScene, p: Player, id: string, color: number) {
  const from = hand(p), to = s.v.center();
  if (s.g.headless) return;
  if (id === 'vs_chakra') {
    const disc = makeChakra(s.g.fx, .72), start = s.t;
    s.vfx.attach(disc.group, .65, (_k, dt) => {
      const age = s.t - start, u = Math.min(1, age / .21);
      const v = age < .28 ? from.clone().lerp(to, u) : to.clone().lerp(hand(p), Math.min(1, (age - .28) / .37));
      disc.group.position.copy(v).addScaledVector(s.right, Math.sin(age / .65 * Math.PI * 2) * .65);
      disc.group.lookAt(s.v.center()); disc.spin(dt, 32);
    });
  } else if (id === 'tr_nem_bua') {
    const model = p.m as ThorModel, shown = model.hammer.visible;
    model.hammer.visible = false; s.onExit(() => { model.hammer.visible = shown; });
    const prop = buildMjolnirMesh(); ownProp(prop.group); prop.mat.dispose();
    const start = s.t;
    s.vfx.attach(prop.group, .72, () => {
      const age = s.t - start;
      const beyond = from.clone().lerp(to, 1.45);
      const point = age < .2 ? from.clone().lerp(to, age / .2) : age < .35 ? to.clone().lerp(beyond, (age - .2) / .15) : age < .5 ? beyond.clone().lerp(to, (age - .35) / .15) : to.clone().lerp(hand(p), Math.min(1, (age - .5) / .2));
      prop.group.position.copy(point); prop.group.rotation.x = age * 32;
      if (age >= .69) model.hammer.visible = shown;
    });
  } else {
    s.sfx.bell(220, .5);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false }));
      s.vfx.attach(ring, .45, k => { const u = 1 - k; ring.position.copy(from).lerp(to, Math.min(1, u * 1.6)); ring.lookAt(to.clone().add(to.clone().sub(from))); ring.scale.setScalar(.25 + u * (2 + i * .35)); (ring.material as THREE.MeshBasicMaterial).opacity = k * .5; }, i * .045);
    }
  }
}
export const relayTrio: TeamArtDef = {
  id: 'relay-trio', name: 'TAM TUYỆT · TIẾP SỨC', vi: 'Lôi Chùy · Hắc Đao · Thần Luân',
  desc: 'Sáu đường nối chiêu theo ghế hỗ trợ; chủ tướng chuẩn bị R song song và kết liễu.',
  members: [['thor'], ['mihawk'], ['vishnu']], strict: true, reserveOrder: true,
  style: 'weapon', trigger: { kind: 'rush', range: 24, speed: 32 },
  dmg: 150, dur: 14, col: [0x8bdcff, 0xffc43a, 0x14152c],
  motif: { notes: [0, 7, 12], base: 196, type: 'triangle' },
  sceneDuration: duration, authoredResolution: true, script,
};
