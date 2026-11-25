import * as THREE from 'three';
import type { Game } from '../game';

const SCENE_HEIGHT = 640;
const BLOOM_HEIGHT = 520;
const FULL_BLOOM = 0.72;

export function teamRaster(width: number, height: number) {
  const sceneH = Math.min(height, SCENE_HEIGHT);
  const scaledWidth = (h: number) => Math.max(1, Math.round(width * h / height));
  // The existing post chain downsamples from this independent bloom budget.
  return { sceneW: scaledWidth(sceneH), sceneH, bloomW: scaledWidth(BLOOM_HEIGHT), bloomH: BLOOM_HEIGHT };
}

function setShadowType(g: Game, type: THREE.ShadowMapType) {
  const map = g.renderer.shadowMap;
  if (map.type === type) return;
  map.type = type;
  map.needsUpdate = true;
  const materials = new Set<THREE.Material>();
  g.scene.traverse(obj => {
    const shadow = (obj as THREE.DirectionalLight).shadow;
    if (shadow) {
      // Basic and PCF do not share the same depth attachment/sampler.
      shadow.dispose();
      shadow.map = shadow.mapPass = null;
      shadow.needsUpdate = true;
    }
    const material = (obj as THREE.Mesh).material;
    if (Array.isArray(material)) material.forEach(m => materials.add(m));
    else if (material) materials.add(material);
  });
  for (const material of materials) material.needsUpdate = true;
}

/** One rendered 3v3 match owns this preset. The arena owns the sky/sun palette. */
export function enterTeamRenderQuality(g: Game) {
  const { post, world, scene } = g;
  const shadow = world.sun.shadow;
  const { bias, normalBias, radius, intensity } = shadow;
  const type = g.renderer.shadowMap.type;
  let priorBloom = post.bloomBase;
  const setBloomBase = (base: number) => {
    priorBloom = base;
    post.bloomBase = post.cinematic ? FULL_BLOOM : base;
  };
  const rim = new THREE.DirectionalLight(0x8dcfff, 1.15);
  rim.name = 'team-cool-rim';
  rim.position.set(28, 18, 24);
  rim.castShadow = false;
  scene.add(rim, rim.target);
  Object.assign(shadow, { bias: -0.0004, normalBias: 0.025, radius: 1.5, intensity: 0.82 });
  setShadowType(g, THREE.PCFShadowMap);
  setBloomBase(priorBloom);
  return {
    setBloomBase,
    dispose() {
      rim.removeFromParent();
      rim.target.removeFromParent();
      rim.dispose();
      Object.assign(shadow, { bias, normalBias, radius, intensity });
      setShadowType(g, type);
      post.bloomBase = priorBloom;
    },
  };
}
