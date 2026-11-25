import * as THREE from 'three';

// Shader snippets and particle IDs shared with VFX attached to FX. Keep this
// leaf module independent of the engine so shaders can initialize in any order.
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const hdr = (col: number | THREE.Color, k: number) => new THREE.Color(col as THREE.ColorRepresentation).multiplyScalar(k);
export const P_CUBE = 0, P_STREAK = 1, P_EMBER = 2;

export const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  float a = h21(i), b = h21(i+vec2(1.,0.)), c = h21(i+vec2(0.,1.)), d = h21(i+vec2(1.,1.));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }`;
export const UV_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
