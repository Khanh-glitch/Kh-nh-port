import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** The six original HX-9 GLB parts served from ./model/<name>.glb (under 25 MiB each for Cloudflare Pages). */
export const PARTS: [string, string][] = [
  ['dashboard', './model/dashboard.glb'],
  ['controls', './model/controls.glb'],
  ['structure', './model/structure.glb'],
  ['shell', './model/shell.glb'],
  ['seat', './model/seat.glb'],
  ['glass', './model/glass.glb'],
];

export function createLoader() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

export async function fetchPart(relPath: string): Promise<ArrayBuffer> {
  const url = new URL(relPath, document.baseURI).href;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`model (${relPath}): HTTP ${response.status}`);
  return response.arrayBuffer();
}

export type ScreenRecord = { index: number; mesh: THREE.Mesh };
