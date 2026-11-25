import { useEffect, useMemo, useRef, useState } from "react";
import { SHOTS, VIDEOS } from "../data";
import { gsap } from "../lib/scroll";
import { SectionHead } from "./Music";

const FPS = 24, DUR = 60;
const starts = SHOTS.reduce<number[]>((a, _s, i) => (a.push(i ? a[i - 1] + SHOTS[i - 1].len : 0), a), []);
const tc = (p: number) => {
  const f = Math.floor(p * DUR * FPS);
  const s = Math.floor(f / FPS), fr = f % FPS;
  return `00:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;
};

export default function Video() {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const tl = useRef<HTMLDivElement>(null);
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const imgsLog = useRef<(HTMLImageElement | null)[]>([]);
  const head = useRef<HTMLDivElement>(null);
  const tcEl = useRef<HTMLSpanElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const prog = useRef(0);
  const manual = useRef<number | null>(null);
  const [clip, setClip] = useState(0);
  const [split, setSplit] = useState(0.5);

  const wave = useMemo(() => {
    let d = "M0 50 "; let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i <= 400; i++) {
      const env = 0.35 + 0.65 * Math.abs(Math.sin(i / 26)) * (i % 16 < 2 ? 1 : 0.7);
      const a = rnd() * 46 * env;
      d += `L${i / 4} ${50 - a} L${i / 4 + 0.12} ${50 + a} `;
    }
    return d;
  }, []);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.timeline({
        scrollTrigger: {
          trigger: pin.current, start: "top top", end: "+=300%", pin: true, scrub: true,
          onUpdate: (s) => { prog.current = s.progress; manual.current = null; },
        },
      });
      gsap.from(".v-mon", { clipPath: "inset(30% 30% 30% 30%)", ease: "none", scrollTrigger: { trigger: pin.current, start: "top 90%", end: "top top", scrub: true } });
    }, root);

    let raf = 0, last = -1, lastClip = -1;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const p = manual.current ?? prog.current;
      if (p === last) return;
      last = p;
      let ci = 0; starts.forEach((s, i) => { if (p >= s) ci = i; });
      if (ci !== lastClip) {
        if (lastClip !== -1 && flash.current) gsap.fromTo(flash.current, { opacity: 0.7 }, { opacity: 0, duration: 0.4 });
        lastClip = ci; setClip(ci);
      }
      SHOTS.forEach((s, i) => {
        const local = (p - starts[i]) / s.len;
        // cross-dissolve over 6% of a clip either side of a cut
        let o = local >= 0 && local <= 1 ? 1 : 0;
        if (i > 0 && local < 0.08 && local >= 0) o = local / 0.08;
        const scale = 1.06 + Math.max(0, Math.min(1, local)) * 0.12;
        const tx = (i % 2 ? -1 : 1) * Math.max(0, Math.min(1, local)) * 3;
        for (const el of [imgs.current[i], imgsLog.current[i]]) {
          if (!el) continue;
          el.style.opacity = String(o);
          el.style.transform = `scale(${scale}) translateX(${tx}%)`;
        }
      });
      if (head.current) head.current.style.left = `${p * 100}%`;
      if (tcEl.current) tcEl.current.textContent = tc(p);
    };
    loop();
    return () => { ctx.revert(); cancelAnimationFrame(raf); };
  }, []);

  const scrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = tl.current!; el.setPointerCapture(e.pointerId);
    const set = (x: number) => { const r = el.getBoundingClientRect(); manual.current = Math.min(0.999, Math.max(0, (x - r.left) / r.width)); };
    set(e.clientX);
    const mv = (ev: PointerEvent) => set(ev.clientX);
    const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up);
  };
  const dragSplit = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const mon = e.currentTarget.parentElement!; const handle = e.currentTarget; handle.setPointerCapture(e.pointerId);
    const mv = (ev: PointerEvent) => { const r = mon.getBoundingClientRect(); setSplit(Math.min(0.98, Math.max(0.02, (ev.clientX - r.left) / r.width))); };
    const up = () => { handle.removeEventListener("pointermove", mv); handle.removeEventListener("pointerup", up); };
    handle.addEventListener("pointermove", mv); handle.addEventListener("pointerup", up);
  };

  const v = VIDEOS[clip];
  return (
    <section ref={root} id="video" className="relative bg-ink">
      <div className="px-4 pb-16 pt-24 md:px-10">
        <SectionHead no="04" vi="Video" en="Cut / Editing & color" color="#ff3d8b" note="Timeline và màu sắc bên dưới là mô phỏng tương tác từ ảnh, không phải video gốc. Dựng phim là âm nhạc của hình ảnh: nhịp, khoảng lặng, và điểm cắt. Cuộn để chạy timeline — hoặc kéo trực tiếp đầu phát. Kéo thanh dọc trên màn hình để so sánh LOG và bản đã chỉnh màu." />
      </div>

      <div ref={pin} className="relative flex h-[100svh] flex-col gap-3 overflow-hidden bg-[#121211] p-3 pb-16 md:p-5 md:pb-20">
        <div className="mono flex shrink-0 items-center justify-between text-[10px] uppercase text-paper/75">
          <span><span className="text-c4">●</span> REC · LQK_REEL · DEMO TIMELINE</span>
          <span className="hidden md:inline">Sequence 01 · 24 fps · 2.39:1</span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          {/* program monitor */}
          <div className="v-mon relative min-h-0 flex-1 overflow-hidden rounded-lg bg-black">
            <div className="absolute inset-x-0 top-[9%] bottom-[9%] overflow-hidden">
              {/* graded layer */}
              {SHOTS.map((s, i) => (
                <img loading="lazy" key={s.src} ref={(el) => { imgs.current[i] = el; }} src={s.src} alt={s.project} className="absolute inset-0 h-full w-full object-cover" style={{ opacity: i === 0 ? 1 : 0, filter: "contrast(1.08) saturate(1.15)" }} />
              ))}
              {/* LOG layer clipped */}
              <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split * 100}% 0 0)` }}>
                {SHOTS.map((s, i) => (
                  <img loading="lazy" key={s.src} ref={(el) => { imgsLog.current[i] = el; }} src={s.src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: i === 0 ? 1 : 0, filter: "saturate(.28) contrast(.62) brightness(1.18) sepia(.15)" }} />
                ))}
              </div>
              <div ref={flash} className="pointer-events-none absolute inset-0 bg-white opacity-0" />
            </div>
            {/* split handle */}
            <div onPointerDown={dragSplit} data-cursor="Kéo" className="absolute inset-y-[9%] z-10 w-8 -translate-x-1/2 touch-none" style={{ left: `${split * 100}%` }}>
              <div className="mx-auto h-full w-[2px] bg-paper" />
              <div className="mono absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-ink">◂▸</div>
            </div>
            <div className="mono pointer-events-none absolute left-3 top-[10%] mt-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-paper/80">LOG</div>
            <div className="mono pointer-events-none absolute right-3 top-[10%] mt-2 rounded bg-c4 px-1.5 py-0.5 text-[9px] text-ink">GRADED · Rec.709</div>
            <div className="mono pointer-events-none absolute bottom-[1.5%] left-3 text-[10px] text-paper/70 md:text-xs">{SHOTS[clip].label}</div>
            <div className="mono pointer-events-none absolute bottom-[1.5%] right-3 text-sm tabular-nums text-c4 md:text-lg"><span ref={tcEl}>00:00:00:00</span></div>
            <div className="mono pointer-events-none absolute left-3 top-[1.5%] text-[10px] uppercase text-paper/70">{SHOTS[clip].project}</div>
          </div>

          {/* inspector */}
          <aside className="flex shrink-0 flex-col justify-between gap-2 rounded-lg border border-paper/10 bg-ink p-3 lg:w-[30%] lg:p-5">
            <div>
              <div className="mono text-[10px] uppercase text-paper/75">Clip {clip + 1}/3 · {v.kind}</div>
              <h3 className="narrow mt-1 text-3xl font-extrabold uppercase leading-none text-c4 lg:text-6xl">{v.name}</h3>
              <p className="mt-2 hidden text-sm leading-relaxed text-paper/75 sm:block lg:mt-4">{v.note}</p>
            </div>
            <div className="mono hidden text-[10px] lg:block">
              <div className="mb-1 flex justify-between uppercase text-paper/75"><span>EDL · Danh sách cắt</span><span>In → Out</span></div>
              {SHOTS.map((s, i) => (
                <div key={s.src} className={`flex justify-between border-t border-paper/10 py-1.5 transition-colors ${clip === i ? "text-c4" : "text-paper/75"}`}>
                  <span>{String(i + 1).padStart(3, "0")} {clip === i ? "▶" : " "} {s.label}</span>
                  <span className="tabular-nums">{tc(starts[i])} → {tc(starts[i] + s.len)}</span>
                </div>
              ))}
            </div>
            {v.url && <a href={v.url} target="_blank" rel="noreferrer" className="mono text-c4 underline">Xem dự án gốc ↗</a>}
            <div className="mono hidden grid-cols-2 gap-2 sm:grid">
              {v.stat.map((s) => <div key={s} className="rounded border border-paper/15 px-2 py-2 text-center text-xs text-paper lg:text-sm">{s}</div>)}
            </div>
          </aside>
        </div>

        {/* timeline */}
        <div className="shrink-0 select-none rounded-lg border border-paper/10 bg-ink p-2 md:p-3">
          <div ref={tl} onPointerDown={scrub} data-cursor="Tua" className="relative ml-5 touch-none">
            <div className="mono relative mb-1 h-4 text-[8px] text-paper/75">
              {Array.from({ length: 13 }).map((_, i) => (
                <span key={i} className="absolute top-0 border-l border-paper/20 pl-1" style={{ left: `${(i / 12) * 100}%` }}>{i % 2 === 0 ? `00:${String(i * 5).padStart(2, "0")}` : ""}</span>
              ))}
            </div>
            <Track label="V2">
              {[[0.04, 0.12, "TITLE · China Town"], [0.4, 0.1, "LOWER 3rd"], [0.72, 0.14, "SUPER · Que Quá Quao"]].map(([l, w, t]) => (
                <div key={t as string} className="mono absolute inset-y-0.5 truncate rounded-sm bg-paper/80 px-1 text-[8px] leading-[18px] text-ink md:leading-[22px]" style={{ left: `${(l as number) * 100}%`, width: `${(w as number) * 100}%` }}>{t as string}</div>
              ))}
            </Track>
            <Track label="V1" tall>
              {SHOTS.map((s, i) => (
                <div key={s.src} className={`absolute inset-y-0.5 overflow-hidden rounded-sm border-2 transition-colors ${clip === i ? "border-paper" : "border-transparent"}`} style={{ left: `${starts[i] * 100}%`, width: `calc(${s.len * 100}% - 2px)`, background: s.color }}>
                  <div className="absolute inset-0 flex opacity-70">{Array.from({ length: 6 }).map((_, k) => <img loading="lazy" key={k} src={s.src} alt="" className="h-full flex-1 object-cover" />)}</div>
                  <span className="mono absolute left-1 top-0.5 rounded-sm bg-black/60 px-1 text-[8px] text-paper">{s.project}</span>
                </div>
              ))}
            </Track>
            <Track label="A1" tall>
              <div className="absolute inset-y-0.5 left-0 right-0 overflow-hidden rounded-sm bg-c1/15">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full"><path d={wave} stroke="#c8ff2e" strokeWidth="0.25" fill="none" vectorEffect="non-scaling-stroke" /></svg>
                <span className="mono absolute left-1 top-0.5 text-[8px] text-c1">Âm thanh minh họa — waveform</span>
              </div>
            </Track>
            <Track label="A2">
              {[0.02, 0.18, 0.33, 0.37, 0.52, 0.66, 0.7, 0.88].map((l, i) => (
                <div key={i} className="absolute inset-y-0.5 rounded-sm bg-c3/70" style={{ left: `${l * 100}%`, width: `${3 + (i % 3) * 3}%` }} />
              ))}
            </Track>
            {/* playhead */}
            <div ref={head} className="pointer-events-none absolute -top-1 bottom-0 z-10 w-px bg-c4" style={{ left: 0 }}>
              <div className="absolute -left-[6px] -top-0 h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-c4" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Track({ label, children, tall }: { label: string; children: React.ReactNode; tall?: boolean }) {
  return (
    <div className={`relative w-full border-b border-paper/5 ${tall ? "h-9 md:h-12" : "h-5 md:h-6"}`}>
      {children}
      <span className="mono pointer-events-none absolute -left-0.5 top-1/2 z-[2] -translate-x-full -translate-y-1/2 pr-1 text-[8px] text-paper/75">{label}</span>
    </div>
  );
}
