export const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const ATMOSPHERE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  uniform vec3 uBackgroundColor;
  uniform vec3 uBlob1Color;
  uniform vec3 uBlob2Color;
  uniform vec3 uAccentColor;
  uniform float uTime;
  uniform float uVelocityIntensity;
  uniform vec2 uPointer;

  float random(vec2 coord) {
    return fract(sin(dot(coord, vec2(12.9898, 78.233))) * 43758.5453123);
  }

  void main() {
    vec3 color = uBackgroundColor;

    float animTime = uTime * 0.45;
    vec2 pointerShift = uPointer * 0.08;

    vec2 blob1Center = vec2(
      0.52 + sin(animTime * 1.0) * 0.14 + pointerShift.x,
      0.48 + cos(animTime * 0.8) * 0.10 + pointerShift.y
    );
    vec2 blob2Center = vec2(
      0.32 + cos(animTime * 0.9) * 0.13 - pointerShift.x * 0.7,
      0.58 + sin(animTime * 1.15) * 0.09 - pointerShift.y * 0.7
    );

    float blob1 = smoothstep(0.75, 0.0, distance(vUv, blob1Center));
    float blob2 = smoothstep(0.68, 0.0, distance(vUv, blob2Center));

    vec3 blob1Soft = mix(uBlob1Color, uBackgroundColor, 0.25);
    vec3 blob2Soft = mix(uBlob2Color, uBackgroundColor, 0.30);

    color = mix(color, blob1Soft, blob1 * 0.85);
    color = mix(color, blob2Soft, blob2 * 0.75);

    // Subtle volumetric stage horizon glow
    float horizon = smoothstep(0.45, 0.0, abs(vUv.y - 0.5));
    color += uAccentColor * horizon * (0.04 + uVelocityIntensity * 0.08);

    // Velocity luminance lift when flying through Z-space
    color += uVelocityIntensity * 0.09;

    // Cinematic vignette
    float vig = smoothstep(1.15, 0.25, length((vUv - 0.5) * vec2(1.3, 1.0)));
    color *= mix(0.55, 1.0, vig);

    // Subtle film grain
    float grain = random(vUv * vec2(1387.13, 947.91) + fract(uTime)) - 0.5;
    color += grain * 0.025;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

export const MONOLITH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;

  uniform float uTime;
  uniform vec2 uTouchUv;
  uniform float uTouchStrength;
  uniform float uClickPulse;
  uniform float uScrollVelocity;
  uniform float uHover;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Tactile 3D physical ripple under pointer touch
    float dist = distance(uv, uTouchUv);
    float ripple = sin(dist * 22.0 - uTime * 8.5) * exp(-dist * 4.2);
    float shockwave = sin((dist - uClickPulse * 1.3) * 28.0) * exp(-abs(dist - uClickPulse * 1.3) * 10.0) * (1.0 - uClickPulse);

    float displacement = (ripple * uTouchStrength * 0.14) + (shockwave * 0.24);

    // Kinetic sail curvature driven by scroll velocity
    float curve = sin(uv.x * 3.14159265) * uScrollVelocity * 0.18;
    pos.z += displacement + curve + uHover * 0.06;

    vElevation = displacement;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const MONOLITH_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;

  uniform sampler2D uTexture;
  uniform vec2 uTextureSize;
  uniform vec2 uPlaneSize;
  uniform float uTime;
  uniform vec2 uTouchUv;
  uniform float uTouchStrength;
  uniform float uClickPulse;
  uniform float uScrollVelocity;
  uniform float uOpacity;
  uniform float uActiveFocus;
  uniform vec3 uAccentColor;

  // Cover-fit UVs so textures never stretch regardless of aspect ratio
  vec2 getCoverUv(vec2 uv, vec2 texSize, vec2 planeSize) {
    vec2 s = planeSize;
    vec2 i = texSize;
    float rs = s.x / s.y;
    float ri = i.x / max(i.y, 1.0);
    vec2 newUv = rs < ri
      ? vec2(uv.x * (ri / rs) + (1.0 - ri / rs) * 0.5, uv.y)
      : vec2(uv.x, uv.y * (rs / ri) + (1.0 - rs / ri) * 0.5);
    return newUv;
  }

  void main() {
    vec2 baseUv = getCoverUv(vUv, uTextureSize, uPlaneSize);

    // Visible Touch liquid refraction + shockwave
    vec2 toTouch = vUv - uTouchUv;
    float dist = length(toTouch);
    vec2 dir = dist > 0.0001 ? normalize(toTouch) : vec2(0.0);

    float wave = sin(dist * 24.0 - uTime * 9.0) * exp(-dist * 4.5) * uTouchStrength;
    float clickRing = sin((dist - uClickPulse * 1.3) * 32.0) * exp(-abs(dist - uClickPulse * 1.3) * 12.0) * (1.0 - uClickPulse);

    vec2 distortedUv = baseUv + dir * (wave * 0.028 + clickRing * 0.045);

    // RGB Chromatic Aberration on touch & high-speed scroll
    float aberration = (uTouchStrength * 0.012 * exp(-dist * 2.5)) + abs(uScrollVelocity) * 0.008 + clickRing * 0.015;
    float r = texture2D(uTexture, clamp(distortedUv + vec2(aberration, 0.0), 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(distortedUv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(distortedUv - vec2(aberration, 0.0), 0.001, 0.999)).b;

    vec3 color = vec3(r, g, b);

    // Specular highlight from 3D surface ripple
    color += vElevation * 0.45 * uAccentColor;

    // Visible Touch glowing tactile aura & precision ring
    float touchGlow = smoothstep(0.26, 0.0, dist) * uTouchStrength;
    float touchRing = smoothstep(0.012, 0.0, abs(dist - (0.06 + sin(uTime * 5.0) * 0.008))) * uTouchStrength;
    color += uAccentColor * (touchGlow * 0.26 + touchRing * 0.55);

    // Subtle micro-pixel stage LED grid texture when touched
    vec2 ledGrid = fract(vUv * vec2(120.0, 76.0));
    float ledMask = smoothstep(0.08, 0.2, ledGrid.x) * smoothstep(0.08, 0.2, ledGrid.y);
    color = mix(color, color * (0.86 + 0.14 * ledMask), uTouchStrength * 0.65);

    // Crisp luminous architectural border frame
    float borderX = step(vUv.x, 0.0045) + step(0.9955, vUv.x);
    float borderY = step(vUv.y, 0.007) + step(0.993, vUv.y);
    float border = clamp(borderX + borderY, 0.0, 1.0);
    color = mix(color, uAccentColor, border * (0.28 + uActiveFocus * 0.45 + uTouchStrength * 0.35));

    // Subtle desaturation when deep in background
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, mix(0.55, 1.0, uActiveFocus));

    gl_FragColor = vec4(color, uOpacity);
  }
`;
