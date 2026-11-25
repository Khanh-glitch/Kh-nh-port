import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Rig} from './rig';
import type {Box} from './tower';
type Build={box:(x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number,col:number,slope?:number,shear?:boolean,bright?:number)=>void};
/** Batch only rigid, opaque, non-emissive children of each bone. The skeleton,
 * weapon attachment points, cloth/feather groups and eye animation stay intact. */
export function batchRig(rig:Rig){
  let shared:T.MeshToonMaterial|undefined;
  for(const joint of rig.list){const parts=joint.children.filter((o):o is T.Mesh<T.BufferGeometry,T.MeshToonMaterial>=>o instanceof T.Mesh&&o.geometry instanceof T.BoxGeometry&&o.material instanceof T.MeshToonMaterial&&!o.material.transparent&&!o.material.map&&!o.material.emissive.getHex()&&!o.children.length&&o.visible);
    if(parts.length<2)continue;const geos=parts.map(m=>{m.updateMatrix();const g=m.geometry.clone().applyMatrix4(m.matrix);const c=new Float32Array(g.getAttribute('position').count*3);for(let i=0;i<c.length;i+=3)m.material.color.toArray(c,i);g.setAttribute('color',new T.BufferAttribute(c,3));return g;});
    const geom=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(!geom)continue;
    if(!shared){shared=parts[0].material.clone();shared.color.setHex(0xffffff);shared.vertexColors=true;}
    const m=new T.Mesh(geom,shared);m.castShadow=m.receiveShadow=true;joint.remove(...parts);joint.add(m);
  }
}
/** A small locally generated mipmapped material atlas. No image fetch or npm asset loader. */
export function stoneGrain(){const N=64,data=new Uint8Array(N*N*4);let seed=97;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(x+y*N)*4;const slab=Math.floor(y/16),brick=Math.floor((x+(slab%2)*16)/32);const seam=y%16===0||(x+(slab%2)*16)%32===0;const l=Math.round((seam?178:224)+rand()*18+Math.sin(slab*22+brick*18)*7);data[i]=l;data[i+1]=Math.min(255,l+2);data[i+2]=l;data[i+3]=255;}
  const t=new T.DataTexture(data,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
}
/** Ornamental builds always sit outside the playable route. These repeatable
 * arches serve as landmarks, and each region has a different construction. */
export function landmark(E:Build,G:Build,b:Box,biome:number){
  const yaw=Math.atan2(b.s,b.c),pal=[[0x758977,0xaebba3,0x42534b,0x587a55,0xffd68c],[0x756888,0xbaaac8,0x493b60,0x9f7fe2,0xd4b3ff],[0x695850,0xc6a574,0x393742,0x9e613e,0xffac54],[0x93a7bc,0xf0dec0,0x526276,0xc1a15b,0xffe3a1]][biome];
  const put=(x:number,h:number,z:number,w:number,ht:number,d:number,col:number,gl=false)=>{const u=b.x+b.c*x+b.s*z,v=b.z-b.s*x+b.c*z;(gl?G:E).box(u,b.y+h,v,w,ht,d,yaw,col,0,false,gl?1.65:1);};
  // A recessed step-arch over the entrance with keystone, cornice and a pair of hanging pennants.
  const z=-b.hz+.18,rx=Math.min(b.hx+.48,4.6),H=biome===3?7.8:biome===1?7.1:5.9;
  for(const s of [-1,1]){
    put(s*rx,.25,z,1.6,.5,1.6,pal[2]);put(s*rx,.62,z,1.3,.24,1.4,pal[1]);
    put(s*rx,H*.47,z,.77,H-.9,.96,pal[0]);
    for(let k=1;k<5;k++)put(s*rx,.88+k*(H-1.75)/5,z,1.02,.14,1.05,pal[1]);
    put(s*rx,H-.55,z,1.26,.35,1.38,pal[1]);
    for(let k=0;k<4;k++)put(s*(rx-k*.48),H-.25+k*.29,z,1.14,.46,1.04,pal[k===3?1:0]);
    put(s*(rx-.68),H-.84,z-.38,.64,1.53,.08,pal[3]);put(s*(rx-.68),H-1.50,z-.44,.58,.12,.05,pal[1]);
    put(s*rx,1.85,z-.62,.45,.26,.42,pal[2]);put(s*rx,2.19,z-.62,.29,.43,.29,pal[4],true);
    if(biome===0){for(let k=0;k<7;k++){const xx=s*(rx-.25)+Math.sin(k*1.3)*.16;put(xx,H+.13-k*.37,z+.55,.13,.42,.1,pal[3]);put(xx+.13,H-k*.37,z+.56,.28,.13,.13,0x719c69);}}
    if(biome===1){for(let k=0;k<3;k++){put(s*(rx+.56+k*.25),1+k*.36,z+.21,.34,2+k*.72,.34,pal[3]);put(s*(rx+.56+k*.25),2.1+k*.72,z+.21,.19,.24,.19,pal[4],true);}}
    if(biome===2){for(let k=0;k<4;k++){put(s*(rx+.33),1+k*1.14,z-.51,.16,.17,.1,pal[1]);}put(s*(rx+.67),H*.45,z,.36,H-.8,.36,pal[3]);}
    if(biome===3){put(s*rx,H+.1,z,.54,1.15,.54,pal[1]);put(s*rx,H+.85,z,.22,.48,.22,pal[4],true);}
  }
  put(0,H+.83,z,rx*2-2.1,.38,1.12,pal[0]);put(0,H+1.1,z,rx*2-1.78,.17,1.34,pal[1]);put(0,H+.68,z-.60,.52,.72,.16,pal[1]);put(0,H+.68,z-.70,.18,.29,.06,pal[4],true);
}
/** Visible distant aqueduct: piers, load-bearing arcade, walkway, parapets. */
export function aqueduct(E:Build,x:number,y:number,z:number,angle:number,col:number,cap:number){const c=Math.cos(angle),s=Math.sin(angle);const box=(a:number,h:number,l:number,w:number,b:number,d:number,color:number)=>E.box(x+c*a+s*l,y+h,z-s*a+c*l,w,b,d,angle,color);
  for(let k=-3;k<=3;k++){const a=k*8;box(a,0,0,1.8,17,2.1,col);box(a,7.8,0,2.4,.55,2.65,cap);box(a,-4,0,2.35,.6,2.65,col);if(k<3){for(const d of [-1,1])for(let j=0;j<3;j++)box(a+4+d*(3.1-j*.8),6.8+j*.68,0,1.55,.94,2.15,col);box(a+4,8.6,0,2.6,.92,2.15,col);}}
  box(0,9.45,0,50,.85,3.4,col);for(const side of [-1,1]){box(0,10.27,side*1.5,50,.55,.36,cap);for(let k=-6;k<=6;k++)box(k*4,10.64,side*1.5,.55,1.25,.54,col);}
}
/** Sky reflection probe with Fresnel/angular response on still water. No second
 * scene render, mirrored camera, external HDRI or depth-writing transparent quad. */
export function reflectionPool(sky:T.Texture){
 const mat=new T.ShaderMaterial({uniforms:{sky:{value:sky},time:{value:0}},vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`uniform sampler2D sky;uniform float time;varying vec3 w;void main(){vec3 eye=normalize(cameraPosition-w);float wave=sin(w.x*1.4+time*.5)*.032+sin(w.z*1.8-time*.45)*.026;vec3 n=normalize(vec3(wave,1.,sin(w.x*.9+w.z*1.2+time*.6)*.045));vec3 r=reflect(-eye,n);vec2 uv=vec2(acos(clamp(normalize(r.xz+vec2(.0001)).x,-1.,1.))/3.14159,clamp(.48+r.y*.69,.02,.98));vec3 reflection=texture2D(sky,uv).rgb;float f=.16+.73*pow(1.-max(dot(eye,n),0.),3.);vec3 c=mix(vec3(.036,.19,.17),reflection,f);c+=vec3(.48,.36,.17)*pow(max(dot(r,normalize(vec3(-.43,.53,.7))),0.),54.);gl_FragColor=vec4(c,1.);}`});
 const m=new T.Mesh(new T.CircleGeometry(1,36),mat);m.rotation.x=-Math.PI/2;m.scale.set(12,6,1);m.position.set(43,.025,-12);return m;
}

/** Layered rock strata and split ridgelines instead of a cone with a floating snow cap. */
export function mountainMass(r:number,h:number,seed:number){
  const rings=7,N=15,points:T.Vector3[][]=[];const pos:number[]=[],colors:number[]=[];const a=new T.Color(),b=new T.Color();
  for(let j=0;j<=rings;j++){const k=j/rings,row:T.Vector3[]=[];for(let i=0;i<N;i++){const phi=i/N*Math.PI*2,flute=1+.17*Math.sin(phi*5+seed)+.1*Math.cos(phi*3-seed*.7),radius=r*Math.pow(1-k,.78)*flute;
    row.push(new T.Vector3(Math.cos(phi)*radius+k*k*r*.24,(k+.075*Math.sin(k*Math.PI)*Math.sin(phi*3+seed))*h,Math.sin(phi)*radius+k*k*r*.15));}points.push(row);}
  function tri(v:T.Vector3,w:T.Vector3,z:T.Vector3){const avg=(v.y+w.y+z.y)/(h*3),snow=T.MathUtils.smoothstep(avg+.13*Math.sin(v.x*.13+seed),.74,.92);a.setHex(0x657c82).lerp(b.setHex(0xdbe3d6),snow);a.multiplyScalar(.90+.09*Math.cos(v.z*.08));for(const q of [v,w,z]){pos.push(q.x,q.y,q.z);colors.push(a.r,a.g,a.b);}}
  for(let j=0;j<rings;j++)for(let i=0;i<N;i++){const l=(i+1)%N;tri(points[j][i],points[j+1][i],points[j][l]);if(j<rings-1)tri(points[j][l],points[j+1][i],points[j+1][l]);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
/** Cutout meadow clusters: a single opaque instanced pass, mipmaps, no sorting. */
export function meadowFoliage(){const c=document.createElement('canvas');c.width=32;c.height=32;const ctx=c.getContext('2d')!;let n=325;const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  for(let i=0;i<34;i++){const x=Math.floor(rand()*28)+2,h=Math.floor(rand()*14)+4;ctx.fillStyle=['#6b8e54','#a3b765','#8aa759','#b0c478'][i%4];ctx.fillRect(x,32-h,2,h);ctx.fillRect(x+(i%2?1:-1),29-h,1,4);if(i%11===0){ctx.fillStyle='#e8c77a';ctx.fillRect(x-1,29-h,3,3);}}
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.magFilter=T.NearestFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
  const m=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({map:texture,alphaTest:.48,side:T.DoubleSide}),540);const temp=new T.Object3D();for(let i=0;i<540;i++){const a=rand()*Math.PI*2,r=13+rand()*74,h=.4+rand()*.7;temp.position.set(Math.cos(a)*r,h*.5,Math.sin(a)*r);temp.rotation.y=rand()*Math.PI;temp.scale.set(h*1.6,h,1);temp.updateMatrix();m.setMatrixAt(i,temp.matrix);}m.receiveShadow=true;m.computeBoundingSphere();return m;
}
