import * as THREE from 'three';
import { joint } from './blocking';
import type { Game } from '../game';
import type { ArtScene } from './director';
const lenses = new WeakMap<ArtScene, THREE.PerspectiveCamera>();

/** Three simultaneous cameras in the actual arena, not isolated portraits.
 * Only the other participants are excluded per panel; scenery, weather, lights
 * and running native effects remain live. No simulation tick occurs here. */
export function renderRelaySplit(g: Game) {
  const s = g.team?.director.scene;
  if (!s?.vars.relaySplit) return;
  const r = g.renderer, size = r.getSize(new THREE.Vector2());
  const viewport = r.getViewport(new THREE.Vector4()), scissor = r.getScissor(new THREE.Vector4());
  const test = r.getScissorTest(), auto = r.autoClear;
  let camera = lenses.get(s);
  if (!camera) { camera = new THREE.PerspectiveCamera(38, 1, .1, 240); lenses.set(s, camera); }
  const actors = [s.mates[0], s.c, s.mates[1]];
  const visibility = [...actors, s.v].map(actor => [actor.root, actor.root.visible] as const);
  // A giant R stage belongs in the Main's lens, not across both supports'
  // faces. Route complete owned effects, not cheaper substitutes. Untagged
  // arena/weather/particles remain live in all panels.
  const routed: [THREE.Object3D, boolean, number][] = [];
  g.scene.traverse(obj => { if (typeof obj.userData.relayPanelOwner === 'number') routed.push([obj, obj.visible, obj.userData.relayPanelOwner]); });
  const age = THREE.MathUtils.clamp(Number(s.vars.relaySplitAge ?? 0) / .72, 0, 1);
  const eased = age * age * (3 - 2 * age);
  // Side panels enter from the edges around the live Main, then compress into
  // a three-way eyeline. Scissors stay contiguous: no black/revealed gaps.
  const open = THREE.MathUtils.smoothstep(age, 0, .24);
  const side = .28 * open;
  const edges = [0, side, 1 - side, 1];
  try {
    r.autoClear = false; r.setScissorTest(false); r.clear(true, true, false); r.setScissorTest(true);
    for (const [i, actor] of actors.entries()) {
      const x = Math.round(size.x * edges[i]);
      const width = Math.round(size.x * edges[i + 1]) - x;
      if (width < 6) continue;
      r.setViewport(x, 0, width, size.y); r.setScissor(x + 2, 2, width - 4, size.y - 4);
      r.clear(true, true, false);
      for (const [root] of visibility) root.visible = root === actor.root;
      for (const [obj, visible, owner] of routed) obj.visible = visible && owner === actor.root.id;
      const head = joint(actor, 'head');
      const fwd = actor.facing(new THREE.Vector3());
      const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
      camera.aspect = width / size.y;
      camera.fov = Math.min(76, 38 * Math.max(1, .48 / camera.aspect)); camera.updateProjectionMatrix();
      // A short live dolly and inward three-quarter eyelines; arena masonry,
      // sky and the evolving native effects establish this is the same moment.
      const distance = THREE.MathUtils.lerp(i === 1 ? 7.2 : 5.4, i === 1 ? 4.8 : 3.7, eased);
      const lateral = i === 0 ? -1.8 + eased * .75 : i === 2 ? 1.8 - eased * .75 : .8 - eased * .45;
      camera.position.copy(head).addScaledVector(fwd, distance).addScaledVector(right, lateral)
        .add(new THREE.Vector3(0, i === 1 ? 1.2 : .55, 0));
      camera.lookAt(head.clone().add(new THREE.Vector3(0, i === 1 ? .25 : .1, 0)));
      // Preserve every live effect, including dust; framing, not effect removal,
      // carries readability. No extra simulation tick occurs for these lenses.
      if (g.headless) r.render(g.scene, camera);
      else g.post.renderPanel(r, g.scene, camera,
        new THREE.Vector4(x, 0, width, size.y), new THREE.Vector4(x + 2, 2, width - 4, size.y - 4),
        g.manualView && !g.post.cinematic, g.cinematicUltimates ? Math.max(g.ultimateCamera.weight, s.g.artDirector?.cameraWeight ?? 0) : 0);
    }
  } finally {
    for (const [obj, visible] of routed) obj.visible = visible;
    for (const [root, visible] of visibility) root.visible = visible;
    r.setViewport(viewport); r.setScissor(scissor); r.setScissorTest(test); r.autoClear = auto;
  }
}
