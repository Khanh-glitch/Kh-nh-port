// Owner-approved repair of six archived RIPPLE references. Keep exact paths;
// do not redirect unrelated missing project documentation.
export const RIPPLE_REPOSITORY = 'https://github.com/Khanh-glitch/RIPPLE';
export const RIPPLE_RETIRED_PATHS = [
 'SOURCES.md',
 'docs/physics-3d-integration.md',
 'docs/revision2-verification.json',
 'docs/sfx-asmr.md',
 'docs/showcase/portrait/README.md',
 'scripts/solutions/',
];
export function currentReadmeReference(url){
 if(typeof url!=='string')return url;
 try{
  const u=new URL(url);
  if(u.origin==='https://github.com' && RIPPLE_RETIRED_PATHS.some(path=>u.pathname===`/Khanh-glitch/RIPPLE/blob/main/${path}`))return RIPPLE_REPOSITORY;
 }catch{/* Relative/internal anchors are handled by the reader. */}
 return url;
}
