import type { Material, Object3D } from 'three'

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

/** A Troika material array contains derived render passes, not base slots.
 * Never feed it back to Text.material's single-material setter. Retain the
 * live text material untouched when isolating shared HEX mesh materials.
 */
export function remapPlainDrawableMaterials(
  node: Object3D & { material: Material | Material[] },
  isolate: (material: Material) => Material,
) {
  if (isLiveSdfText(node)) return
  const base = node.material
  node.material = Array.isArray(base) ? base.map(isolate) : isolate(base)
}
