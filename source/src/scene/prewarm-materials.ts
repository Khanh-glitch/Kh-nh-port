import type { Object3D } from 'three'

/** Troika owns the live SDF atlas and the derived fill/outline materials.
 * Three.Mesh.copy passes its material array to Text's single-base setter;
 * even reading the resulting clone's material throws during GPU prewarm.
 * Detect the Text shape without invoking its lazy material/atlas getters.
 */
export function isLiveSdfText(node: Object3D): boolean {
  return 'textRenderInfo' in node && 'sync' in node && typeof node.sync === 'function'
}

export function cloneDrawableForPrewarm(node: Object3D): Object3D | undefined {
  return isLiveSdfText(node) ? undefined : node.clone(false)
}
