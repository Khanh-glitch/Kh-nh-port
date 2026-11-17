// @ts-nocheck
import * as THREE from 'three';
import { NEBULA_FRAG, DIR_VERT, SKY_FRAG, STAR_VERT, STAR_FRAG, SUN_VERT, SUN_FRAG, POS_VERT, PLANET_FRAG, ATMO_FRAG, RING_VERT, RING_FRAG, DUST_VERT, DUST_FRAG, mulberry32, smooth, PLANET_R, RING_IN, RING_OUT, DEPTH } from './shaders';

/** Deep-space view outside the canopy (nebula cubemap, stars, ringed planet, dust, rocks). */
export function createSpace(renderer, scene) {
  const rnd = mulberry32(20240412);
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  const sky = new THREE.Group();
  scene.add(sky);
        const bandAxis = new THREE.Vector3(-0.5, 0.86, 0.12).normalize();
        // nebula → cubemap (baked once)
        const cubeSize = Math.min(1024, renderer.capabilities.maxCubemapSize);
        const cubeRT = track(new THREE.WebGLCubeRenderTarget(cubeSize, {
            generateMipmaps: false,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
        }));
        {
            const bakeScene = new THREE.Scene();
            const geo = new THREE.SphereGeometry(10, 48, 32);
            const mat = new THREE.ShaderMaterial({
                vertexShader: DIR_VERT,
                fragmentShader: NEBULA_FRAG,
                uniforms: { uAxis: { value: bandAxis } },
                side: THREE.DoubleSide,
                depthTest: false,
                depthWrite: false,
            });
            bakeScene.add(new THREE.Mesh(geo, mat));
            const cubeCam = new THREE.CubeCamera(0.1, 100, cubeRT);
            cubeCam.update(renderer, bakeScene);
            geo.dispose();
            mat.dispose();
        }
        const skyMesh = new THREE.Mesh(track(new THREE.SphereGeometry(3000, 48, 32)), track(new THREE.ShaderMaterial({
            vertexShader: DIR_VERT,
            fragmentShader: SKY_FRAG,
            uniforms: { uSky: { value: cubeRT.texture } },
            side: THREE.DoubleSide,
            depthTest: false,
            depthWrite: false,
        })));
        skyMesh.renderOrder = -100;
        skyMesh.frustumCulled = false;
        sky.add(skyMesh);
        // stars
        const STARS = 9000;
        const sPos = new Float32Array(STARS * 3);
        const sCol = new Float32Array(STARS * 3);
        const sSize = new Float32Array(STARS);
        const sPhase = new Float32Array(STARS);
        const v = new THREE.Vector3();
        for (let i = 0; i < STARS;) {
            const u = rnd() * 2 - 1;
            const th = rnd() * Math.PI * 2;
            const s = Math.sqrt(1 - u * u);
            v.set(s * Math.cos(th), u, s * Math.sin(th));
            const lat = v.dot(bandAxis);
            if (rnd() > 0.2 + 0.8 * Math.exp(-lat * lat * 6.5))
                continue;
            sPos.set([v.x * 2400, v.y * 2400, v.z * 2400], i * 3);
            sSize[i] = 0.85 + Math.pow(rnd(), 10) * 4.6 + rnd() * 0.75;
            const tone = rnd();
            const b = 0.32 + rnd() * 0.68;
            const c = tone < 0.58 ? [0.76, 0.86, 1] : tone < 0.84 ? [1, 0.97, 0.92] : tone < 0.95 ? [1, 0.84, 0.64] : [1, 0.66, 0.5];
            sCol.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
            sPhase[i] = rnd();
            i++;
        }
        const starGeo = track(new THREE.BufferGeometry());
        starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
        starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
        starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
        starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
        const starMat = track(new THREE.ShaderMaterial({
            vertexShader: STAR_VERT,
            fragmentShader: STAR_FRAG,
            uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        const stars = new THREE.Points(starGeo, starMat);
        stars.frustumCulled = false;
        sky.add(stars);
        // sun
        const sun = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), track(new THREE.ShaderMaterial({
            vertexShader: SUN_VERT,
            fragmentShader: SUN_FRAG,
            uniforms: { uScale: { value: 900 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        })));
        sun.position.set(-218, 266, -1350).multiplyScalar(1.3);
        sun.frustumCulled = false;
        sky.add(sun);
        // destination planet
        const pivot = new THREE.Group();
        pivot.position.set(116, 138, -1100);
        pivot.rotation.set(0.4, 0, 0.3);
        sky.add(pivot);
        const lightSky = new THREE.Vector3(-0.72, 0.36, 0.6).normalize();
        const lightObj = lightSky.clone().applyQuaternion(pivot.quaternion.clone().invert());
        const camObj = new THREE.Vector3();
        const shell = 1.075;
        const planetMat = track(new THREE.ShaderMaterial({
            vertexShader: POS_VERT,
            fragmentShader: PLANET_FRAG,
            uniforms: {
                uLight: { value: lightObj },
                uCam: { value: camObj },
                uSpin: { value: 0 },
                uRingIn: { value: RING_IN },
                uRingOut: { value: RING_OUT },
            },
        }));
        pivot.add(new THREE.Mesh(track(new THREE.SphereGeometry(PLANET_R, 128, 80)), planetMat));
        const ring = new THREE.Mesh(track(new THREE.RingGeometry(RING_IN, RING_OUT, 192, 1)), track(new THREE.ShaderMaterial({
            vertexShader: RING_VERT,
            fragmentShader: RING_FRAG,
            uniforms: {
                uLight: { value: lightObj },
                uRadius: { value: PLANET_R },
                uRingIn: { value: RING_IN },
                uRingOut: { value: RING_OUT },
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        })));
        ring.rotation.x = Math.PI / 2;
        ring.renderOrder = 1;
        pivot.add(ring);
        const atmo = new THREE.Mesh(track(new THREE.SphereGeometry(PLANET_R * shell, 96, 64)), track(new THREE.ShaderMaterial({
            vertexShader: POS_VERT,
            fragmentShader: ATMO_FRAG,
            uniforms: {
                uLight: { value: lightObj },
                uCam: { value: camObj },
                uLimb: { value: Math.sqrt(1 - 1 / (shell * shell)) },
            },
            transparent: true,
            depthWrite: false,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
        })));
        atmo.renderOrder = 2;
        pivot.add(atmo);
        /* ── local space: dust + rocks streaming past the hull ── */
        const DUST = 2200;
        const linePos = new Float32Array(DUST * 6);
        const lineEnd = new Float32Array(DUST * 2);
        const lineRand = new Float32Array(DUST * 2);
        const ptPos = new Float32Array(DUST * 3);
        const ptEnd = new Float32Array(DUST);
        const ptRand = new Float32Array(DUST);
        for (let i = 0; i < DUST; i++) {
            const ang = rnd() * Math.PI * 2;
            const rad = 5 + Math.pow(rnd(), 0.62) * 170;
            const x = Math.cos(ang) * rad;
            const y = Math.sin(ang) * rad;
            const z = rnd() * DEPTH;
            const r = rnd();
            linePos.set([x, y, z, x, y, z], i * 6);
            lineEnd.set([0, 1], i * 2);
            lineRand.set([r, r], i * 2);
            ptPos.set([x, y, z], i * 3);
            ptRand[i] = r;
        }
        const dustUniforms = {
            uTravel: { value: 0 },
            uStreak: { value: 1 },
            uDepth: { value: DEPTH },
            uDpr: { value: 1 },
            uColor: { value: new THREE.Color(0.74, 0.87, 1) },
            uGain: { value: 1 },
        };
        const lineGeo = track(new THREE.BufferGeometry());
        lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
        lineGeo.setAttribute('aEnd', new THREE.BufferAttribute(lineEnd, 1));
        lineGeo.setAttribute('aRand', new THREE.BufferAttribute(lineRand, 1));
        const lineMat = track(new THREE.ShaderMaterial({
            vertexShader: DUST_VERT,
            fragmentShader: DUST_FRAG,
            uniforms: { ...dustUniforms, uPoint: { value: 1 }, uRound: { value: 0 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        const lines = new THREE.LineSegments(lineGeo, lineMat);
        lines.frustumCulled = false;
        lines.renderOrder = 5;
        scene.add(lines);
        const ptGeo = track(new THREE.BufferGeometry());
        ptGeo.setAttribute('position', new THREE.BufferAttribute(ptPos, 3));
        ptGeo.setAttribute('aEnd', new THREE.BufferAttribute(ptEnd, 1));
        ptGeo.setAttribute('aRand', new THREE.BufferAttribute(ptRand, 1));
        const ptMat = track(new THREE.ShaderMaterial({
            vertexShader: DUST_VERT,
            fragmentShader: DUST_FRAG,
            uniforms: { ...dustUniforms, uPoint: { value: 1.5 }, uRound: { value: 1 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        const points = new THREE.Points(ptGeo, ptMat);
        points.frustumCulled = false;
        points.renderOrder = 5;
        scene.add(points);
        // asteroids
        const rockGeo = track(new THREE.IcosahedronGeometry(1, 3));
        {
            const pos = rockGeo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                v.fromBufferAttribute(pos, i).normalize();
                const d = 1 +
                    0.26 * Math.sin(v.x * 3.1 + 1.3) * Math.sin(v.y * 2.7 + 0.4) +
                    0.17 * Math.sin(v.z * 5.3 + v.x * 4.1) +
                    0.09 * Math.sin(v.y * 11 + v.z * 9) +
                    0.05 * Math.sin(v.x * 19 + v.y * 17 + v.z * 13);
                pos.setXYZ(i, v.x * d, v.y * d, v.z * d);
            }
            rockGeo.computeVertexNormals();
        }
        const rockMat = track(new THREE.MeshStandardMaterial({ color: 0x756d66, roughness: 1, metalness: 0, flatShading: true }));
        const ROCKS = 40;
        const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCKS);
        rocks.frustumCulled = false;
        scene.add(rocks);
        const spawn = (rock, initial) => {
            const ang = rnd() * Math.PI * 2;
            const rad = 18 + Math.pow(rnd(), 0.75) * 150;
            const size = 0.7 + Math.pow(rnd(), 3) * 6.5;
            const r = rock ?? { x: 0, y: 0, z: 0, s: new THREE.Vector3(), axis: new THREE.Vector3(), rot: 0, w: 0 };
            r.x = Math.cos(ang) * rad;
            r.y = Math.sin(ang) * rad * 0.8;
            r.z = initial ? -60 - rnd() * 760 : -820 - rnd() * 80;
            r.s.set(size * (0.75 + rnd() * 0.5), size * (0.65 + rnd() * 0.5), size * (0.75 + rnd() * 0.5));
            r.axis.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
            r.rot = rnd() * 6.28;
            r.w = (rnd() - 0.5) * 0.9;
            return r;
        };
        const rockData = Array.from({ length: ROCKS }, () => spawn(null, true));
        const sunLight = new THREE.DirectionalLight(0xffe6c4, 4.4);
        const fill = new THREE.DirectionalLight(0x4a86d8, 0.9);
        fill.position.set(0.7, -0.5, -0.3);
        scene.add(sunLight, fill, new THREE.AmbientLight(0x22344f, 1));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), tmp = new THREE.Vector3();
  function setDpr(dpr) { starMat.uniforms.uDpr.value = dpr; dustUniforms.uDpr.value = dpr; }
  function update(t, dt, speed, travel) {
    starMat.uniforms.uTime.value = t;
    planetMat.uniforms.uSpin.value = t * 0.012;
    dustUniforms.uTravel.value = travel % DEPTH;
    dustUniforms.uStreak.value = 1.6 + speed * speed * 1.2;
    dustUniforms.uGain.value = 0.85 + smooth(1.3, 9, speed) * 0.9;
    const adv = speed * 55 * dt;
    for (let i = 0; i < ROCKS; i++) {
      const r = rockData[i];
      r.z += adv; r.rot += r.w * dt;
      if (r.z > 10) spawn(r, false);
      const grow = smooth(-880, -760, r.z);
      q.setFromAxisAngle(r.axis, r.rot);
      p3.set(r.x, r.y, r.z);
      tmp.copy(r.s).multiplyScalar(grow);
      m4.compose(p3, q, tmp);
      rocks.setMatrixAt(i, m4);
    }
    rocks.instanceMatrix.needsUpdate = true;
    sky.updateMatrixWorld(true);
    sunLight.position.copy(lightSky).transformDirection(sky.matrixWorld).multiplyScalar(100);
  }
  function updateCam(camera) {
    camObj.copy(camera.position);
    pivot.worldToLocal(camObj);
  }
  function dispose() { disposables.forEach((d) => d.dispose?.()); rocks.dispose(); }
  return { sky, setDpr, update, updateCam, dispose, pivot };
}
