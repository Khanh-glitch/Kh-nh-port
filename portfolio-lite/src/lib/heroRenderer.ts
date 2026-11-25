/**
 * The original Hero.tsx slice-warp renderer, separated from React so the
 * same pixels can later be drawn on the actual HX-9 CanvasTexture. This module
 * owns no RAF, DOM overlay or 3D scene; its caller drives time and input.
 */
export type HeroFrame = {
  faders: readonly number[];
  intro: { v: number; reveal: number };
  velocity: number;
  reduced: boolean;
  sliceHeight?: number;
  crop?: boolean;
  fast?: boolean;
  delta?: number;
};

type GlitchBand = { y: number; h: number; dx: number; life: number };

export function createHeroRenderer(canvas: HTMLCanvasElement, random: () => number = Math.random, bounded = false) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Hero canvas 2D context unavailable");
  const off = document.createElement("canvas");
  const octx = off.getContext("2d");
  if (!octx) throw new Error("Hero offscreen 2D context unavailable");
  let W = 0, H = 0, dpr = 1, t = 0, disposed = false;
  let glitchBands: GlitchBand[] = [];
  const tints = new Map<string, HTMLCanvasElement>();
  const combined = document.createElement("canvas");
  const combinedCtx = combined.getContext("2d")!;
  let combinedKey = "";
  let buildVersion = 0, textTop = 0, textBottom = 0;
  const mouse = { x: 0.5, y: 0.5, vx: 0, vy: 0, sx: 0, sy: 0, px: 0.5, py: 0.5 };

  function resize(width: number, height: number, ratio: number) {
    if (disposed) return;
    dpr = ratio;
    W = canvas.width = Math.round(width * dpr);
    H = canvas.height = Math.round(height * dpr);
    off.width = W; off.height = H;
    octx!.clearRect(0, 0, W, H);
    const lines = ["LÊ QUỐC", "KHÁNH"];
    const setFont = (s: number) => {
      octx!.font = `800 ${s}px "Bricolage Grotesque Variable"`;
      (octx as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = "condensed";
    };
    setFont(100);
    if (bounded) {
      // Fit the original two-line, slice-warped artwork into its own layout cell.
      // Leave room for chromatic offsets and movement without covering controls.
      const widthAt100 = Math.max(...lines.map(line => octx!.measureText(line).width));
      const size = Math.min(W * .88 / widthAt100 * 100, H * .90 / 2.25);
      setFont(size);
      octx!.fillStyle = "#efe9dd";
      octx!.textBaseline = "alphabetic";
      const a = octx!.measureText(lines[0]), b = octx!.measureText(lines[1]);
      const lh = size * 1.03;
      const ascent = Math.max(a.actualBoundingBoxAscent, b.actualBoundingBoxAscent);
      const descent = Math.max(a.actualBoundingBoxDescent, b.actualBoundingBoxDescent);
      const safeAscent = Math.max(ascent, size * 1.12);
      const safeDescent = Math.max(descent, size * .1);
      const top = (H - (safeAscent + lh + safeDescent)) / 2 + safeAscent;
      const left = W * .06;
      // Fill the allocated width without increasing the height or crowding
      // the next row; keep some space for the fader-controlled chroma.
      const stretch = Math.min(1.28, Math.max(1, W * .88 / Math.max(a.width, b.width)));
      octx!.save();
      octx!.scale(stretch, 1);
      octx!.fillText(lines[0], left / stretch, top);
      octx!.fillText(lines[1], (W - left) / stretch - b.width, top + lh);
      octx!.restore();
      textTop = Math.max(0, top - safeAscent - 8 * dpr);
      textBottom = Math.min(H, top + lh + safeDescent + 8 * dpr);
    } else {
      const m0 = octx!.measureText("KHÁNH").width;
      let size = (W * 0.94) / m0 * 100;
      const maxH = H * (W < 800 * dpr ? 0.36 : 0.43);
      size = Math.min(size, maxH);
      setFont(size);
      const bw = (s: string) => { const m = octx!.measureText(s); return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight); };
      const realW = Math.max(bw(lines[0]), bw(lines[1]));
      const mobile = W < 800 * dpr;
      const maxW = W * (mobile ? (H / dpr <= 700 ? 0.65 : 0.78) : 0.9);
      if (realW > maxW) { size *= maxW / realW; setFont(size); }
      octx!.fillStyle = "#efe9dd";
      octx!.textBaseline = "alphabetic";
      const lh = size * 0.86;
      const total = lh * 2;
      const top = (H - total) / 2 + size * 0.74 - H * (mobile ? 0.14 : 0.02);
      const w1 = bw(lines[0]);
      const w2 = bw(lines[1]);
      const pad = (W - Math.max(w1, w2)) / 2;
      // In fast mode, transparent slices outside the glyphs need not be drawn.
      const m1 = octx!.measureText(lines[0]), m2 = octx!.measureText(lines[1]);
      textTop = Math.max(0, top - Math.max(m1.actualBoundingBoxAscent, size) - 4 * dpr);
      textBottom = Math.min(H, top + lh + Math.max(m2.actualBoundingBoxDescent, size * .3) + 4 * dpr);
      octx!.fillText(lines[0], pad, top);
      octx!.fillText(lines[1], W - pad - w2, top + lh);
    }
    buildVersion++; combinedKey = "";
  }

  function move(x: number, y: number) { mouse.x = x; mouse.y = y; }

  function draw({ faders, intro, velocity, reduced, sliceHeight = 3, crop = false, fast = false, delta = 1 / 60 }: HeroFrame) {
    if (!W || !H) return;
    t += Math.max(0, Math.min(.1, delta));
    const [fWave, fChroma, fGlitch, fGhost] = faders;
    const iv = intro.v;
    mouse.vx = mouse.x - mouse.px; mouse.vy = mouse.y - mouse.py;
    mouse.px = mouse.x; mouse.py = mouse.y;
    mouse.sx += (mouse.vx - mouse.sx) * 0.12;
    mouse.sy += (mouse.vy - mouse.sy) * 0.12;
    const sv = Math.min(Math.abs(velocity) / 40, 1);
    const energy = Math.min(Math.hypot(mouse.sx, mouse.sy) * 30, 1);
    ctx!.globalCompositeOperation = "source-over";
    ctx!.globalAlpha = 1;
    ctx!.fillStyle = `rgba(13,13,12,${1 - fGhost * 0.85})`;
    ctx!.fillRect(0, 0, W, H);
    const sliceH = Math.max(2, Math.round(sliceHeight * dpr));
    const n = Math.ceil(H / sliceH);
    const firstSlice = crop ? Math.max(0, Math.floor(textTop / sliceH)) : 0;
    const lastSlice = crop ? Math.min(n, Math.ceil(textBottom / sliceH)) : n;
    const offsets = new Float32Array(n);
    const amp = (fWave * 60 + iv * 600 + sv * 120) * dpr * (reduced ? 0.2 : 1);
    const my = mouse.y * H;
    const sigma = H * 0.09;
    if (random() < fGlitch * 0.35 + energy * fGlitch * 0.6) {
      glitchBands.push({ y: random() * H, h: (8 + random() * 60) * dpr, dx: (random() - 0.5) * W * 0.25 * fGlitch, life: 4 + random() * 10 });
    }
    glitchBands = glitchBands.filter((g) => --g.life > 0);
    for (let i = 0; i < n; i++) {
      const y = i * sliceH;
      let dx = Math.sin(y * 0.006 / dpr + t * 1.6) * amp * 0.6 + Math.sin(y * 0.021 / dpr - t * 2.3) * amp * 0.4;
      const g = Math.exp(-((y - my) ** 2) / (2 * sigma * sigma));
      dx += g * mouse.sx * W * 2.2 + g * Math.sin(t * 8 + y * 0.05) * energy * 30 * dpr;
      for (const b of glitchBands) if (y > b.y && y < b.y + b.h) dx += b.dx;
      offsets[i] = dx;
    }
    const ch = (fChroma * 26 + energy * 22 + sv * 30 + iv * 60) * dpr;
    if (fast) {
      // Compose the chromatic layers only when their separation changes, then
      // warp that single image instead of issuing four full slice passes.
      const shift = Math.round(ch / (2 * dpr)) * (2 * dpr);
      const key = `${buildVersion}:${shift}`;
      if (key !== combinedKey) {
        combined.width = W; combined.height = H;
        const colors: [string, number][] = [["#ff3d8b", -shift], ["#5b6bff", shift * .6], ["#c8ff2e", shift]];
        combinedCtx.globalCompositeOperation = "lighter";
        for (const [color, dx] of colors) {
          let tint = tints.get(color);
          if (!tint || tint.width !== W || tint.height !== H || tint.dataset.v !== String(buildVersion)) {
            tint = tint || document.createElement("canvas"); tint.width = W; tint.height = H; tint.dataset.v = String(buildVersion);
            const tc = tint.getContext("2d")!; tc.drawImage(off, 0, 0); tc.globalCompositeOperation = "source-in"; tc.fillStyle = color; tc.fillRect(0, 0, W, H); tints.set(color, tint);
          }
          combinedCtx.drawImage(tint, dx, 0);
        }
        combinedCtx.globalCompositeOperation = "source-over"; combinedCtx.drawImage(off, 0, 0); combinedKey = key;
      }
      ctx!.globalAlpha = intro.reveal; ctx!.globalCompositeOperation = "source-over";
      for (let i = firstSlice; i < lastSlice; i++) { const y = i * sliceH; ctx!.drawImage(combined, 0, y, W, sliceH, offsets[i], y, W, sliceH + 1); }
      ctx!.globalAlpha = 1;
      return;
    }
    ctx!.globalAlpha = intro.reveal;
    ctx!.globalCompositeOperation = "lighter";
    ctx!.filter = "none";
    const drawTinted = (color: string, mul: number, shift: number) => {
      let tc = tints.get(color);
      if (!tc || tc.width !== W || tc.height !== H || tc.dataset.v !== String(buildVersion)) {
        tc = tc || document.createElement("canvas");
        tc.width = W; tc.height = H; tc.dataset.v = String(buildVersion);
        const x = tc.getContext("2d")!;
        x.clearRect(0, 0, W, H); x.drawImage(off, 0, 0);
        x.globalCompositeOperation = "source-in";
        x.fillStyle = color; x.fillRect(0, 0, W, H);
        tints.set(color, tc);
      }
      for (let i = firstSlice; i < lastSlice; i++) {
        const y = i * sliceH;
        ctx!.drawImage(tc, 0, y, W, sliceH, offsets[i] * mul + shift, y, W, sliceH + 1);
      }
    };
    drawTinted("#ff3d8b", 1.25, -ch);
    drawTinted("#5b6bff", 0.8, ch * 0.6);
    drawTinted("#c8ff2e", 1.1, ch);
    ctx!.globalCompositeOperation = "source-over";
    for (let i = firstSlice; i < lastSlice; i++) {
      const y = i * sliceH;
      ctx!.drawImage(off, 0, y, W, sliceH, offsets[i], y, W, sliceH + 1);
    }
    ctx!.globalAlpha = 1;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const tint of tints.values()) { tint.width = 0; tint.height = 0; }
    tints.clear(); off.width = 0; off.height = 0; combined.width = 0; combined.height = 0;
    glitchBands = []; W = H = 0;
  }
  return { resize, move, draw, dispose };
}
