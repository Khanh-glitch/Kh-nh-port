/** Original Đèn Lồng prototype renderer, shared between React and the future
 * CanvasTexture. The host supplies input, frame timing, sound and shake. */
const GW = 320, GH = 180;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
type Ent = { x: number; y: number; w: number; h: number; kind: "orb" | "crow" | "branch"; vy?: number; dead?: boolean; ph: number };
export type GameState = { state: "ready" | "play" | "over"; score: number; best: number };
export type GameFrame = { held: boolean; dev: boolean; params: { gravity: number; lift: number; speed: number } };
export function createGameRenderer(c: HTMLCanvasElement, onState: (state: GameState) => void, blip: (frequency: number, volume: number) => void, onShake: (x: number, y: number) => void = () => {}) {
    const context = c.getContext("2d");
    if (!context) throw new Error("Game canvas 2D context unavailable");
    const ctx: CanvasRenderingContext2D = context;
    c.width = GW; c.height = GH;
    let frame = 0;
    let state: "ready" | "play" | "over" = "ready";
    let best = 0;
    const pl = { x: 64, y: 90, vy: 0, light: 1, trail: [] as { x: number; y: number }[] };
    let ents: Ent[] = [], score = 0, dist = 0, combo = 0, shake = 0;
    const particles: { x: number; y: number; vx: number; vy: number; l: number; c: string }[] = [];
    const stars = Array.from({ length: 50 }, () => ({ x: Math.random() * GW, y: Math.random() * GH * 0.6, s: Math.random() }));
    const diff = () => Math.min(1, dist / 4000);
    const history: number[] = [];

    const reset = () => {
      pl.y = 90; pl.vy = 0; pl.light = 1; pl.trail = []; ents = []; score = 0; dist = 0; combo = 0; history.length = 0;
    };
    const start = () => { reset(); state = "play"; onState({ state, score: 0, best }); blip(523, 0.04); };
    const over = () => {
      state = "over"; best = Math.max(best, score); shake = 10;
      onState({ state, score, best }); blip(110, 0.08);
    };
    const burst = (x: number, y: number, col: string, n = 14) => {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = Math.random() * 1.8 + 0.4; particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 30 + Math.random() * 20, c: col }); }
    };

    const spawn = () => {
      const d = diff();
      const r = Math.random();
      if (r < 0.5) ents.push({ x: GW + 10, y: 25 + Math.random() * 120, w: 8, h: 8, kind: "orb", ph: Math.random() * 6 });
      else if (r < 0.8) ents.push({ x: GW + 10, y: 20 + Math.random() * 130, w: 14, h: 8, kind: "crow", vy: (Math.random() - 0.5) * (0.3 + d), ph: Math.random() * 6 });
      else { const top = Math.random() < 0.5; const h = 40 + Math.random() * 40 * (0.6 + d); ents.push({ x: GW + 10, y: top ? 0 : GH - h, w: 10, h, kind: "branch", ph: 0 }); }
    };

    const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    const drawLantern = (x: number, y: number, glow: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 26 * glow + 6);
      g.addColorStop(0, "rgba(255,190,90,.55)"); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.fillRect(x - 40, y - 40, 80, 80);
      ctx.fillStyle = "#7a1f12"; ctx.fillRect(x - 4, y - 7, 8, 2); ctx.fillRect(x - 4, y + 6, 8, 2);
      ctx.fillStyle = "#ff5a1f"; ctx.fillRect(x - 5, y - 5, 10, 11);
      ctx.fillStyle = "#ffcf6b"; ctx.fillRect(x - 2, y - 3, 4, 7);
      ctx.fillStyle = "#efe9dd"; ctx.fillRect(x - 1, y + 8, 1, 3 + (frame >> 3) % 2);
    };

    const step = ({ held, params, dev }: GameFrame) => {
      frame++;
      const P = params, d = diff();
      const speed = P.speed * (1 + d * 1.4);
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, GH);
      sky.addColorStop(0, "#0b0f2e"); sky.addColorStop(1, "#2a1846");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, GW, GH);
      stars.forEach((s) => { s.x -= s.s * 0.15 * (state === "play" ? speed : 0.4); if (s.x < 0) s.x = GW; ctx.fillStyle = `rgba(239,233,221,${0.3 + s.s * 0.6})`; ctx.fillRect(s.x | 0, s.y | 0, 1, 1); });
      // mountains parallax
      const layers = [["#1c1640", 0.2, 120, 22], ["#120f2b", 0.45, 140, 14], ["#0a0a1c", 0.9, 158, 9]] as const;
      layers.forEach(([col, sp, base, amp]) => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, GH);
        for (let x = 0; x <= GW; x += 4) { const wx = x + dist * sp; ctx.lineTo(x, base - Math.abs(Math.sin(wx * 0.013) * amp) - Math.sin(wx * 0.041) * amp * 0.4); }
        ctx.lineTo(GW, GH); ctx.fill();
      });
      // river shimmer
      ctx.fillStyle = "#0a0a1c"; ctx.fillRect(0, 166, GW, 14);
      for (let i = 0; i < 18; i++) { ctx.fillStyle = "rgba(255,190,90,.25)"; ctx.fillRect(((i * 37 - dist * 1.2) % GW + GW) % GW, 170 + (i % 3) * 3, 6, 1); }

      if (state === "play") {
        dist += speed;
        pl.vy += held ? -P.lift : P.gravity;
        pl.vy = Math.max(-3, Math.min(3, pl.vy)) * 0.985;
        pl.y += pl.vy;
        pl.light -= 0.0011 + d * 0.001;
        if (pl.y < 6 || pl.y > GH - 18 || pl.light <= 0) over();
        const rate = 46 - d * 22;
        if (frame % Math.round(rate) === 0) spawn();
        if (frame % 10 === 0) { history.push(d); if (history.length > 60) history.shift(); }
      } else if (state === "ready") {
        pl.y = 90 + Math.sin(frame / 20) * 8;
      }
      pl.trail.push({ x: pl.x, y: pl.y }); if (pl.trail.length > 18) pl.trail.shift();
      pl.trail.forEach((p, i) => { ctx.fillStyle = `rgba(255,140,60,${i / 40})`; ctx.fillRect(p.x - (pl.trail.length - i) * speed * 1.2, p.y + 8, 2, 2); });

      const pbox = { x: pl.x - 5, y: pl.y - 6, w: 10, h: 13 };
      ents.forEach((e) => {
        if (state === "play") e.x -= speed * (e.kind === "crow" ? 1.35 : 1);
        e.ph += 0.15;
        if (e.kind === "orb") {
          const yy = e.y + Math.sin(e.ph) * 3;
          ctx.fillStyle = "rgba(200,255,46,.25)"; ctx.fillRect(e.x - 3, yy - 3, 14, 14);
          ctx.fillStyle = "#c8ff2e"; ctx.fillRect(e.x, yy, 8, 8);
          ctx.fillStyle = "#fff"; ctx.fillRect(e.x + 2, yy + 2, 2, 2);
          if (state === "play" && hit(pbox, { x: e.x, y: yy, w: 8, h: 8 })) {
            e.dead = true; score++; combo++; pl.light = Math.min(1, pl.light + 0.22);
            burst(e.x + 4, yy + 4, "#c8ff2e");
            blip(261.6 * Math.pow(2, PENTA[combo % PENTA.length] / 12), 0.05);
            onState({ state, score, best });
          }
        } else if (e.kind === "crow") {
          e.y += e.vy!; if (e.y < 10 || e.y > 150) e.vy! *= -1;
          const wing = Math.sin(e.ph * 2) > 0 ? -3 : 2;
          ctx.fillStyle = "#efe9dd"; ctx.fillRect(e.x + 3, e.y + 3, 9, 3); ctx.fillRect(e.x, e.y + 4, 3, 1);
          ctx.fillRect(e.x + 5, e.y + 3 + wing, 4, 2);
          ctx.fillStyle = "#ff3d8b"; ctx.fillRect(e.x + 1, e.y + 3, 1, 1);
          if (state === "play" && hit(pbox, e)) { burst(pl.x, pl.y, "#ff5a1f", 30); over(); }
        } else {
          ctx.fillStyle = "#3a2a4a"; ctx.fillRect(e.x, e.y, e.w, e.h);
          ctx.fillStyle = "#5b6bff";
          for (let k = 0; k < e.h; k += 7) { ctx.fillRect(e.x - 3, e.y + k, 3, 1); ctx.fillRect(e.x + e.w, e.y + k + 3, 3, 1); }
          if (state === "play" && hit(pbox, e)) { burst(pl.x, pl.y, "#ff5a1f", 30); over(); }
        }
      });
      ents = ents.filter((e) => !e.dead && e.x > -30);
      if (state === "play" && frame % 120 === 0) combo = Math.max(0, combo - 1);

      particles.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.l--; ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, p.l / 50); ctx.fillRect(p.x | 0, p.y | 0, 2, 2); });
      ctx.globalAlpha = 1;
      for (let i = particles.length - 1; i >= 0; i--) if (particles[i].l <= 0) particles.splice(i, 1);

      if (state !== "over") drawLantern(pl.x, pl.y, pl.light);

      // HUD
      ctx.fillStyle = "rgba(239,233,221,.2)"; ctx.fillRect(8, 8, 60, 4);
      ctx.fillStyle = pl.light < 0.25 && frame % 20 < 10 ? "#ff3d8b" : "#ffcf6b"; ctx.fillRect(8, 8, 60 * Math.max(0, pl.light), 4);
      ctx.fillStyle = "#efe9dd"; ctx.font = "8px monospace"; ctx.fillText(`ÁNH SÁNG`, 8, 22); ctx.fillText(`${String(score).padStart(3, "0")}`, GW - 26, 14);

      // DEV VIEW overlay
      if (dev) {
        ctx.strokeStyle = "#c8ff2e"; ctx.lineWidth = 1;
        ctx.strokeRect(pbox.x + 0.5, pbox.y + 0.5, pbox.w, pbox.h);
        ctx.strokeStyle = "#ff3d8b";
        ents.forEach((e) => { ctx.strokeRect(e.x + 0.5, (e.kind === "orb" ? e.y + Math.sin(e.ph) * 3 : e.y) + 0.5, e.w, e.h); });
        ctx.strokeStyle = "#5b6bff"; ctx.beginPath(); ctx.moveTo(pl.x, pl.y); ctx.lineTo(pl.x + speed * 10, pl.y + pl.vy * 10); ctx.stroke();
        ctx.setLineDash([2, 2]); ctx.strokeStyle = "rgba(239,233,221,.4)";
        ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(GW, 6); ctx.moveTo(0, GH - 18); ctx.lineTo(GW, GH - 18); ctx.stroke(); ctx.setLineDash([]);
        // difficulty curve graph
        ctx.fillStyle = "rgba(13,13,12,.75)"; ctx.fillRect(GW - 92, GH - 50, 86, 44);
        ctx.strokeStyle = "#c8ff2e"; ctx.beginPath();
        history.forEach((h, i) => { const x = GW - 88 + i * 1.3, y = GH - 12 - h * 30; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.stroke();
        ctx.fillStyle = "#efe9dd"; ctx.font = "6px monospace";
        ctx.fillText(`độ khó ${(d * 100) | 0}%`, GW - 88, GH - 42);
        ctx.fillText(`vy ${pl.vy.toFixed(2)}  ent ${ents.length}  spd ${speed.toFixed(2)}`, 8, GH - 6);
      }
      if (shake > 0) { onShake((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; if (shake < 0.3) { shake = 0; onShake(0, 0); } }
    };
    return { start, step, getState: () => ({state, score, best}) };
}
