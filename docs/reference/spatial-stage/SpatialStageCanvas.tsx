import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { STAGE_PROJECTS, StageProject } from '../data/projects';
import {
  ATMOSPHERE_FRAGMENT,
  ATMOSPHERE_VERTEX,
  MONOLITH_FRAGMENT,
  MONOLITH_VERTEX,
} from '../webgl/shaders';
import { CursorTrail } from '../webgl/CursorTrail';

export interface TouchTelemetry {
  active: boolean;
  projectCode: string;
  u: number;
  v: number;
}

interface SpatialStageCanvasProps {
  targetIndex: number;
  orbitMode: boolean;
  pulseTrigger: number;
  isDrawerOpen: boolean;
  onActiveChange: (index: number, depthProgress: number) => void;
  onSelectProject: (project: StageProject) => void;
  onTouchTelemetry: (telemetry: TouchTelemetry) => void;
  onReady: () => void;
}

const PLANE_GAP = 6.5;
const CAMERA_OFFSET_Z = 4.65;
const PLANE_WIDTH = 4.35;
const PLANE_HEIGHT = 2.75;

export const SpatialStageCanvas: React.FC<SpatialStageCanvasProps> = ({
  targetIndex,
  orbitMode,
  pulseTrigger,
  isDrawerOpen,
  onActiveChange,
  onSelectProject,
  onTouchTelemetry,
  onReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Mutable refs for smooth 60fps loop sync without tearing down WebGL scene
  const targetDepthRef = useRef<number>(0);
  const currentDepthRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const orbitModeRef = useRef<boolean>(orbitMode);
  const isDrawerOpenRef = useRef<boolean>(isDrawerOpen);
  const lastReportedIndexRef = useRef<number>(-1);
  const lastReportedProgressRef = useRef<number>(-1);
  const monolithMeshesRef = useRef<THREE.Mesh[]>([]);
  const pulseTriggerRef = useRef<number>(pulseTrigger);

  // Keep refs updated
  useEffect(() => {
    orbitModeRef.current = orbitMode;
  }, [orbitMode]);

  useEffect(() => {
    isDrawerOpenRef.current = isDrawerOpen;
  }, [isDrawerOpen]);

  // Sync external targetIndex jump (from depth rail or buttons)
  useEffect(() => {
    const maxDepth = (STAGE_PROJECTS.length - 1) * PLANE_GAP;
    targetDepthRef.current = THREE.MathUtils.clamp(targetIndex * PLANE_GAP, 0, maxDepth);
  }, [targetIndex]);

  // Trigger dramatic tactile shockwave pulse across active monoliths
  useEffect(() => {
    if (pulseTrigger === pulseTriggerRef.current) return;
    pulseTriggerRef.current = pulseTrigger;
    monolithMeshesRef.current.forEach((mesh) => {
      const mat = mesh.material as THREE.ShaderMaterial;
      mat.uniforms.uClickPulse.value = 0.01;
      mat.uniforms.uTouchStrength.value = 1.0;
    });
  }, [pulseTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    camera.position.set(0, 0, CAMERA_OFFSET_Z);

    // WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // 1. Atmospheric Stage Mood Background (Fullscreen Quad)
    const firstMood = STAGE_PROJECTS[0].mood;
    const bgUniforms = {
      uBackgroundColor: { value: new THREE.Color(firstMood.background) },
      uBlob1Color: { value: new THREE.Color(firstMood.blob1) },
      uBlob2Color: { value: new THREE.Color(firstMood.blob2) },
      uAccentColor: { value: new THREE.Color(firstMood.accent) },
      uTime: { value: 0 },
      uVelocityIntensity: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    };

    const bgGeometry = new THREE.PlaneGeometry(2, 2);
    const bgMaterial = new THREE.ShaderMaterial({
      uniforms: bgUniforms,
      vertexShader: ATMOSPHERE_VERTEX,
      fragmentShader: ATMOSPHERE_FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    const bgMesh = new THREE.Mesh(bgGeometry, bgMaterial);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    scene.add(bgMesh);

    // 2. Architectural Corridor Depth Frames (Subtle Laser Wireframe Portals)
    const portalGroup = new THREE.Group();
    const portalGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(7.6, 4.7));
    const portalMaterials: THREE.LineBasicMaterial[] = [];

    STAGE_PROJECTS.forEach((proj, idx) => {
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(proj.mood.accent),
        transparent: true,
        opacity: 0.14,
      });
      portalMaterials.push(lineMat);
      const portal = new THREE.LineSegments(portalGeo, lineMat);
      portal.position.set(0, 0, -idx * PLANE_GAP - 0.35);
      portalGroup.add(portal);
    });
    scene.add(portalGroup);

    // 3. Spatial Volumetric Dust / Stage Haze Particles
    const particleCount = 650;
    const maxZ = (STAGE_PROJECTS.length - 1) * PLANE_GAP + 8;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 18;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      particlePositions[i * 3 + 2] = 6 - Math.random() * maxZ;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color('#CCFF00'),
      size: 0.045,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 4. Tactile "Visible Touch" 3D Spatial Monoliths
    const textureLoader = new THREE.TextureLoader();
    const monolithGeometry = new THREE.PlaneGeometry(PLANE_WIDTH, PLANE_HEIGHT, 56, 40);
    const monoliths: THREE.Mesh[] = [];
    const loadedTextures: THREE.Texture[] = [];

    let loadedCount = 0;
    const markTextureLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= STAGE_PROJECTS.length) {
        onReady();
      }
    };

    STAGE_PROJECTS.forEach((project, idx) => {
      const uniforms = {
        uTexture: { value: null as THREE.Texture | null },
        uTextureSize: { value: new THREE.Vector2(1600, 1000) },
        uPlaneSize: { value: new THREE.Vector2(PLANE_WIDTH, PLANE_HEIGHT) },
        uTime: { value: 0 },
        uTouchUv: { value: new THREE.Vector2(0.5, 0.5) },
        uTouchStrength: { value: 0 },
        uClickPulse: { value: 1.0 },
        uScrollVelocity: { value: 0 },
        uHover: { value: 0 },
        uOpacity: { value: idx === 0 ? 1.0 : 0.25 },
        uActiveFocus: { value: idx === 0 ? 1.0 : 0.0 },
        uAccentColor: { value: new THREE.Color(project.mood.accent) },
      };

      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: MONOLITH_VERTEX,
        fragmentShader: MONOLITH_FRAGMENT,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(monolithGeometry, material);
      const isMobile = width < 768;
      const spreadX = isMobile ? 0.22 : 1.0;
      const scale = isMobile ? 0.68 : 1.0;

      mesh.position.set(project.position.x * spreadX, project.position.y, -idx * PLANE_GAP);
      mesh.scale.set(scale, scale, 1);
      mesh.userData = {
        project,
        baseX: project.position.x,
        baseY: project.position.y,
        baseZ: -idx * PLANE_GAP,
        targetTouchStrength: 0,
        targetHover: 0,
      };

      scene.add(mesh);
      monoliths.push(mesh);

      textureLoader.load(
        project.imageSrc,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          loadedTextures.push(tex);
          uniforms.uTexture.value = tex;
          if (tex.image && tex.image.width && tex.image.height) {
            uniforms.uTextureSize.value.set(tex.image.width, tex.image.height);
          }
          markTextureLoaded();
        },
        undefined,
        () => {
          markTextureLoaded();
        }
      );
    });

    monolithMeshesRef.current = monoliths;

    // Fallback ready timer in case cache resolves synchronously or slowly
    const fallbackTimer = window.setTimeout(() => {
      onReady();
    }, 1200);

    // 5. 3D Luminous Cursor Ribbon Trail
    const cursorTrail = new CursorTrail(firstMood.accent);
    scene.add(cursorTrail.group);

    // Interaction State
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(0, 0);
    const pointerSmooth = new THREE.Vector2(0, 0);
    const maxDepth = (STAGE_PROJECTS.length - 1) * PLANE_GAP;

    // Orbit Drag State
    let isPointerDown = false;
    let pointerDownPos = { x: 0, y: 0 };
    let dragDistance = 0;
    let orbitYaw = 0;
    let orbitPitch = 0;
    let targetOrbitYaw = 0;
    let targetOrbitPitch = 0;
    let lastTouchY = 0;
    let hoveredMesh: THREE.Mesh | null = null;
    let lastTelemetryTime = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handleWheel = (e: WheelEvent) => {
      if (isDrawerOpenRef.current) return;
      e.preventDefault();
      const delta = e.deltaY * 0.0085;
      targetDepthRef.current = THREE.MathUtils.clamp(
        targetDepthRef.current + delta,
        0,
        maxDepth
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (isDrawerOpenRef.current) return;
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      dragDistance = 0;
      lastTouchY = e.clientY;
      updatePointerNdc(e.clientX, e.clientY);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointerNdc(e.clientX, e.clientY);

      if (isPointerDown && !isDrawerOpenRef.current) {
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        dragDistance = Math.hypot(dx, dy);

        if (orbitModeRef.current) {
          targetOrbitYaw = THREE.MathUtils.clamp(
            targetOrbitYaw - e.movementX * 0.0045,
            -0.85,
            0.85
          );
          targetOrbitPitch = THREE.MathUtils.clamp(
            targetOrbitPitch - e.movementY * 0.0035,
            -0.45,
            0.45
          );
        } else if (e.pointerType === 'touch') {
          const touchDeltaY = lastTouchY - e.clientY;
          lastTouchY = e.clientY;
          targetDepthRef.current = THREE.MathUtils.clamp(
            targetDepthRef.current + touchDeltaY * 0.025,
            0,
            maxDepth
          );
        }
      }
    };

    const handlePointerUp = () => {
      if (!isPointerDown) return;
      isPointerDown = false;

      // Treat short tap/click (< 8px movement) as tactile monolith interaction
      if (dragDistance < 8 && !isDrawerOpenRef.current && hoveredMesh) {
        const proj = hoveredMesh.userData.project as StageProject;
        const mat = hoveredMesh.material as THREE.ShaderMaterial;
        mat.uniforms.uClickPulse.value = 0.01;
        onSelectProject(proj);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isDrawerOpenRef.current) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        targetDepthRef.current = THREE.MathUtils.clamp(
          targetDepthRef.current + PLANE_GAP,
          0,
          maxDepth
        );
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        targetDepthRef.current = THREE.MathUtils.clamp(
          targetDepthRef.current - PLANE_GAP,
          0,
          maxDepth
        );
      }
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      const isMobile = w < 768;
      const spreadX = isMobile ? 0.22 : 1.0;
      const scale = isMobile ? 0.68 : 1.0;
      monoliths.forEach((m) => {
        m.position.x = m.userData.baseX * spreadX;
        m.scale.set(scale, scale, 1);
      });
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('wheel', handleWheel, { passive: false });
    domEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);

    // Helper colors for smooth mood interpolation
    const tempBg = new THREE.Color();
    const tempBlob1 = new THREE.Color();
    const tempBlob2 = new THREE.Color();
    const tempAccent = new THREE.Color();
    const nextBg = new THREE.Color();
    const nextBlob1 = new THREE.Color();
    const nextBlob2 = new THREE.Color();
    const nextAccent = new THREE.Color();

    // Animation Loop
    let rafId = 0;
    const clock = new THREE.Clock();
    const trailPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const trailHitPoint = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // 1. Inertial Z-depth camera progression
      const prevDepth = currentDepthRef.current;
      currentDepthRef.current = THREE.MathUtils.lerp(
        currentDepthRef.current,
        targetDepthRef.current,
        0.075
      );
      const rawVelocity = (currentDepthRef.current - prevDepth) / Math.max(dt, 0.001);
      velocityRef.current = THREE.MathUtils.lerp(
        velocityRef.current,
        THREE.MathUtils.clamp(rawVelocity * 0.08, -1.2, 1.2),
        0.12
      );

      // Reset orbit angles smoothly when exiting orbitMode
      if (!orbitModeRef.current) {
        targetOrbitYaw = 0;
        targetOrbitPitch = 0;
      }
      orbitYaw = THREE.MathUtils.lerp(orbitYaw, targetOrbitYaw, 0.08);
      orbitPitch = THREE.MathUtils.lerp(orbitPitch, targetOrbitPitch, 0.08);

      // Smooth pointer parallax
      pointerSmooth.lerp(pointerNdc, 0.08);

      // Camera position in 3D space
      const focalZ = -currentDepthRef.current;
      const baseCamZ = focalZ + CAMERA_OFFSET_Z;

      if (orbitModeRef.current) {
        const radius = CAMERA_OFFSET_Z + 1.2;
        camera.position.x = Math.sin(orbitYaw) * radius + pointerSmooth.x * 0.25;
        camera.position.y = Math.sin(orbitPitch) * 2.8 + pointerSmooth.y * 0.2;
        camera.position.z = focalZ + Math.cos(orbitYaw) * radius;
        camera.lookAt(0, 0, focalZ - 1.5);
      } else {
        camera.position.x = pointerSmooth.x * 0.42;
        camera.position.y = pointerSmooth.y * 0.24;
        camera.position.z = baseCamZ;
        camera.lookAt(pointerSmooth.x * 0.12, pointerSmooth.y * 0.08, focalZ - 3.5);
      }

      // 2. Mood Color Blending across Z-depth
      const normalizedIdx = THREE.MathUtils.clamp(
        currentDepthRef.current / PLANE_GAP,
        0,
        STAGE_PROJECTS.length - 1
      );
      const floorIdx = Math.floor(normalizedIdx);
      const ceilIdx = Math.min(floorIdx + 1, STAGE_PROJECTS.length - 1);
      const blend = normalizedIdx - floorIdx;
      const activeIndex = Math.round(normalizedIdx);

      const moodA = STAGE_PROJECTS[floorIdx].mood;
      const moodB = STAGE_PROJECTS[ceilIdx].mood;

      tempBg.set(moodA.background).lerp(nextBg.set(moodB.background), blend);
      tempBlob1.set(moodA.blob1).lerp(nextBlob1.set(moodB.blob1), blend);
      tempBlob2.set(moodA.blob2).lerp(nextBlob2.set(moodB.blob2), blend);
      tempAccent.set(moodA.accent).lerp(nextAccent.set(moodB.accent), blend);

      bgUniforms.uBackgroundColor.value.copy(tempBg);
      bgUniforms.uBlob1Color.value.copy(tempBlob1);
      bgUniforms.uBlob2Color.value.copy(tempBlob2);
      bgUniforms.uAccentColor.value.copy(tempAccent);
      bgUniforms.uTime.value = elapsed;
      bgUniforms.uVelocityIntensity.value = Math.min(Math.abs(velocityRef.current), 1.0);
      bgUniforms.uPointer.value.copy(pointerSmooth);

      particleMat.color.copy(tempAccent);
      particles.rotation.z = elapsed * 0.025;

      // Report active index & progress to React HUD cleanly
      const progress = maxDepth > 0 ? currentDepthRef.current / maxDepth : 0;
      if (
        activeIndex !== lastReportedIndexRef.current ||
        Math.abs(progress - lastReportedProgressRef.current) > 0.008
      ) {
        lastReportedIndexRef.current = activeIndex;
        lastReportedProgressRef.current = progress;
        onActiveChange(activeIndex, progress);
      }

      // 3. Raycast Visible Touch against Spatial Monoliths
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = isDrawerOpenRef.current ? [] : raycaster.intersectObjects(monoliths, false);

      // Filter hits to only visible monoliths in front of camera
      const validHit = hits.find((hit) => {
        const mesh = hit.object as THREE.Mesh;
        const distFromCam = camera.position.z - mesh.position.z;
        return distFromCam > 1.2 && distFromCam < 18.0;
      });

      hoveredMesh = validHit ? (validHit.object as THREE.Mesh) : null;
      domEl.style.cursor = hoveredMesh
        ? 'pointer'
        : orbitModeRef.current
          ? 'grab'
          : 'crosshair';

      // Update each monolith's shader uniforms & spatial breathing motion
      monoliths.forEach((mesh, idx) => {
        const mat = mesh.material as THREE.ShaderMaterial;
        const distToFocal = mesh.position.z - focalZ; // 0 when centered, negative when ahead in corridor

        // Opacity & focus falloff along Z-axis
        let targetOpacity = 1.0;
        if (distToFocal > 1.2) {
          // Behind camera / fading past viewer
          targetOpacity = THREE.MathUtils.clamp(1.0 - (distToFocal - 1.2) / 2.2, 0, 1);
        } else if (distToFocal < -2.0) {
          // Receding into atmospheric fog
          targetOpacity = THREE.MathUtils.clamp(1.0 - (-distToFocal - 2.0) / 18.0, 0.14, 1);
        }

        const focus = THREE.MathUtils.clamp(1.0 - Math.abs(distToFocal) / (PLANE_GAP * 0.85), 0, 1);

        const isHovered = hoveredMesh === mesh && validHit && validHit.uv;
        if (isHovered && validHit && validHit.uv) {
          mat.uniforms.uTouchUv.value.lerp(validHit.uv, 0.25);
          mesh.userData.targetTouchStrength = 1.0;
          mesh.userData.targetHover = 1.0;

          // Subtle magnetic 3D tilt toward touch point
          const tiltX = (validHit.uv.y - 0.5) * -0.14;
          const tiltY = (validHit.uv.x - 0.5) * 0.18;
          mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, tiltX, 0.1);
          mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, tiltY, 0.1);

          // Throttled telemetry update
          if (elapsed - lastTelemetryTime > 0.06) {
            lastTelemetryTime = elapsed;
            const proj = mesh.userData.project as StageProject;
            onTouchTelemetry({
              active: true,
              projectCode: proj.code,
              u: validHit.uv.x,
              v: validHit.uv.y,
            });
          }
        } else {
          mesh.userData.targetTouchStrength = 0.0;
          mesh.userData.targetHover = 0.0;
          // Gentle ambient floating breath
          const floatRotY = Math.sin(elapsed * 0.7 + idx) * 0.035;
          const floatRotX = Math.cos(elapsed * 0.55 + idx * 1.3) * 0.02;
          mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, floatRotX, 0.06);
          mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, floatRotY, 0.06);
        }

        // Advance shockwave pulse if triggered
        if (mat.uniforms.uClickPulse.value < 1.0) {
          mat.uniforms.uClickPulse.value = Math.min(
            1.0,
            mat.uniforms.uClickPulse.value + dt * 1.35
          );
        }

        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uTouchStrength.value = THREE.MathUtils.lerp(
          mat.uniforms.uTouchStrength.value,
          mesh.userData.targetTouchStrength,
          0.12
        );
        mat.uniforms.uHover.value = THREE.MathUtils.lerp(
          mat.uniforms.uHover.value,
          mesh.userData.targetHover,
          0.1
        );
        mat.uniforms.uScrollVelocity.value = velocityRef.current;
        mat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
          mat.uniforms.uOpacity.value,
          targetOpacity,
          0.14
        );
        mat.uniforms.uActiveFocus.value = THREE.MathUtils.lerp(
          mat.uniforms.uActiveFocus.value,
          focus,
          0.12
        );

        // Subtle Y float
        mesh.position.y = mesh.userData.baseY + Math.sin(elapsed * 0.9 + idx * 1.5) * 0.045;
      });

      if (!hoveredMesh && elapsed - lastTelemetryTime > 0.15) {
        lastTelemetryTime = elapsed;
        onTouchTelemetry({
          active: false,
          projectCode: STAGE_PROJECTS[activeIndex]?.code || 'STAGE // 01',
          u: (pointerNdc.x + 1) * 0.5,
          v: (pointerNdc.y + 1) * 0.5,
        });
      }

      // 4. Update 3D Luminous Cursor Trail on active focal plane
      cursorTrail.setColor(STAGE_PROJECTS[activeIndex]?.mood.accent || '#CCFF00');
      trailPlane.constant = -focalZ;
      if (raycaster.ray.intersectPlane(trailPlane, trailHitPoint)) {
        cursorTrail.addPoint(trailHitPoint);
      } else {
        cursorTrail.tick();
      }

      renderer.render(scene, camera);
    };

    animate();

    // Cleanup on unmount
    return () => {
      window.clearTimeout(fallbackTimer);
      cancelAnimationFrame(rafId);
      domEl.removeEventListener('wheel', handleWheel);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);

      bgGeometry.dispose();
      bgMaterial.dispose();
      portalGeo.dispose();
      portalMaterials.forEach((m) => m.dispose());
      particleGeo.dispose();
      particleMat.dispose();
      monolithGeometry.dispose();
      monoliths.forEach((m) => (m.material as THREE.Material).dispose());
      loadedTextures.forEach((t) => t.dispose());
      cursorTrail.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onActiveChange, onSelectProject, onTouchTelemetry, onReady]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full z-0"
      aria-label="3D Spatial Stage Gallery"
    />
  );
};
