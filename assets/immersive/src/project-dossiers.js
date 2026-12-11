// Owner-approved additions go here; existing catalogue fields remain the
// fallback. This file is intentionally content-only: no renderer edits needed.
// Each entry may supply summary, role, points, outcome, image, source, embed,
// en (same text fields), and dossier: {sections:[{title,body,image,caption}]}.
// Images reference unchanged files under assets/immersive/portfolio/.
// Do not publish private working links or inferred metrics/responsibilities.
export const PROJECT_DOSSIERS = {
 'que-qua-quao': {},
 'get-downtown-2023': {image:'get-downtown-2023.png'},
 'ban-giao-huong-xanh': {image:'ban-giao-huong-xanh-context.jpg'},
 'mua-ha-thu-18': {image:'mua-ha-frame.png'},
 'crowd-effect-experiment': {image:'crowd-effect-frame.png'},
 // Both existing catalogue entries intentionally reference the same original
 // Drive storytelling film. A real frame is shared, not invented separate art.
 'war-remnants-documentary': {image:'thanh-am-frame.png'},
 'bigbass-splash-ads': {},
 'thanh-am-cua-hoa-binh': {image:'thanh-am-frame.png'},
};

export function applyDossier(work){
 const extra=PROJECT_DOSSIERS[work.id];
 return extra?{...work,...extra,en:{...work.en,...extra.en}}:work;
}
