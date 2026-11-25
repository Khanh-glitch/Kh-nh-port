import { useEffect, useRef, useState } from "react";
import { engine } from "../lib/audio";
import { gsap, reduced } from "../lib/scroll";

const LINES = ["HÃY TẠO", "TIẾNG ỒN", "CÙNG NHAU"];
const COLORS = ["#c8ff2e", "#ff5a1f", "#5b6bff", "#ff3d8b"];

export default function Outro() {
  const root = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  // letters repel from the cursor with spring physics
  useEffect(() => {
    const chars = [...root.current!.querySelectorAll<HTMLSpanElement>(".o-ch")];
    const st = chars.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    let mx = -9999, my = -9999, raf = 0, vis = false, dirty = true;
    let centers: { x: number; y: number }[] = [];
    const wake = () => { if (vis && !reduced && !raf) raf = requestAnimationFrame(loop); };
    const mv = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; wake(); };
    const geometryChanged = () => { dirty = true; wake(); };
    const loop = () => {
      raf = 0;
      if (!vis || reduced) return;
      // Measure only after scroll/resize, not once per letter on every frame.
      if (dirty) { centers = chars.map((el, i) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - st[i].x, y: r.top + r.height / 2 - st[i].y }; }); dirty = false; }
      let moving = false;
      chars.forEach((el, i) => {
        const s = st[i], center = centers[i];
        const dx = center.x + s.x - mx, dy = center.y + s.y - my, d = Math.hypot(dx, dy);
        let fx = -s.x * 0.06, fy = -s.y * 0.06;
        if (d < 180 && d > .01) { const f = (1 - d / 180) * 9; fx += (dx / d) * f; fy += (dy / d) * f; }
        s.vx = (s.vx + fx) * 0.82; s.vy = (s.vy + fy) * 0.82;
        s.x += s.vx; s.y += s.vy;
        if (Math.abs(s.vx) + Math.abs(s.vy) > .01) moving = true;
        el.style.transform = `translate(${s.x}px,${s.y}px) rotate(${s.x * 0.3}deg)`;
        el.style.color = Math.hypot(s.x, s.y) > 12 ? COLORS[i % 4] : "";
      });
      if (moving) wake();
    };
    addEventListener("pointermove", mv);
    addEventListener("scroll", geometryChanged, { passive: true });
    addEventListener("resize", geometryChanged);
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; dirty = true; if (vis) wake(); else { cancelAnimationFrame(raf); raf = 0; } });
    io.observe(root.current!);
    const ctx = gsap.context(() => {
      gsap.from(".o-line", { yPercent: 100, opacity: 0, stagger: 0.12, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".o-big", start: "top 80%" } });
    }, root);
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", mv); removeEventListener("scroll", geometryChanged); removeEventListener("resize", geometryChanged); io.disconnect(); ctx.revert(); };
  }, []);

  const copy = async () => {
    try { await navigator.clipboard.writeText("mencan308@gmail.com"); setCopyError(false); setCopied(true); engine.blip(880, 0.04); setTimeout(() => setCopied(false), 2200); } catch { setCopied(false); setCopyError(true); }
  };

  return (
    <section ref={root} id="contact" className="relative overflow-hidden bg-ink px-4 pb-32 pt-28 md:px-10">
      <div className="mono mb-8 flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-paper/75"><span className="h-px w-10 bg-paper/40" /> Kết sóng · Liên hệ</div>
      <h2 className="o-big narrow select-none text-[17vw] font-extrabold uppercase leading-[0.84] tracking-tighter md:text-[13.5vw]">
        {LINES.map((l, li) => (
          <div key={l} className={`o-line ${li === 1 ? "text-right" : ""}`}>
            {l.split("").map((ch, i) => <span key={i} className="o-ch inline-block">{ch === " " ? "\u00a0" : ch}</span>)}
          </div>
        ))}
      </h2>

      <div className="mt-16 grid items-end gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <button onClick={copy} data-cursor={copied ? "Đã chép!" : "Sao chép"} className="group relative block text-left">
            <span className="mono block text-[11px] uppercase tracking-widest text-paper/75">{copied ? "✓ Đã sao chép vào bộ nhớ tạm" : copyError ? "Không sao chép được · hãy mở ứng dụng email bên dưới" : "Bấm để sao chép email"}</span>
            <span className="serif mt-2 block break-all text-3xl text-paper transition-colors group-hover:text-c1 md:text-6xl">mencan308@gmail.com</span>
            <span className="mt-2 block h-[2px] w-full origin-left scale-x-0 bg-c1 transition-transform duration-500 group-hover:scale-x-100" />
          </button>
          <a href="mailto:mencan308@gmail.com" className="mt-4 inline-flex min-h-11 items-center text-base font-bold text-c1 underline underline-offset-4">Mở ứng dụng email ↗</a>
        </div>
        <div className="mono grid grid-cols-2 gap-4 text-[11px] uppercase text-paper/75 md:col-span-5">
          {[["GitHub", "https://github.com/Khanh-glitch"], ["APEX CHAOS", "https://apex-chaos.pages.dev/"], ["TikTok", "https://www.tiktok.com/@quequaquao"], ["Spotify", "https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12"]].map(([s, url], i) => (
            <a key={s} href={url} target="_blank" rel="noreferrer" data-cursor="Mở" className="group flex items-center justify-between border-b border-paper/15 pb-2 hover:text-paper">
              <span>{s}</span><span className="transition-transform group-hover:-rotate-45" style={{ color: COLORS[i] }}>→</span>
            </a>
          ))}
        </div>
      </div>

      <footer className="mt-28 border-t border-paper/15 pt-8">
        <p className="text-sm text-paper/75">© 2026 Lê Quốc Khánh · Kịch bản sự kiện và timeline video là mô phỏng. Heroes Assemble là bản xem trước 1v1.</p>
        <div aria-hidden="true" className="mt-16 overflow-hidden whitespace-nowrap border-y border-paper/15 py-3">
          <div className="marquee narrow text-5xl font-extrabold uppercase text-paper/60 md:text-7xl">
            {Array.from({ length: 2 }).map((_, k) => (
              <span key={k} className="pr-8">Âm nhạc ✦ Sự kiện ✦ Trò chơi ✦ Video ✦ Âm nhạc ✦ Sự kiện ✦ Trò chơi ✦ Video ✦&nbsp;</span>
            ))}
          </div>
        </div>
      </footer>
    </section>
  );
}
