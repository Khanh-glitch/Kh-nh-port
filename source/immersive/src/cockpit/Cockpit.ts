import * as THREE from 'three';
import { createSpace } from '../space/sky';
import { environmentTexture } from './env';
import { batchStaticPart } from './batch';
import { PARTS, createLoader, fetchPart } from './models';
import type { ScreenFx } from './screenFx';
import type { Triad } from '../triad/Triad';

export type CockpitMode = 'dock' | 'all' | 0 | 2 | 3;

export interface CockpitOptions {
  triad: Triad;
  onProgress: (ratio: number, label: string) => void;
  onReady: () => void;
  onMode: (mode: CockpitMode) => void;
  onFail: (reason: string) => void;
}

export interface CockpitHandle {
  setMode(mode: CockpitMode): void;
  getMode(): CockpitMode;
  setWarp(active: boolean): void;
  getStats(): { frames: number; programs: number };
  dispose(): void;
}

// Principal point of the projection sits above the dashboard, as in the original ship.
const VIEW_CENTER_Y = 0.43;
const DOCK_POS = new THREE.Vector3(0, 0.135, -4.58);
const DOCK_LOOK = new THREE.Vector3(0, -0.085, -5.72);
const SCREEN_INDEXES = [0, 2, 3];

const smoothstep = THREE.MathUtils.smoothstep;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

export function startCockpit(host: HTMLElement, opts: CockpitOptions): CockpitHandle {
  const { triad } = opts;
  let disposed = false;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    opts.onFail('webgl: ' + String(e));
    return { setMode() {}, getMode: () => 'dock', setWarp() {}, getStats: () => ({ frames: 0, programs: 0 }), dispose() {} };
  }
  renderer.setClearColor(0x02040a, 1);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
  renderer.domElement.tabIndex = 0;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.035, 6000);
  camera.rotation.order = 'YXZ';
  camera.layers.enable(1);
  scene.add(camera);

  const space = createSpace(renderer, scene);
  const cockpitRoot = new THREE.Group();
  cockpitRoot.position.set(0, 0, -5);
  scene.add(cockpitRoot);

  // ── sizing ──────────────────────────────────────────────────────────────
  const size = { w: 1, h: 1 };
  let projectionKey = '';
  const portrait = () => size.w / size.h < 0.9;
  function resize() {
    const w = Math.max(1, host.clientWidth || window.innerWidth);
    const h = Math.max(1, host.clientHeight || window.innerHeight);
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(6.5e6 / (w * h))));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    space.setDpr(dpr);
    size.w = w; size.h = h;
    projectionKey = '';
    if (typeof mode !== 'undefined' && mode !== 'dock') dirtyFit = true;
  }

  // ── camera state ────────────────────────────────────────────────────────
  let mode: CockpitMode = 'dock';
  let dirtyFit = true;
  let blend = 0;
  const eye = DOCK_POS.clone(), look = DOCK_LOOK.clone();
  const curEye = DOCK_POS.clone(), curLook = DOCK_LOOK.clone();
  let readFov = 58, curFov = 58;
  let booted = false;
  const screens: { index: number; mesh: THREE.Mesh; fx: ScreenFx | null }[] = [];
  const interactive: THREE.Mesh[] = [];

  function setMode(next: CockpitMode) {
    if (!booted || next === mode) return;
    mode = next;
    dirtyFit = true;
    opts.onMode(mode);
  }

  const bounds = new THREE.Box3();
  const center = new THREE.Vector3(), normal = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), rel = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const worldUp = new THREE.Vector3(0, 1, 0);
  function fit(): boolean {
    const single = typeof mode === 'number';
    const wanted = single ? [mode as number] : SCREEN_INDEXES;
    const main = screens.find((s) => s.index === (single ? mode : 0));
    if (!main) return false;
    bounds.makeEmpty();
    const corners: THREE.Vector3[] = [];
    for (const s of screens) {
      if (!wanted.includes(s.index)) continue;
      s.mesh.updateWorldMatrix(true, false);
      const g = s.mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox!;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) {
        const p = new THREE.Vector3(x, y, (b.min.z + b.max.z) / 2).applyMatrix4(s.mesh.matrixWorld);
        corners.push(p); bounds.expandByPoint(p);
      }
    }
    if (!corners.length) return false;
    bounds.getCenter(center);
    main.mesh.getWorldQuaternion(quat);
    normal.set(0, 0, 1).applyQuaternion(quat).normalize();
    rel.copy(DOCK_POS).sub(center);
    if (normal.dot(rel) < 0) normal.negate();
    right.crossVectors(worldUp, normal).normalize();
    up.crossVectors(normal, right).normalize();
    const aspect = size.w / size.h;
    readFov = single ? 46 : aspect < 1 ? 78 : 58;
    const tanY = Math.tan(THREE.MathUtils.degToRad(readFov / 2));
    const tanX = tanY * aspect;
    const pad = single ? 0.012 : 0.03;
    let distance = single ? 0.2 : 0.32;
    for (const p of corners) {
      rel.copy(p).sub(center);
      const z = rel.dot(normal);
      distance = Math.max(distance, z + (Math.abs(rel.dot(right)) + pad) / (tanX * 0.9), z + (Math.abs(rel.dot(up)) + pad) / (tanY * 0.78));
    }
    eye.copy(center).addScaledVector(normal, distance);
    look.copy(center);
    dirtyFit = false;
    return true;
  }

  // ── model assembly ──────────────────────────────────────────────────────
  let envTex: THREE.Texture | null = null;
  const parts = new Map<string, THREE.Object3D>();
  async function build() {
    try {
      opts.onProgress(0.04, 'Đang mở không gian');
      await nextPaint();
      const downloads = PARTS.map(([, url]) => fetchPart(url));
      const source = environmentTexture();
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromEquirectangular(source).texture;
      source.dispose(); pmrem.dispose();
      const key = new THREE.DirectionalLight(0xffe1c4, 2.65);
      key.position.set(2.8, 4.4, 1.9); key.target.position.set(0, -0.28, -0.35);
      const fill = new THREE.PointLight(0x84e2ff, 3.6, 6.5, 2);
      fill.position.set(-0.38, 0.28, -0.18);
      const ambient = new THREE.HemisphereLight(0x88a4b0, 0x263136, 1.45);
      for (const l of [key, fill, ambient]) { l.layers.set(1); cockpitRoot.add(l); }
      cockpitRoot.add(key.target);

      const loader = createLoader();
      let done = 0;
      for (const [i, [name]] of PARTS.entries()) {
        const buffer = await downloads[i];
        if (disposed) return;
        const gltf = await loader.parseAsync(buffer, '');
        const part = gltf.scene;
        part.traverse((o) => {
          o.layers.set(1);
          const mats = Array.isArray((o as any).material) ? (o as any).material : (o as any).material ? [(o as any).material] : [];
          for (const m of mats) if ('envMap' in m && !m.envMap) m.envMap = envTex;
          const idx = o.userData?.hx9Screen;
          if (idx !== undefined && (o as THREE.Mesh).isMesh) {
            const mesh = o as THREE.Mesh;
            mesh.material = (mesh.material as THREE.Material).clone();
            const fx = triad.attach(Number(idx), mesh);
            screens.push({ index: Number(idx), mesh, fx });
            if (fx && triad.interactive(Number(idx))) interactive.push(mesh);
          }
        });
        cockpitRoot.add(part);
        part.updateWorldMatrix(true, true);
        await batchStaticPart(part, async () => { await delay(0); }, () => disposed);
        parts.set(name, part);
        done++;
        opts.onProgress(0.08 + 0.7 * (done / PARTS.length), 'Đang lắp buồng lái HX-9');
        await nextPaint();
      }
      if (disposed) return;
      opts.onProgress(0.86, 'Đang biên dịch bóng đổ');
      try { await renderer.compileAsync(scene, camera); } catch { /* optional */ }
      opts.onProgress(1, 'Sẵn sàng');
      booted = true;
      bootStart = performance.now();
      await nextPaint();
      if (!disposed) opts.onReady();
    } catch (e) {
      if (!disposed) opts.onFail('cockpit-load: ' + String(e));
    }
  }
  let bootStart = 0;

  // ── pointer interaction (UV ray-cast: no DOM projection, no layout) ─────
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const ndc = new THREE.Vector2();
  const pointer = { x: 0, y: 0, active: false, dirty: false, lookX: 0, lookY: 0 };
  function pick(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(interactive, false)[0];
    if (!hit || !hit.uv) return null;
    const s = screens.find((r) => r.mesh === hit.object)!;
    return { index: s.index, u: hit.uv.x, v: hit.uv.y };
  }
  const onMove = (e: PointerEvent) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; pointer.dirty = true;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.lookX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.lookY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  };
  const onLeave = () => { pointer.active = false; triad.leave(); renderer.domElement.style.cursor = 'default'; };
  const onClick = (e: PointerEvent) => {
    if (!booted || e.button !== 0) return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) { if (typeof mode === 'number') setMode('all'); return; }
    const focused = mode === hit.index || hit.index === 5;
    const result = triad.click(hit.index, hit.u, hit.v, focused);
    if (result === 'focus' && (hit.index === 0 || hit.index === 2 || hit.index === 3)) {
      setMode(hit.index as CockpitMode);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !booted) return;
    if (e.code === 'KeyE') { e.preventDefault(); setMode(mode === 'dock' ? 'all' : 'dock'); return; }
    if (e.code === 'Escape') { e.preventDefault(); setMode(typeof mode === 'number' ? 'all' : 'dock'); return; }
    if (triad.key(e.code)) e.preventDefault();
  };
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);
  renderer.domElement.addEventListener('pointerup', onClick);
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', resize);
  resize();

  // ── frame loop ──────────────────────────────────────────────────────────
  let raf = 0, last = performance.now(), travel = 0, started = false, frames = 0;
  let warp = false, speed = 0.45;
  const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lookTarget = new THREE.Vector3();
  let hoverCooldown = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    const targetSpeed = warp ? (reducedMotion ? 1.2 : 11.5) : 0.45;
    speed = THREE.MathUtils.lerp(speed, targetSpeed, 1 - Math.exp((warp ? -2.4 : -3.5) * dt));
    travel += dt * (9 + Math.max(0, speed - 0.45) * 26);
    space.update(t, dt, speed, travel);

    // camera
    const reading = mode !== 'dock' && booted;
    const target = reading ? 1 : 0;
    const k = 1 - Math.exp(-6.5 * dt);
    blend = THREE.MathUtils.lerp(blend, target, k);
    if (dirtyFit && mode !== 'dock' && !fit()) mode = 'dock';
    const eyeT = reading ? eye : DOCK_POS, lookT = reading ? look : DOCK_LOOK;
    curEye.lerp(eyeT, k); curLook.lerp(lookT, k);
    const dockFov = portrait() ? 74 : 58;
    curFov = THREE.MathUtils.lerp(curFov, reading ? readFov : dockFov, k);
    camera.position.copy(booted ? curEye : DOCK_POS);
    lookTarget.copy(booted ? curLook : DOCK_LOOK);
    if (!booted) camera.position.set(0, 0.135, -4.58);
    camera.lookAt(lookTarget);
    // gentle parallax + breathing
    const par = 1 - blend * 0.85;
    const mx = pointer.active ? pointer.lookX : 0, my = pointer.active ? pointer.lookY : 0;
    camera.rotation.x += (-my * 0.016 + Math.sin(t * 0.37) * 0.0012) * par;
    camera.rotation.y += (-mx * 0.03 + Math.sin(t * 0.23) * 0.0014) * par;
    const shift = (0.5 - VIEW_CENTER_Y) * size.h * (1 - blend * 0.9);
    const key = `${curFov.toFixed(3)}|${shift.toFixed(2)}|${size.w}|${size.h}`;
    if (key !== projectionKey) {
      camera.fov = curFov;
      camera.aspect = size.w / (size.h + 2 * shift);
      camera.setViewOffset(size.w, size.h + 2 * shift, 0, 2 * shift, size.w, size.h);
      projectionKey = key;
    }
    camera.updateMatrixWorld();
    space.updateCam(camera);

    // screens: GPU power-on stagger + clock
    const since = booted ? (now - bootStart) / 1000 : -1;
    for (const s of screens) {
      if (!s.fx) continue;
      s.fx.uTime.value = t;
      const delaySec = s.index === 2 ? 0.2 : s.index === 0 ? 0.55 : s.index === 3 ? 0.9 : s.index === 5 ? 0 : 1.2;
      s.fx.uPower.value = since < 0 ? 0 : smoothstep(since - delaySec, 0, 1.6);
    }
    if (booted) {
      triad.tick(t, dt);
      if (pointer.dirty && now - hoverCooldown > 16) {
        pointer.dirty = false; hoverCooldown = now;
        const hit = pick(pointer.x, pointer.y);
        const res = hit ? triad.pointer(hit.index, hit.u, hit.v, mode === hit.index || hit.index === 5) : (triad.leave(), null);
        renderer.domElement.style.cursor = res?.cursor ?? 'default';
      }
    }
    triad.flush();
    if (!started) { started = true; }
    frames++;
    renderer.render(scene, camera);
  };

  void build();
  raf = requestAnimationFrame(frame);

  return {
    setMode,
    getMode: () => mode,
    setWarp(active: boolean) {
      warp = active;
    },
    getStats: () => ({ frames, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      renderer.domElement.removeEventListener('pointerup', onClick);
      space.dispose();
      cockpitRoot.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
      envTex?.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
      renderer.domElement.remove();
    },
  };
}
