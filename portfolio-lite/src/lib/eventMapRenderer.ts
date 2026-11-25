/** Original event-map simulation, separated from React for CanvasTexture use. */
export type MapCue = { t: number; time: string; zone: number; crowd: number; db: number };
// zone anchors in normalised map space
const Z = [
  { x: 0.1, y: 0.86, r: 0.06 }, // gate
  { x: 0.3, y: 0.32, r: 0.14 }, // main stage floor
  { x: 0.7, y: 0.52, r: 0.1 }, // riverside (drones)
  { x: 0.5, y: 0.8, r: 0.07 }, // bar
  { x: 0.64, y: 0.2, r: 0.08 }, // underground stage
  { x: 1.1, y: 1.05, r: 0.05 }, // exit (off-map)
];
const N = 720;

const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };
const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

export function createEventMapRenderer(c: HTMLCanvasElement, CUES: readonly MapCue[]) {
    const context = c.getContext("2d");
    if (!context) throw new Error("Event map canvas 2D context unavailable");
    const ctx: CanvasRenderingContext2D = context;
    let W = 0, H = 0, dpr = 1, t = 0;
    const P = Array.from({ length: N }, (_, i) => ({
      x: -0.1 - Math.random() * 0.2, y: 0.9 + Math.random() * 0.1, vx: 0, vy: 0,
      ox: (Math.random() + Math.random() - 1), oy: (Math.random() + Math.random() - 1), seed: Math.random(), i,
    }));
    const drones = Array.from({ length: 300 }, (_, i) => ({ x: 0.9 + Math.random() * 0.1, y: Math.random(), a: i / 300 }));
    const resize = (width: number, height: number, ratio: number) => { dpr = ratio; W = c.width = width * dpr; H = c.height = height * dpr; };
    const draw = (p: number) => {
      if (!W || !H) return null;
      t += 1 / 60;
      // interpolate between cues
      let i0 = 0; CUES.forEach((cu, i) => { if (p >= cu.t) i0 = i; });
      const a = CUES[i0], b = CUES[Math.min(i0 + 1, CUES.length - 1)];
      const k = b === a ? 0 : Math.min(1, (p - a.t) / (b.t - a.t));
      const crowd = a.crowd + (b.crowd - a.crowd) * k;
      const db = a.db + (b.db - a.db) * k;
      const mins = toMin(a.time) + (toMin(b.time) - toMin(a.time)) * k;
      const stats = { clock: fmt(mins), people: Math.round(crowd * 6000).toLocaleString("vi-VN"), db: Math.round(db + Math.sin(t * 9) * (db > 90 ? 1.5 : 0.4)).toString(), progress: p };

      const m = Math.min(W, H);
      const X = (v: number) => v * W, Y = (v: number) => v * H;
      ctx.fillStyle = "#0d0d0c"; ctx.fillRect(0, 0, W, H);
      // grid
      ctx.strokeStyle = "rgba(239,233,221,.06)"; ctx.lineWidth = 1;
      for (let gx = 0; gx < 1; gx += 0.05) { ctx.beginPath(); ctx.moveTo(X(gx), 0); ctx.lineTo(X(gx), H); ctx.stroke(); }
      for (let gy = 0; gy < 1; gy += 0.05 * (W / H)) { ctx.beginPath(); ctx.moveTo(0, Y(gy)); ctx.lineTo(W, Y(gy)); ctx.stroke(); }
      // river
      ctx.fillStyle = "#13204a"; ctx.beginPath(); ctx.moveTo(X(0.84), 0);
      for (let yy = 0; yy <= 1.01; yy += 0.05) ctx.lineTo(X(0.82 + Math.sin(yy * 5) * 0.03), Y(yy));
      ctx.lineTo(W, H); ctx.lineTo(W, 0); ctx.fill();
      ctx.strokeStyle = "rgba(91,107,255,.5)";
      for (let w = 0; w < 6; w++) { ctx.beginPath(); for (let yy = 0; yy <= 1; yy += 0.02) { const xx = 0.88 + w * 0.02 + Math.sin(yy * 20 + t * 2 + w) * 0.004; yy === 0 ? ctx.moveTo(X(xx), Y(yy)) : ctx.lineTo(X(xx), Y(yy)); } ctx.stroke(); }
      // bridge
      ctx.fillStyle = "rgba(239,233,221,.18)"; ctx.fillRect(X(0.8), Y(0.62), W * 0.2, H * 0.035);
      // structures
      const label = (s: string, x: number, y: number, col = "rgba(239,233,221,.55)") => { ctx.fillStyle = col; ctx.font = `${10 * dpr}px "JetBrains Mono Variable"`; ctx.fillText(s, X(x), Y(y)); };
      const active = CUES[i0].zone;
      ctx.fillStyle = active === 1 ? "#ff5a1f" : "rgba(239,233,221,.25)"; ctx.fillRect(X(0.14), Y(0.05), W * 0.32, H * 0.06);
      label("SÂN KHẤU CHÍNH", 0.15, 0.04);
      ctx.fillStyle = active === 4 ? "#ff5a1f" : "rgba(239,233,221,.2)"; ctx.fillRect(X(0.56), Y(0.06), W * 0.16, H * 0.04);
      label("HẦM NGẦM", 0.56, 0.045);
      ctx.strokeStyle = "rgba(239,233,221,.3)"; ctx.strokeRect(X(0.42), Y(0.84), W * 0.16, H * 0.06); label("BAR / ẨM THỰC", 0.42, 0.83);
      label("CỔNG ▸", 0.03, 0.8); label("SÔNG HÀN", 0.86, 0.1, "rgba(91,107,255,.9)");
      // beams
      if (db > 88 && (active === 1 || active === 4)) {
        const sx = active === 1 ? [0.18, 0.26, 0.34, 0.42] : [0.6, 0.68];
        ctx.globalCompositeOperation = "lighter";
        sx.forEach((bx, j) => {
          const ang = Math.PI / 2 + Math.sin(t * 1.7 + j * 1.3) * 0.7;
          const g = ctx.createLinearGradient(X(bx), Y(0.1), X(bx) + Math.cos(ang) * m * 0.6, Y(0.1) + Math.sin(ang) * m * 0.6);
          g.addColorStop(0, "rgba(255,90,31,.55)"); g.addColorStop(1, "rgba(255,90,31,0)");
          ctx.strokeStyle = g; ctx.lineWidth = 10 * dpr;
          ctx.beginPath(); ctx.moveTo(X(bx), Y(active === 1 ? 0.11 : 0.1)); ctx.lineTo(X(bx) + Math.cos(ang) * m * 0.6, Y(0.1) + Math.sin(ang) * m * 0.6); ctx.stroke();
        });
        ctx.globalCompositeOperation = "source-over";
      }
      // drones: form a river-map curve during drone cue
      const droneOn = Math.max(0, 1 - Math.abs(p - 0.6) / 0.12);
      if (droneOn > 0) {
        drones.forEach((d) => {
          const tx = 0.6 + Math.sin(d.a * Math.PI * 4 + t * 0.6) * 0.12 + Math.cos(d.a * 20) * 0.01;
          const ty = 0.15 + d.a * 0.7;
          d.x += (tx - d.x) * 0.04; d.y += (ty - d.y) * 0.04;
          ctx.fillStyle = `rgba(200,255,46,${droneOn * (0.6 + Math.sin(t * 6 + d.a * 30) * 0.4)})`;
          ctx.fillRect(X(d.x), Y(d.y), 2.5 * dpr, 2.5 * dpr);
        });
      }
      // crowd
      const activeCount = Math.floor(crowd * N);
      const zone = Z[active];
      for (const q of P) {
        let tz = Z[0], spread = 1;
        const inside = q.i < activeCount || active === 5;
        if (!inside) { tz = { x: -0.15, y: 0.9, r: 0.05 }; }
        else if (active === 5) tz = Z[5];
        else if (active === 0) tz = q.seed < 0.5 ? Z[0] : q.seed < 0.8 ? Z[3] : Z[1];
        else if (q.seed < 0.72) tz = zone;
        else if (q.seed < 0.88) tz = Z[3];
        else { tz = Z[1]; spread = 1.8; }
        const tx = tz.x + q.ox * tz.r * spread * (H / W);
        const ty = tz.y + q.oy * tz.r * spread;
        q.vx += (tx - q.x) * 0.0018 + (Math.random() - 0.5) * 0.0004;
        q.vy += (ty - q.y) * 0.0018 + (Math.random() - 0.5) * 0.0004;
        q.vx *= 0.9; q.vy *= 0.9; q.x += q.vx; q.y += q.vy;
        const dance = db > 90 && tz === zone ? Math.abs(Math.sin(t * (db / 9) + q.seed * 6)) * 3 * dpr : 0;
        const sp = Math.hypot(q.vx, q.vy) * 900;
        ctx.fillStyle = tz === zone && active !== 0 ? (q.seed < 0.05 ? "#c8ff2e" : "#ff5a1f") : "#efe9dd";
        ctx.globalAlpha = 0.85;
        ctx.fillRect(X(q.x), Y(q.y) - dance, (2 + Math.min(sp, 3)) * dpr, 2 * dpr);
      }
      ctx.globalAlpha = 1;
      return stats;
    };
    return { resize, draw };
}
