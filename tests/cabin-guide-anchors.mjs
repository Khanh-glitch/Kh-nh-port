import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quadBounds,nearestQuadEdge,guideRoute,quadCornersPath} from '../assets/immersive/src/cabin-guide-anchors.js';
const quad=[{x:200,y:300},{x:500,y:340},{x:480,y:550},{x:190,y:500}];
assert.deepEqual(quadBounds(quad),{x:190,y:300,w:310,h:250});
function edgeDistance(p,q){const n=nearestQuadEdge(q,p);return Math.hypot(n.x-p.x,n.y-p.y)}
const topCard={left:40,right:700,top:20,bottom:160},button={left:200,width:90};
const below=guideRoute(topCard,button,quad);assert.equal(below.source.y,160);assert.equal(below.source.x,245);assert(edgeDistance(below.target,quad)<1e-8);assert(below.target.y<340,'Connect to the top glass edge, not its bottom AABB');
const bottomCard={left:40,right:700,top:650,bottom:800},above=guideRoute(bottomCard,button,quad);assert.equal(above.source.y,650);assert(edgeDistance(above.target,quad)<1e-8);assert(above.target.y>500);
const shifted=quad.map(p=>({x:p.x+85,y:p.y-50}));assert.notDeepEqual(guideRoute(topCard,button,shifted).target,below.target,'Track projected camera motion');
assert.equal((quadCornersPath(quad).match(/M/g)||[]).length,4);assert(quadCornersPath(quad).includes('L200 300'));
const tour=readFileSync('assets/immersive/src/cabin-tour.js','utf8');assert(tour.includes('__orbitaGlassQuad'));assert(tour.includes('for(const mesh of keys)'),'Retain all side-console button targets');assert(tour.includes('destinations=rects'),'Route to every original matching target, not just the selected display');assert(!tour.includes('primaryGuideKeys'));const instruments=readFileSync('assets/immersive/src/cabin-instruments.js','utf8');assert(instruments.includes('help=guided.includes(s.action)||linked'),'Preserve original glow across all consoles');assert(!tour.includes('panel.getBoundingClientRect()'),'Perspective glass must not become an axis-aligned rectangle');assert(!tour.includes('sy-8'),'No hardcoded top-edge source when the guide card is above the target');
console.log('CABIN_GUIDE_ANCHORS_PASS: all original control targets and glow, projected quad corners, exact edge endpoints, upper/lower card placement and camera movement');
