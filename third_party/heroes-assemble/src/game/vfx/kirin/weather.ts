import * as THREE from 'three';
import { fxRandom } from '../fxRandom';

// Periodic 3D density, generated from independent coarse and fine grids. No assets,
// screen-sized passes or depth readbacks. Only two local banks need to be marched.
let cachedDensity: Uint8Array<ArrayBuffer> | undefined;
function density() {
  if (cachedDensity) return cachedDensity;
  const size = 40, result = new Uint8Array(size ** 3), rng = fxRandom(0x5cc80ee);
  const grids = [4, 8, 16, 32].map(n => ({ n, cell: Float32Array.from({ length: n ** 3 }, () => rng()) }));
  const mix = (a: number, b: number, w: number) => a + (b - a) * w;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const weight = [.55,.26,.13,.06];
  for (let z=0;z<size;z++) for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let f=0;
    for (let i=0;i<grids.length;i++) {
      const {n,cell}=grids[i], a=x*n/size, b=y*n/size, c=z*n/size, A=Math.floor(a),B=Math.floor(b),C=Math.floor(c);
      const u=smooth(a-A),v=smooth(b-B),w=smooth(c-C);
      const get=(i:number,j:number,k:number)=>cell[((C+k)%n*n+(B+j)%n)*n+(A+i)%n];
      f += mix(mix(mix(get(0,0,0),get(1,0,0),u),mix(get(0,1,0),get(1,1,0),u),v),mix(mix(get(0,0,1),get(1,0,1),u),mix(get(0,1,1),get(1,1,1),u),v),w)*weight[i];
    }
    result[(z*size+y)*size+x]=Math.round(f*255);
  }
  return cachedDensity=result;
}
const cloudVert = /* glsl */ `
out vec3 vShell;
flat out vec3 vEye;
void main(){
  vShell=position;
  vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const cloudFrag = (steps: number) => /* glsl */ `
precision highp sampler3D;
in vec3 vShell;
flat in vec3 vEye;
uniform sampler3D uDensity;
uniform float uT,uOpacity,uFlash,uNoiseShift;
uniform vec3 uLight;
out vec4 result;
float densityAt(vec3 p) {
  vec3 flow=p*vec3(.59,.47,.56)+vec3(uT*.031,-.015*uT,uNoiseShift);
  float n=texture(uDensity,flow).r;
  float erode=texture(uDensity,flow*2.13+.17).r;
  float d=length(p*vec3(1.,.88,1.));
  float bank=(.84-d)*.70 + (n-.455)*1.88 + (erode-.56)*.37;
  return smoothstep(.033,.31,bank)*(1.-smoothstep(.78,.995,length(p)));
}
void main(){
  bool inside=length(vEye)<1.;
  if((inside && gl_FrontFacing) || (!inside && !gl_FrontFacing)) discard;
  vec3 rd=normalize(vShell-vEye);
  float b=dot(vEye,rd), c=dot(vEye,vEye)-1., det=b*b-c;
  if(det <= 0.) discard;
  float root=sqrt(det), a=max(0.,-b-root), e=-b+root;
  float stepLength=(e-a)/float(${steps});
  vec3 sum=vec3(0.);
  float T=1.;
  for(int i=0;i<${steps};i++) {
    vec3 p=vEye+rd*(a+stepLength*(float(i)+.51));
    float d=densityAt(p);
    if(d<.008) continue;
    // Coverage + eroded density; light travels further in the thin fringes.
    float shadow=densityAt(p+vec3(-.128,.20,.072));
    float rim=clamp(.20+(d-shadow)*1.75+p.y*.46,0.,1.);
    float scatter=uFlash/(1.+dot(p-uLight,p-uLight)*10.);
    vec3 blue=mix(vec3(.006,.010,.027),vec3(.098,.139,.238),rim);
    blue+=vec3(.19,.33,.79)*scatter*(.54+.46*rim);
    float clear=exp(-d*stepLength*6.6);
    sum+=T*(1.-clear)*blue;
    T*=clear;
    if(T<.045) break;
  }
  float aOut=1.-T;
  if(aOut<.005) discard;
  result=vec4(sum/max(.005,aOut),aOut*uOpacity);
}`;

export function stormBanks(origin: THREE.Vector3, fwd: THREE.Vector3, right: THREE.Vector3, full: boolean) {
  const texture = new THREE.Data3DTexture(density(),40,40,40);
  texture.format=THREE.RedFormat; texture.type=THREE.UnsignedByteType;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.unpackAlignment=1; texture.needsUpdate=true;
  const root=new THREE.Group(); root.name='kirin-storm-banks';
  const basis=new THREE.Matrix4().makeBasis(fwd.clone().negate(),new THREE.Vector3(0,1,0),right);
  const banks = [
    { f: -3.9, y: 22.4, r: 10.7, scale: [29,11.6,11], phase: .12 },
    { f: -10, y: 27.6, r: 3.5, scale: [22,6.5,10], phase: .64 },
  ].map(({ f,y,r,scale,phase },i) => {
    const mat=new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: cloudVert, fragmentShader: cloudFrag(full?12:8),
      uniforms: { uDensity:{value:texture}, uT:{value:0}, uOpacity:{value:0},uFlash:{value:0},uLight:{value:new THREE.Vector3()},uNoiseShift:{value:phase} },
      transparent:true, side:THREE.DoubleSide, depthWrite:false, forceSinglePass:true, fog:false,
    });
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),mat);
    mesh.name=`kirin-cloud-${i}`; mesh.renderOrder=2+i;
    mesh.position.copy(origin).addScaledVector(fwd,f).addScaledVector(right,r); mesh.position.y+=y;
    mesh.scale.set(scale[0],scale[1],scale[2]); mesh.quaternion.setFromRotationMatrix(basis);
    root.add(mesh); return mesh;
  });
  return {
    root, dispose: () => texture.dispose(),
    update(t:number, opacity:number, light:THREE.Vector3, intensity:number) {
      root.visible=opacity>.008;
      if(!root.visible) return;
      for (let i=0;i<banks.length;i++) {
        const m=banks[i], u=m.material.uniforms;
        u.uT.value=t; u.uOpacity.value=opacity*(i ? .70 : .99); u.uFlash.value=intensity;
        m.worldToLocal(u.uLight.value.copy(light));
      }
    },
  };
}
