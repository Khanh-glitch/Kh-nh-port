import * as THREE from 'three';

export type ScreenFx = {
  uTime: { value: number };
  uPower: { value: number };
  uPhase: { value: number };
  uFocus: { value: number };
};

/**
 * GPU-side life for a physical display: CRT/MFD power-on, a slow scan sweep,
 * glass vignette and a focus bloom. None of it re-uploads the canvas texture,
 * so the triad stays alive at zero CPU/texture cost.
 */
export function patchScreenMaterial(material: THREE.Material, phase: number): ScreenFx {
  const fx: ScreenFx = {
    uTime: { value: 0 },
    uPower: { value: 0 },
    uPhase: { value: phase },
    uFocus: { value: 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fx);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        /* glsl */ `
uniform float uTime; uniform float uPower; uniform float uPhase; uniform float uFocus;
float hx9Hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {`
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
#include <map_fragment>
{
  vec2 suv = vMapUv;
  float p = uPower;
  // 1 · power-on: bright filament → vertical opening → settle flicker
  float lineW = smoothstep(0.0, 0.22, p);
  float open = smoothstep(0.2, 0.78, p);
  float halfH = mix(0.0025, 0.52, open * open * (3.0 - 2.0 * open));
  float dy = abs(suv.y - 0.5);
  float inside = 1.0 - smoothstep(halfH - 0.004, halfH + 0.004, dy);
  float filament = exp(-dy * 260.0) * (1.0 - open) * smoothstep(0.0, 0.05, p);
  float hz = 1.0 - smoothstep(lineW, lineW + 0.02, abs(suv.x - 0.5) * 2.0);
  float edge = exp(-abs(dy - halfH) * 70.0) * smoothstep(0.2, 0.4, p) * (1.0 - smoothstep(0.75, 1.0, p));
  float settle = 1.0 - 0.28 * (1.0 - smoothstep(0.78, 1.0, p)) * (0.5 + 0.5 * sin(uTime * 83.0 + suv.y * 40.0));
  vec3 base = diffuseColor.rgb * inside * settle;
  vec3 beam = vec3(0.62, 0.9, 1.0) * (filament * hz * 1.6 + edge * 0.55);
  // 2 · slow scan sweep (cool glass glint)
  float head = 1.0 - fract(uTime * 0.075 + uPhase);
  float sd = suv.y - head;
  float sweep = exp(-sd * sd * 2600.0) * 0.045 + exp(-sd * sd * 260.0) * 0.012;
  // 3 · vignette + faint horizontal phosphor breathing
  vec2 vc = suv - 0.5;
  float vig = 1.0 - dot(vc, vc) * 0.55;
  float breathe = 0.985 + 0.015 * sin(uTime * 1.7 + uPhase * 6.28);
  float focusBloom = uFocus * (0.5 + 0.5 * sin(uTime * 2.2)) * 0.0;
  diffuseColor.rgb = (base + vec3(0.45, 0.8, 1.0) * sweep * inside * smoothstep(0.85, 1.0, p)) * vig * breathe + beam + focusBloom;
}`
      );
  };
  material.needsUpdate = true;
  return fx;
}
