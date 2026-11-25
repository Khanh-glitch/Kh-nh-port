import * as THREE from 'three';

// Bake the same lattice hash once on the CPU, not eight times per octave per
// raymarch step per pixel. Smooth interpolation remains in GLSL; the hardware
// performs the trilinear mix. One immutable 256 KiB lattice per material owner.
const SIZE = 64;
const fract = (v: number) => v - Math.floor(v);
const data = new Uint8Array(SIZE ** 3);
for (let z = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const a = fract(x * 0.3183099 + 0.1) * 17;
  const b = fract(y * 0.3183099 + 0.1) * 17;
  const c = fract(z * 0.3183099 + 0.1) * 17;
  data[x + SIZE * (y + SIZE * z)] = Math.round(fract(a * b * c * (a + b + c)) * 255);
}

export function shaderMaterial(options: THREE.ShaderMaterialParameters) {
  const mat = new THREE.ShaderMaterial(options);
  if (options.fragmentShader?.includes('uniform highp sampler3D uNoise')) {
    const tex = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
    tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
    tex.unpackAlignment = 1; tex.generateMipmaps = false; tex.needsUpdate = true;
    mat.uniforms.uNoise = { value: tex };
    mat.addEventListener('dispose', () => tex.dispose());
  }
  return mat;
}
