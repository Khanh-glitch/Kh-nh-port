import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = p => readFileSync(resolve(root, p), 'utf8');

// 1. Cockpit contextual onboarding & selective attention guidance
const tour = read('assets/immersive/src/cabin-tour.js');
assert.match(tour,/localStorage.getItem/,'Persistent first-visit orientation');
assert.match(tour,/co-cutout/,'Real-key spotlight');
assert.match(tour,/orbita-locale-change/,'Localized guide');
assert.match(tour,/prefers-reduced-motion/,'Respect reduced motion');
assert.match(tour,/orbita-cabin-guide-step/,'The legend locates actual existing key groups, not substitute screen-name buttons');

const inst = read('assets/immersive/src/cabin-instruments.js');
assert.match(inst, /cabin-key-tip/, 'Physical keys expose world-space hover micro-labels (recognition over recall)');
assert.match(inst, /touringNow\?\.1/, 'Unrelated physical keys dim during onboarding for selective salience');
assert.match(inst, /pressTimes/, 'Physical keycaps produce tactile press rebound feedback');

const space = read('assets/immersive/src/SpaceScene.js');
assert.match(space, /smoothGuideGain/, 'Cockpit tour house-light dim smoothly damps instead of snapping');
assert.match(space, /dragged/, 'Canopy warp click guards against drag gestures and accidental activation');

// 2. De-duplicated tri-screen hierarchy & medium-native Stage Experiences
const deck = read('assets/immersive/src/spatial-deck.js');
assert.doesNotMatch(deck, /sd-nav-button/, 'Center screen removes duplicate ‹/› toolbar chrome already on physical keys');
assert.match(deck, /mountStagePreview/, 'Center screen dispatches medium-native exhibition stages');
assert.match(deck, /sd-guide-btn/, 'Guide replay (?) is directly discoverable inside Screen 02 header');
assert.match(deck, /sd-media-bar/, 'Embedded playback/games display explicit input-ownership and exit strip');
assert.match(deck, /sd-touch-dock/, 'Mobile/coarse-pointer viewports expose a dedicated responsive quick dock');
assert.match(deck, /ORBITA_COCKPIT_CMD/, 'Cockpit accepts forwarded keyboard commands sent prior to iframe focus');

const stages = read('assets/immersive/src/stage-experiences.js');
for (const fn of ['mountMusicStage', 'mountPhotoSheetStage', 'mountTheatreStage', 'mountGameStage', 'mountProductStage', 'mountResearchStage', 'mountCinemaStage']) {
  assert.ok(stages.includes(`function ${fn}`), `Missing medium-native stage renderer: ${fn}`);
}
assert.match(stages, /createAnalyser/, 'Music stage drives live harmonic spectrum from real Web Audio AnalyserNode');
assert.match(stages, /cue:114/, 'Mùa Hạ Thứ 18 preserves real owner highlight cue at 1:54');
assert.match(stages, /cue:82/, 'Nếu Ngày Mai preserves real owner highlight cue at 1:22');

// Every local media asset referenced by stage-experiences.js must ship inside dist-pages/
const distAssets = [
  'dist-pages/reality/mua-ha-thu-18.mp3',
  'dist-pages/portfolio/films/mua-ha.mp4',
  'dist-pages/portfolio/films/ngay-mai.mp4',
  'dist-pages/portfolio/films/coravamaris.mp4',
  'dist-pages/assets/stage/mcyt-crew-stage.jpg',
  'dist-pages/assets/immersive/portfolio/deck-ripple-30s.mp4',
  'dist-pages/assets/immersive/portfolio/heroes-gameplay-v2.mp4',
  'dist-pages/assets/immersive/portfolio/ragnarok-gameplay-v2.mp4',
  'dist-pages/assets/immersive/portfolio/live-performance.webp',
  'dist-pages/assets/immersive/portfolio/mot-chut-yeu-thuong-3.webp',
  'dist-pages/assets/immersive/portfolio/neu-ngay-mai.webp',
  'dist-pages/assets/immersive/portfolio/prompt-to-play-vnggames.webp',
  'dist-pages/portfolio/performance/stage-01-panel.jpg',
  'dist-pages/portfolio/vng/5dm43165.jpg',
];
for (const asset of distAssets) {
  const full = resolve(root, asset);
  assert.ok(existsSync(full) && statSync(full).size > 0, `Missing built local asset: ${asset}`);
}

// 3. Complementary Screen 01 & Screen 03 instruments
const ed = read('assets/immersive/src/editorial-instruments.js');
assert.match(ed, /ed-copy/, 'Screen 01 offers one-click copy email with visual confirmation');
assert.match(ed, /ed-toc-chip/, 'Screen 03 mounts sticky horizontal chapter jump pills for long README dossiers');
assert.match(ed, /ed-island-bridge/, 'Screen 03 links cockpit dossiers to their deeper 3D island exhibits');
assert.match(ed, /ed-related-btn/, 'Screen 03 supports lateral browsing within the same discipline');

// 4. Island spatial glass language, Cinémathèque & non-blocking movement
const glass = read('source/src/scene/SpatialGlass.tsx');
assert.match(glass, /vGrazing/, 'SpatialGlass shader includes oblique Fresnel grazing rim lift');
assert.match(glass, /export function SpatialRule/, 'Shared tapered hairline rule exported from SpatialGlass');

const dossier = read('source/src/scene/EditorialDossier.tsx');
assert.doesNotMatch(dossier, /<SpatialGlass/, 'Owner correction: native dossier text takes priority without a duplicate glass slab');
assert.match(dossier, /ISLAND_PROJECTS/, 'Every zone reads the canonical project facts');
assert.match(dossier, /orbita-dossier-page/, 'EditorialDossier supports [ / ] keyboard pagination while moving');
assert.match(dossier, /dist > 8\.6/, 'EditorialDossier gently releases when visitor walks far away');

const cinema = read('source/src/scene/Cinema.tsx');
assert.match(cinema, /SpatialGlass width=\{2\.48\} height=\{\.44\} accent="#e5c68d" variant="cinema"/, 'Cinema controls use feathered warm-brass spatial glass instead of hard boxes');

const player = read('source/src/scene/Player.tsx');
assert.match(player, /const canMove = !s\.paused && !trans\.active && !seated/, 'Walking remains active when an anchored world dossier is open');
assert.match(player, /export function enableFreeLook/, 'Graceful free drag-look fallback exported for locked-pointer limits');
assert.match(player, /visibilitychange/, 'Held keys are reset cleanly on tab hide to prevent stuck movement');

const overlay = read('source/src/ui/Overlay.tsx');
assert.match(overlay, /\(active \|\| Boolean\(panel\)\)/, 'Targeting reticle stays visible over open 3D dossiers while pointer-locked');
assert.match(overlay, /orb-fov-cone/, 'Minimap includes a live FOV view-cone wedge');
assert.match(overlay, /KÉO CHUỘT ĐỂ NHÌN/, 'Pause screen offers transparent fallback to free drag-look');

// 5. Embedded standalone HTML contains the synchronized upgrades & zero private source URLs
const builtHtml = read('dist-pages/index.html');
const embedTag = '<script id="orbita-embedded-map" type="application/json">';
const start = builtHtml.indexOf(embedTag) + embedTag.length;
const map = JSON.parse(builtHtml.slice(start, builtHtml.indexOf('</script>', start)));
const playerJs = Buffer.from(map['orbita/scene/Player'].split(',')[1], 'base64').toString('utf8');
const glassJs = Buffer.from(map['orbita/scene/SpatialGlass'].split(',')[1], 'base64').toString('utf8');
assert.ok(playerJs.includes('enableFreeLook'), 'Built standalone ships updated Player input ownership');
assert.ok(glassJs.includes('vGrazing'), 'Built standalone ships upgraded Fresnel SpatialGlass');
assert.ok(/cabin-instruments\.js\?v=[a-f0-9]{12}/.test(read('dist-pages/assets/immersive/index.html')), 'Built cockpit import map references updated cabin-instruments revision');

console.log('OVERHAUL_SPATIAL_CONTRACTS_PASS: all onboarding, tri-screen media, spatial art direction, input freedom, and built bundle contracts verified');
