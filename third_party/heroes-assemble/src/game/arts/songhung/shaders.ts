import * as THREE from 'three';

/** Shared GLSL noise for the Song Hùng combo shaders. */
export const GLSL_NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
`;

export const C = (c: number | THREE.Color, k = 1) => new THREE.Color(c as THREE.ColorRepresentation).multiplyScalar(k);

/** Palette of the two spirits. Ngọc lục bảo + vàng kim vs. đỏ huyết dụ + đen tím. */
export const JADE = { deep: 0x04332a, mid: 0x14c98a, hot: 0x7dffd0, gold: 0xffd45a, cloud: 0xbff7dc };
export const BLOOD = { deep: 0x12020e, mid: 0xb3102a, hot: 0xff4a5a, violet: 0x5a1a8a, ember: 0xff7a2a };
