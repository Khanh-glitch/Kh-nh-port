// Owner-approved additions go here; existing catalogue fields remain the
// fallback. This file is intentionally content-only: no renderer edits needed.
// Each entry may supply summary, role, points, outcome, image, source, embed,
// en (same text fields), and dossier: {sections:[{title,body,image,caption}]}.
// Images reference unchanged files under assets/immersive/portfolio/.
// Do not publish private working links or inferred metrics/responsibilities.
export const PROJECT_DOSSIERS = {
 'que-qua-quao': {},
 'bigbass-splash-ads': {},
 'thanh-am-cua-hoa-binh': {},
};

export function applyDossier(work){
 const extra=PROJECT_DOSSIERS[work.id];
 return extra?{...work,...extra,en:{...work.en,...extra.en}}:work;
}
