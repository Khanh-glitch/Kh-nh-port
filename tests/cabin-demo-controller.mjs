// Actual first-use/click/mobile behavior lives in orientation-review.cjs.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8'),tour=read('assets/immersive/src/cabin-tour.js');
assert(!existsSync('assets/immersive/src/cabin-demo.js'));
assert.match(tour,/SEEN='menniverse.orientation.v7'/);assert.match(tour,/if\(!seen\(\)\)request\(true\)/);
assert.doesNotMatch(tour,/co-next|co-back|co-progress|aria-modal|role="dialog"|dataset.cabinTour|step\+\+/,'A spatial legend is not a modal button lesson');
assert.match(tour,/Chọn một bước để nhìn gần màn thật/);assert.match(tour,/mesh.geometry.boundingBox/,'Project actual controls and selected real display');assert.match(tour,/actions:\['previous','next'\]/);assert.match(tour,/names:\['Khởi hành','Explore'\]/);
assert.match(tour,/orbita-screen-focus-request/,'The names are functional focus controls');
assert.match(tour,/e.code==='Escape'/);assert.match(tour,/e.code==='KeyH'/);assert.match(tour,/click\(\)\{return false\}/,'Do not swallow a real physical click');
assert.match(tour,/co-launcher/,'Help remains directly visible after dismissal');
assert.match(tour,/pointerdown',pointer,true/,'Dismiss on real use, without preventing the underlying action');
assert.match(tour,/window.removeEventListener/);assert.match(tour,/host.remove\(\);launcher.remove\(\);style.remove\(\)/);
for(const file of ['App.js','readingView.js','spatial-deck.js'])assert.doesNotMatch(read('assets/immersive/src/'+file),/dataset.cabinTour/,'No obsolete modal ownership guard: '+file);
assert.doesNotMatch(read('assets/immersive/src/spatial-deck.js'),/mountCabinDemo|sd-view-hint|viewHint/);
assert.doesNotMatch(read('source/src/scene/Experience.tsx'),/SpatialHint|SpatialWelcome/);
console.log('CABIN_ORIENTATION_CONTRACT_PASS: compact actual-button guide: all numbered destinations, browsing and island; no modal/focus trap, persistent replay and teardown');
