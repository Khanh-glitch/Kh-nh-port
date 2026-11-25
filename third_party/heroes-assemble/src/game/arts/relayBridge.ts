import * as THREE from 'three';
import { MOVES } from '../moves';
import { P, type ArtScene } from './director';
import { cover, hand, tip } from './blocking';

// Existing Hắc Hồi's two hits send the foe down a lane; Vamana Bộ meets
// that flight. These are native keys/arcs/spin and native knockback impulses.
export const BRIDGE = { start: 3.65, swing: 3.95, launch: 4.29, receive: 4.87, catch: 5.02, end: 5.4 };
interface BridgeState {
  origin: THREE.Vector3; dir: THREE.Vector3; outgoing: THREE.Vector3;
  receiverFrom: THREE.Vector3; receiverMark: THREE.Vector3; caught?: THREE.Vector3;
  log: { move: string; t: number; at: number[]; kb: number; up: number }[];
}
export function bridgeTarget(s: ArtScene, at: number): THREE.Vector3 {
  const b = s.vars.relayBridge as BridgeState;
  const launch = MOVES.m_kuro.hits![1];
  if (at < BRIDGE.launch) return b.origin.clone();
  if (at < BRIDGE.catch) {
    const dt = at - BRIDGE.launch;
    return b.origin.clone().addScaledVector(b.dir, launch.kb * (1 - Math.exp(-2 * dt)) / 2)
      .setY(Math.max(0, b.origin.y + (launch.up ?? 0) * dt - 4.9 * dt * dt));
  }
  const dt = Math.min(.65, at - BRIDGE.catch), hit = MOVES.vs_bo1.hits![0];
  const caught = b.caught ?? bridgeTarget(s, BRIDGE.catch - .00001);
  return caught.clone().addScaledVector(b.dir, -hit.kb * (1 - Math.exp(-2 * dt)) / 2).setY(Math.max(0, caught.y - 4.9 * dt * dt));
}
export function relayBridge(s: ArtScene) {
  const sword = s.mates[0], receiver = s.mates[1];
  s.at(BRIDGE.start, () => {
    const origin = s.v.pos.clone(), dir = s.right.clone().addScaledVector(s.fwd, .18).normalize();
    const travel = MOVES.m_kuro.hits![1].kb * (1 - Math.exp(-2 * (BRIDGE.catch - BRIDGE.launch))) / 2;
    const receiverMark = origin.clone().addScaledVector(dir, travel + 1.8);
    s.vars.relayBridge = { origin, dir, outgoing: sword.pos.clone(), receiverFrom: receiver.pos.clone(), receiverMark, log: [] } satisfies BridgeState;
    const rotation = sword.rig.body.rotation.y, swordStyle = sword.style, receiverStyle = receiver.style;
    s.onExit(() => { sword.rig.body.rotation.y = rotation; sword.applyStyle(swordStyle, true); receiver.applyStyle(receiverStyle, true); });
    sword.applyStyle(MOVES.m_kuro.style);
    s.vfx.edge(() => hand(sword), () => tip(sword), 0xff3050, .3 + MOVES.m_kuro.dur);
  });
  const b = s.vars.relayBridge as BridgeState | undefined;
  if (!b) return;
  s.span(BRIDGE.start, BRIDGE.swing, u => {
    const to = b.origin.clone().addScaledVector(b.dir, -2);
    s.place(sword, b.outgoing.clone().lerp(to, THREE.MathUtils.smoothstep(u, 0, 1)), b.receiverMark);
    s.pose(sword, P.lean);
  });
  s.span(BRIDGE.start, BRIDGE.receive, u => {
    s.place(receiver, b.receiverFrom.clone().lerp(b.receiverMark, THREE.MathUtils.smoothstep(u, 0, .72)), b.origin);
    s.pose(receiver, P.lean);
  });
  for (const [p, id, start] of [[sword, 'm_kuro', BRIDGE.swing], [receiver, 'vs_bo1', BRIDGE.receive]] as const) {
    const move = MOVES[id];
    s.at(start, () => p.applyStyle(move.style));
    s.span(start, start + move.dur, () => {
      const t = Math.min(move.dur, s.t - start);
      if (id === 'vs_bo1') s.place(p, b.receiverMark.clone().addScaledVector(b.dir, -6 * Math.min(.15, t)));
      s.animate(p, move.keys, t, true);
      if (move.arcs) p.applyArcs(move.arcs, t, s.dt);
      if (move.spin) {
        const [a, z, n] = move.spin, u = THREE.MathUtils.clamp((t - a) / (z - a), 0, 1);
        p.rig.body.rotation.y = t < z ? n * Math.PI * 2 * (1 - (1 - u) ** 2) : 0;
      }
      s.face(p, id === 'm_kuro' ? b.receiverMark : b.origin);
    });
    for (const [i, hit] of move.hits!.entries()) s.at(start + hit.t, () => {
      const at = s.v.center();
      b.log.push({ move: id, t: s.t, at: s.v.pos.toArray(), kb: hit.kb, up: hit.up ?? 0 });
      s.hit(.014, { power: .65, stop: hit.stop ?? .06, sfx: hit.sfx ?? 'heavy' });
      s.react(id === 'm_kuro' ? 'cut' : 'thrust');
      const fx = hit.fx ? Array.isArray(hit.fx) ? hit.fx : [hit.fx] : [];
      for (const f of fx) s.g.fx.slash(s.v.pos, p.yaw, f, 1.15, 1, { power: .8, theme: p.theme });
      s.g.fx.sparks(at, 10, id === 'm_kuro' ? 0xff4060 : 0xffc43a, 7);
      s.pose(s.v, id === 'm_kuro' && i === 1 ? P.float : P.hurt, true);
      if (id === 'vs_bo1') { b.caught = s.v.pos.clone(); s.sfx.crack(); s.shake(.5); }
      else { s.sfx.slash(.8); if (i === 1) s.g.fx.ring(p.pos, 4.7, 0xff4060, .45); }
    });
  }
  if (s.t >= BRIDGE.launch && s.t <= BRIDGE.catch + .65) {
    s.place(s.v, bridgeTarget(s, s.t)); s.pose(s.v, s.v.pos.y > .2 ? P.float : P.hurt);
  }
  s.at(BRIDGE.catch + .65, () => {
    s.place(s.v, bridgeTarget(s, BRIDGE.catch + .65));
    // The native R must end where the exchange delivered the victim, not snap
    // them back to the original nail mark on the shared-impact frame.
    const native = s.vars.relayNative as { P1: THREE.Vector3 };
    native.P1.copy(s.v.pos); s.origin.copy(s.v.pos);
  });
  s.at(BRIDGE.start, () => cover(s, () => [sword, receiver, s.v], { yaw: -.9, radius: 10.5, rise: 2.5, fov: 50, margin: .7, blend: .08 }));
  s.at(BRIDGE.launch, () => {
    const origin = s.v.center();
    // Stay on one side of the lane. Track the flight continuously and reveal
    // the receiver at its end; never insert a face shot to hide a relocation.
    s.cam({ pos: () => s.v.center().addScaledVector(s.fwd, -7).addScaledVector(b.dir, -2.5).add(new THREE.Vector3(0, 2, 0)),
      look: () => s.v.center().lerp(receiver.center(), .28), fov: 52, blend: .09 });
    s.vars.relayBridgeLaunch = origin;
  });
  s.at(BRIDGE.catch, () => cover(s, () => [receiver, s.v], { yaw: -.9, radius: 7.8, rise: 1.5, fov: 46, margin: .6, blend: .06 }));
  s.at(BRIDGE.end, () => { sword.rig.body.rotation.y = 0; });
}
