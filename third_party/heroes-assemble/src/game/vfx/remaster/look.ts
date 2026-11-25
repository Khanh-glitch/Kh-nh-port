// Presentation-only choices. Never part of a saved fighter or combat input.
export const VFX_LOOKS = [
  { id: 'legacy', label: 'Gốc' },
  { id: 'xhigh', label: 'Xhigh' },
  { id: 'integrated', label: 'Tích hợp' },
] as const;
export type VfxLook = (typeof VFX_LOOKS)[number]['id'];
export const DEFAULT_VFX_LOOK: VfxLook = 'integrated';
export function isVfxLook(value: unknown): value is VfxLook {
  return VFX_LOOKS.some(look => look.id === value);
}

// Contact cues travel with the hit. Inferring the caster from a theme is
// ambiguous in mirrors, and a lob can land after its original move has ended.
export const CONTACT_ULT = 1;
export const CONTACT_MAGMA_ORB = 2;
