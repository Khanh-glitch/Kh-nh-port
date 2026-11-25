// Reference extracted from the supplied ZIP's original Hero.tsx effect.
// Only the requested owner name and locally packaged font alias were changed.
export function makeOriginalHeroReference(c: HTMLCanvasElement, random: () => number) {
    const ctx = c.getContext("2d")!;
    const faders = {current:[.35,.3,.12,.25]};
    const intro = {current:{v:0,reveal:1}};
    const scrollState = {velocity:0};
    const reduced = false;
    const off = document.createElement("canvas");
    const octx = off.getContext("2d")!;
    let W = 0, H = 0, dpr = 1, raf = 0, t = 0, visible = true;
    const mouse = { x: 0.5, y: 0.5, vx: 0, vy: 0, sx: 0, sy: 0, px: 0.5, py: 0.5 };
    let glitchBands: { y: number; h: number; dx: number; life: number }[] = [];
    const tints = new Map<string, HTMLCanvasElement>();
    let buildVersion = 0;

    const build = () => {
      const r = c.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = c.width = Math.round(r.width * dpr);
      H = c.height = Math.round(r.height * dpr);
      off.width = W; off.height = H;
      octx.clearRect(0, 0, W, H);
      const lines = ["LÊ QUỐC", "KHÁNH"];
      const setFont = (s: number) => {
        octx.font = `800 ${s}px "Bricolage Grotesque Variable"`;
        (octx as any).fontStretch = "condensed";
      };
      // fit: each line fills the width, total height fits viewport
      setFont(100);
      const m0 = octx.measureText("KHÁNH").width;
      let size = (W * 0.94) / m0 * 100;
      const maxH = H * (W < 800 * dpr ? 0.36 : 0.43);
      size = Math.min(size, maxH);
      setFont(size);
      // refit using real glyph bounds (measureText.width can disagree with condensed rendering)
      const bw = (s: string) => { const m = octx.measureText(s); return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight); };
      const realW = Math.max(bw(lines[0]), bw(lines[1]));
      const mobile = W < 800 * dpr;
      const maxW = W * (mobile ? 0.78 : 0.9);
      if (realW > maxW) { size *= maxW / realW; setFont(size); }
      octx.fillStyle = "#efe9dd";
      octx.textBaseline = "alphabetic";
      const lh = size * 0.86;
      const total = lh * 2;
      const top = (H - total) / 2 + size * 0.74 - H * (mobile ? 0.14 : 0.02);
      const w1 = bw(lines[0]);
      const w2 = bw(lines[1]);
      const pad = (W - Math.max(w1, w2)) / 2;
      octx.fillText(lines[0], pad, top);
      octx.fillText(lines[1], W - pad - w2, top + lh);
      buildVersion++;
    };

    const drawPass = (offsets: Float32Array, sliceH: number, mul: number, shift: number) => {
      for (let i = 0, y = 0; y < H; i++, y += sliceH) {
        const dx = offsets[i] * mul + shift;
        ctx.drawImage(off, 0, y, W, sliceH, dx, y, W, sliceH + 1);
      }
    };

    const loop = () => {
      if (!visible || !W) return;
      t += 1 / 60;
      const [fWave, fChroma, fGlitch, fGhost] = faders.current;
      const iv = intro.current.v;
      // smoothed mouse velocity
      mouse.vx = mouse.x - mouse.px; mouse.vy = mouse.y - mouse.py;
      mouse.px = mouse.x; mouse.py = mouse.y;
      mouse.sx += (mouse.vx - mouse.sx) * 0.12;
      mouse.sy += (mouse.vy - mouse.sy) * 0.12;
      const sv = Math.min(Math.abs(scrollState.velocity) / 40, 1);
      const energy = Math.min(Math.hypot(mouse.sx, mouse.sy) * 30, 1);

      // ghost trail = partially clear
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(13,13,12,${1 - fGhost * 0.85})`;
      ctx.fillRect(0, 0, W, H);

      const sliceH = Math.max(2, Math.round(3 * dpr));
      const n = Math.ceil(H / sliceH);
      const offsets = new Float32Array(n);
      const amp = (fWave * 60 + iv * 600 + sv * 120) * dpr * (reduced ? 0.2 : 1);
      const my = mouse.y * H;
      const sigma = H * 0.09;
      // spawn glitch bands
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
      ctx.globalAlpha = intro.current.reveal;
      ctx.globalCompositeOperation = "lighter";
      ctx.filter = "none";
      // colour passes (tinted by drawing on a temp layer would be cleaner — instead we use pre-tinted copies)
      drawTinted("#ff3d8b", 1.25, -ch);
      drawTinted("#5b6bff", 0.8, ch * 0.6);
      drawTinted("#c8ff2e", 1.1, ch);
      ctx.globalCompositeOperation = "source-over";
      drawPass(offsets, sliceH, 1, 0);
      ctx.globalAlpha = 1;

      function drawTinted(color: string, mul: number, shift: number) {
        let tc = tints.get(color);
        if (!tc || tc.width !== W || tc.height !== H || tc.dataset.v !== String(buildVersion)) {
          tc = tc || document.createElement("canvas");
          tc.width = W; tc.height = H; tc.dataset.v = String(buildVersion);
          const x = tc.getContext("2d")!;
          x.clearRect(0, 0, W, H);
          x.drawImage(off, 0, 0);
          x.globalCompositeOperation = "source-in";
          x.fillStyle = color; x.fillRect(0, 0, W, H);
          tints.set(color, tc);
        }
        const src = tc;
        for (let i = 0, y = 0; y < H; i++, y += sliceH) {
          ctx.drawImage(src, 0, y, W, sliceH, offsets[i] * mul + shift, y, W, sliceH + 1);
        }
      }
    };
    return {build, draw: loop, move: (x: number,y: number) => {mouse.x=x;mouse.y=y}, faders:faders.current, intro:intro.current, scrollState};
}
