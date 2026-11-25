import type { Game } from '../game';
import type { Player } from '../player';
import type { Layer } from '../divine';
import type { Object3D } from 'three';

/** Render-only face readability. Native effects continue ticking underneath;
 * restore all visibility even if a render throws. Arena meshes are never touched. */
export function relayFaceExposure(g: Game, paint: () => void) {
  const s = g.team?.director.scene;
  const actor = s?.vars.relayHeroInsert as Player | undefined;
  if (!s || !actor) { paint(); return; }
  const hidden: Object3D[] = [];
  const hide = (o: Object3D) => { if (o.visible) { hidden.push(o); o.visible = false; } };
  try {
    for (const { obj } of g.fx.items) if (obj.position.distanceTo(actor.pos) < 7) hide(obj);
    const cast = s.vars[`nativeL${actor.char === 'mihawk' ? 0 : 1}`] as { layer: Layer } | undefined;
    for (const item of cast?.layer.items ?? []) hide(item.obj);
    hide(g.fx.dust.mesh);
    paint();
  } finally { for (const o of hidden) o.visible = true; }
}
