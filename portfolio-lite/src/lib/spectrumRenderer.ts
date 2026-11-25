/** Original radial spectrum; the host owns visibility, RAF and frequency data. */
export function createSpectrumRenderer(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Spectrum canvas 2D context unavailable");
  let W = 0, dpr = 1, rot = 0;
  const resize = (width: number, ratio: number) => { dpr = ratio; W = c.width = c.height = width * dpr; };
  const draw = (tm: number, tr: { hue: string; song: { bpm: number } }, playing: boolean, data: Uint8Array, h: Record<string, number>) => {
    ctx.clearRect(0, 0, W, W);
    const cx = W / 2, R = W * 0.36;
    const N = 120;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const idx = Math.floor((i < N / 2 ? i : N - i) * 1.6) + 2;
      const idle = (Math.sin(tm / 600 + i * 0.3) * 0.5 + 0.5) * 0.06;
      const v = playing ? data[idx] / 255 : idle;
      const len = R * 0.05 + v * R * 0.5 + h.kick * R * 0.06;
      ctx.strokeStyle = i % 2 ? tr.hue : "#c8ff2e";
      ctx.lineWidth = Math.max(1.5, W * 0.004);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R + 6 * dpr), cx + Math.sin(a) * (R + 6 * dpr));
      ctx.lineTo(cx + Math.cos(a) * (R + 6 * dpr + len), cx + Math.sin(a) * (R + 6 * dpr + len));
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(239,233,221,${h.snare * 0.6})`;
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.arc(cx, cx, R * (1.55 - h.snare * 0.1), 0, Math.PI * 2); ctx.stroke();
    for (const k in h) h[k] *= 0.88;
    if (playing) rot += (tr.song.bpm / 60) * 0.03 * 6;
    return `rotate(${rot}deg) scale(${1 + h.kick * 0.02})`;
  };
  return {resize, draw};
}
