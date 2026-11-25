import * as THREE from 'three';

/**
 * Shared GLSL + material factories for Madora's R ("Nguyệt Thần · Song Tinh Lạc").
 * Everything is procedural (no textures, no DOM) so the art also runs in the headless authority.
 * Look rules, to match the stylized 3D pixel-art of the rest of the game:
 *  - ramps are quantised to 3–5 bands, never smooth gradients;
 *  - ground decals are snapped to a pixel grid;
 *  - only the hottest rim / crack / core goes above 1.0 (HDR) so the bloom pass blooms shapes, not haze.
 */
export const GLSL_NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.,.999)*n)/(n-1.); }
`;

const hdr = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);

/** Palette: deep indigo body, lilac mid, cyan rim, white-cyan hot edge; lava for the stars. */
export const PAL = {
  deep: 0x0c0a3a, indigo: 0x2a1c9a, lilac: 0x8a5cff, violet: 0xc58bff, cyan: 0x3fe6ff, ice: 0xdffaff,
  lava: 0xff5a1a, ember: 0xffa23a, magma: 0xffe08a, basalt: 0x17111f,
};

// ---------------------------------------------------------------------------------------------
//  Susanoo "ethereal energy" material: banded translucent chakra + fresnel rim + rising dissolve.
// ---------------------------------------------------------------------------------------------
export interface SusanooUniforms { uForm: THREE.IUniform<number>; uFade: THREE.IUniform<number>; uFlash: THREE.IUniform<number>; uBaseY: THREE.IUniform<number>; uTime: THREE.IUniform<number> }

export function susanooMaterial(o: { solid: number; time: THREE.IUniform<number>; baseY: number; height: number; flame: number; tint?: number }) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uTime: o.time, uForm: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uSolid: { value: o.solid },
      uBaseY: { value: o.baseY }, uHeight: { value: o.height }, uFlame: { value: o.flame }, uAlpha: { value: 1 },
      uDeep: { value: hdr(PAL.deep) }, uMid: { value: hdr(o.tint ?? 0x3a2cc0) }, uRim: { value: hdr(PAL.lilac, 1.5) }, uHot: { value: hdr(PAL.cyan, 2.0) },
    },
    vertexShader: GLSL_NOISE + /* glsl */`
      uniform float uTime, uFlame; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix*vec4(position,1.0); vec3 n = normalize(mat3(modelMatrix)*normal);
        float k = vn3(w.xyz*.55 + vec3(0.,-uTime*1.5,0.));
        w.xyz += n*(k-.42)*uFlame;
        vW = w.xyz; vN = n; vV = normalize(cameraPosition-w.xyz);
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform float uTime,uForm,uFade,uFlash,uSolid,uBaseY,uHeight,uAlpha; uniform vec3 uDeep,uMid,uRim,uHot;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        float ndv = abs(dot(normalize(vN),normalize(vV)));
        float f = pow(1.0-ndv, 2.0);
        float hy = (vW.y-uBaseY)/uHeight;
        float nz = fbm3(vec3(vW.x*.45, vW.y*.5, vW.z*.45) + vec3(0.,-uTime*1.1,0.));
        float rev = uForm*1.3 - hy + (nz-.5)*.4;               // >0 where the form has been drawn
        if (rev < 0.0) discard;
        float dis = nz*.75 + (1.0-hy)*.25;                      // fade-out: burns away top-down by noise
        if (dis < uFade) discard;
        float front = (1.0-smoothstep(0.0,.07,rev)) + (1.0-smoothstep(0.0,.05,dis-uFade))*step(.001,uFade);
        float flick = fbm3(vec3(vW.x*.9, vW.y*.65 - uTime*2.3, vW.z*.9));
        float lit = .3 + .7*max(dot(normalize(vN), normalize(vec3(-.35,.8,.5))),0.0);
        float body = band(lit*.75 + flick*.4, 4.0);
        float rimB = band(f*(.75+.6*flick), 4.0);
        vec3 c = mix(uDeep, uMid, body);
        c = mix(c, uRim, rimB*.85);
        c += uHot*step(.99,rimB)*1.1;
        c = mix(c, uHot*2.6, clamp(front,0.,1.));
        c += uFlash*(uRim*.6 + uHot*f);
        float a = clamp(mix(.34,.86,uSolid) + rimB*.22 + front, 0.0, 1.0)*uAlpha;
        gl_FragColor = vec4(c, a);
      }`,
  });
  return mat;
}

/** Sharp chakra edge lines for armour / blade silhouettes (same dissolve as the body). */
export function edgeMaterial(o: { time: THREE.IUniform<number>; baseY: number; height: number; color?: number }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: o.time, uForm: { value: 0 }, uFade: { value: 0 }, uBaseY: { value: o.baseY }, uHeight: { value: o.height }, uC: { value: hdr(o.color ?? PAL.cyan, 2.1) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + `uniform float uTime,uForm,uFade,uBaseY,uHeight; uniform vec3 uC; varying vec3 vW;
      void main(){ float hy=(vW.y-uBaseY)/uHeight; float nz=fbm3(vec3(vW.x*.45,vW.y*.5,vW.z*.45)+vec3(0.,-uTime*1.1,0.));
        if (uForm*1.3-hy+(nz-.5)*.4 < 0.0) discard; float dis=nz*.75+(1.0-hy)*.25; if(dis<uFade) discard;
        float fl = .65+.35*step(.45, vn3(vec3(vW.xz*.8, vW.y*.8-uTime*3.)));
        gl_FragColor = vec4(uC*fl, 1.0); }`,
  });
}

/** Flame-ribbon (robes / crest streamers): swaying, banded, tip-fading, secondary-motion driven by uLag. */
export function ribbonMaterial(time: THREE.IUniform<number>, c1: number, c2: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: time, uLag: { value: 0 }, uForm: { value: 0 }, uFade: { value: 0 }, uC1: { value: hdr(c1, 1.7) }, uC2: { value: hdr(c2, .8) }, uSeed: { value: Math.random() * 10 } },
    vertexShader: GLSL_NOISE + `uniform float uTime,uLag,uSeed; varying vec2 vUv; varying vec3 vW;
      void main(){ vUv=uv; vec3 p=position; float t=uv.y; // uv.y: 0 root → 1 tip
        float w = sin(uTime*3.0 + t*5.0 + uSeed)*.5 + (vn(vec2(uSeed, t*3.0 - uTime*1.2))-.5)*1.4;
        p.x += w*t*t*1.4; p.z -= (uLag*t*t*3.0) + t*t*.8*sin(uTime*2.0+uSeed);
        vec4 wp = modelMatrix*vec4(p,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: GLSL_NOISE + `uniform float uTime,uForm,uFade; uniform vec3 uC1,uC2; varying vec2 vUv; varying vec3 vW;
      void main(){ float t=vUv.y; float edge = 1.0-abs(vUv.x-.5)*2.0;
        float n = fbm(vec2(vUv.x*3.0, t*5.0 - uTime*2.4)); float m = edge - t*.9 + n*.9 - .25;
        if (m<0.0 || t>uForm*1.1 || n < uFade) discard;
        float b = band(m*1.6, 3.0); vec3 c = mix(uC2, uC1, b);
        gl_FragColor = vec4(c*(.5+b)*(1.0-t*.5), 1.0); }`,
  });
}

/** Lava crust: flat-shaded basalt, banded, glowing cracks that burn hottest on the leading face. */
export function lavaMaterial(o: { time: THREE.IUniform<number>; dir: THREE.Vector3; radius: number }) {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: o.time, uDir: { value: o.dir }, uR: { value: o.radius }, uHeat: { value: 1 }, uBreak: { value: 0 }, uSeed: { value: Math.random() * 20 },
      uCrust: { value: hdr(PAL.basalt) }, uLava: { value: hdr(PAL.lava, 2.4) }, uHot: { value: hdr(PAL.magma, 3.2) }, uRim: { value: hdr(PAL.violet, 1.6) } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vWN; void main(){ vP=position; vN=normalize(normalMatrix*normal); vWN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(position,1.0); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + `uniform float uTime,uR,uHeat,uSeed,uBreak; uniform vec3 uDir,uCrust,uLava,uHot,uRim; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vWN;
      void main(){ vec3 q = vP/uR*2.4 + uSeed;
        float v = fbm3(q + vec3(0.,uTime*.05,0.)); float v2 = fbm3(q*2.3 + 4.0);
        float crack = 1.0 - smoothstep(.0,.055, abs(v-.5)); crack = max(crack, (1.0-smoothstep(.0,.04,abs(v2-.52)))*.7);
        float front = clamp(dot(normalize(vWN), normalize(uDir))*.5+.5, 0.0, 1.0);          // leading hemisphere (uDir = flight direction)
        float heat = uHeat*(.35+.9*front*front) + uBreak;
        float lit = band(.3+.7*max(dot(vN, normalize(vec3(-.3,.7,.6))),0.), 4.0);
        vec3 c = uCrust*(.5+lit*1.4) + vec3(.05,.02,.12)*lit;
        float ndv = abs(dot(normalize(vN),normalize(vV)));
        c += uRim*pow(1.0-ndv,3.0)*.9;
        float glow = crack*heat; float hotCore = step(.62, glow);
        c = mix(c, uLava, clamp(glow*1.4,0.,1.)); c = mix(c, uHot, hotCore);
        c += uLava*front*front*.5*uHeat;                                                       // heated skin
        gl_FragColor = vec4(c,1.0); }`,
  });
}

/** Additive plume / atmosphere shell: scrolling banded flame along a stretched cone (uv.y: 0 head → 1 tail). */
export function plumeMaterial(time: THREE.IUniform<number>, c1: number, c2: number, c3: number, speed = 3, k = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: time, uC1: { value: hdr(c1, 2.4) }, uC2: { value: hdr(c2, 1.6) }, uC3: { value: hdr(c3, 1.0) }, uSpeed: { value: speed }, uK: { value: k }, uA: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL_NOISE + `uniform float uTime,uSpeed,uK,uA; uniform vec3 uC1,uC2,uC3; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float t=vUv.y; float ndv=abs(dot(normalize(vN),normalize(vV)));
        float n = fbm(vec2(vUv.x*8.0, t*3.2*uK - uTime*uSpeed)); float n2 = vn(vec2(vUv.x*17.0+3.0, t*7.0*uK - uTime*uSpeed*1.7));
        float body = pow(ndv,.9) * (1.0-t) ;               // thick in the middle of the silhouette, thin at edges and tail
        float m = body*1.5 + n*.9 + n2*.25 - .7 - t*.5;
        if (m<0.0) discard;
        float b = band(m*1.4, 4.0);
        vec3 c = b>.9 ? uC1 : b>.5 ? uC2 : uC3;
        gl_FragColor = vec4(c*(1.0-t*.55)*uA, 1.0); }`,
  });
}
