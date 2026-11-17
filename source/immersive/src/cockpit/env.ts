import * as THREE from 'three';

/** Procedural studio-style reflection source (ported from the HX-9 runtime). */
export function environmentTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0c1c28'); g.addColorStop(0.38, '#142632'); g.addColorStop(0.54, '#242e34');
  g.addColorStop(0.72, '#0c1115'); g.addColorStop(1, '#040709');
  c.fillStyle = g; c.fillRect(0, 0, 1024, 512);
  const warm = c.createRadialGradient(260, 148, 3, 260, 148, 280);
  warm.addColorStop(0, 'rgba(255,240,214,1)'); warm.addColorStop(0.05, 'rgba(255,202,138,.88)');
  warm.addColorStop(0.26, 'rgba(145,112,76,.26)'); warm.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = warm; c.fillRect(0, 0, 1024, 512);
  const cool = c.createRadialGradient(780, 236, 8, 780, 236, 340);
  cool.addColorStop(0, 'rgba(148,232,255,.92)'); cool.addColorStop(0.16, 'rgba(84,168,208,.36)'); cool.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = cool; c.fillRect(0, 0, 1024, 512);
  const band = c.createLinearGradient(0, 218, 0, 262);
  band.addColorStop(0, 'rgba(200,230,242,0)'); band.addColorStop(0.5, 'rgba(212,236,246,.22)'); band.addColorStop(1, 'rgba(200,230,242,0)');
  c.fillStyle = band; c.fillRect(0, 218, 1024, 44);
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
