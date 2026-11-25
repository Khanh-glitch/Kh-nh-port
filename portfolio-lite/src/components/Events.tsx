import { useEffect, useRef, useState } from "react";
import { CUES, EVENTS } from "../data";
import { gsap, ScrollTrigger } from "../lib/scroll";
import { SectionHead } from "./Music";
import { createEventMapRenderer } from "../lib/eventMapRenderer";

export default function Events() {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const prog = useRef(0);
  const rClock = useRef<HTMLSpanElement>(null);
  const rPpl = useRef<HTMLSpanElement>(null);
  const rDb = useRef<HTMLSpanElement>(null);
  const rBar = useRef<HTMLDivElement>(null);
  const [cue, setCue] = useState(0);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: pin.current, start: "top top", end: "+=360%", pin: true, scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (s) => {
            prog.current = s.progress;
            let ci = 0; CUES.forEach((c, i) => { if (s.progress >= c.t - 0.02) ci = i; });
            setCue(ci);
          },
        },
      });
      tl.to(track.current, { x: () => -(track.current!.scrollWidth - track.current!.parentElement!.clientWidth), ease: "none" });
      gsap.to(".ev-clip", { backgroundPosition: "50% 100%", ease: "none", scrollTrigger: { trigger: ".ev-clip", start: "top bottom", end: "bottom top", scrub: true } });
    }, root);
    return () => ctx.revert();
  }, []);

  // Same map renderer can be driven by scroll or a future texture host.
  useEffect(() => {
    const c = cv.current!;
    const map = createEventMapRenderer(c, CUES);
    let raf = 0, vis = false;
    const resize = () => { const r = c.getBoundingClientRect(); map.resize(r.width, r.height, Math.min(devicePixelRatio, 2)); };
    const ro = new ResizeObserver(resize); ro.observe(c);
    const io = new IntersectionObserver(([e]) => (vis = e.isIntersecting)); io.observe(c);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!vis) return;
      const stats = map.draw(prog.current);
      if (!stats) return;
      if (rClock.current) rClock.current.textContent = stats.clock;
      if (rPpl.current) rPpl.current.textContent = stats.people;
      if (rDb.current) rDb.current.textContent = stats.db;
      if (rBar.current) rBar.current.style.width = `${stats.progress * 100}%`;
    };
    loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  useEffect(() => { ScrollTrigger.refresh(); }, []);

  return (
    <section ref={root} id="events" className="relative bg-c2 text-ink">
      <div className="px-4 pb-16 pt-24 md:px-10">
        <SectionHead dark no="02" vi="Sự kiện" en="Live / Backstage" color="#ff5a1f" note="Cuộn để tua một kịch bản sự kiện giả lập — bản đồ và các con số chỉ là mô phỏng, không mô tả sự kiện thực bên dưới." />
      </div>

      <div className="grid gap-4 px-4 pb-16 md:grid-cols-3 md:px-10">
        {EVENTS.map(e => <article key={e.name} className="flex min-h-48 flex-col rounded-xl bg-ink p-6 text-paper transition-transform hover:-translate-y-1">
          <strong className="narrow text-3xl uppercase">{e.name}</strong><span className="mt-3 text-lg text-paper/80">{e.meta}</span><div className="mt-auto flex flex-wrap gap-4 pt-4 font-bold text-c2"><a href={e.url} target="_blank" rel="noopener noreferrer">Đọc về chương trình ↗</a>{e.secondUrl && <a href={e.secondUrl} target="_blank" rel="noopener noreferrer">Báo SGGP ↗</a>}</div>
        </article>)}
      </div>

      <div ref={pin} className="relative flex h-[100svh] flex-col overflow-hidden bg-c2 lg:flex-row">
        {/* map */}
        <div className="relative h-[46%] shrink-0 p-3 md:p-6 lg:h-full lg:w-[48%]">
          <div className="relative h-full w-full overflow-hidden rounded-xl bg-ink shadow-2xl">
            <canvas ref={cv} className="absolute inset-0 h-full w-full" />
            <div className="mono absolute bottom-3 left-3 grid grid-cols-3 gap-px overflow-hidden rounded-md bg-paper/20 text-paper">
              {[["Giờ", rClock, "17:00"], ["Khách", rPpl, "0"], ["dB", rDb, "60"]].map(([l, r, v]) => (
                <div key={l as string} className="bg-ink/90 px-3 py-1.5">
                  <div className="text-[8px] uppercase text-paper/75">{l as string}</div>
                  <span ref={r as React.RefObject<HTMLSpanElement>} className="text-sm tabular-nums md:text-lg">{v as string}</span>
                </div>
              ))}
            </div>
            <div className="mono absolute right-3 top-3 rounded bg-c2 px-2 py-1 text-[9px] uppercase text-ink">Mô phỏng · không phải dữ liệu thật</div>
          </div>
        </div>
        {/* cue track */}
        <div className="relative flex min-w-0 flex-1 flex-col justify-center overflow-hidden">
          <div aria-hidden="true" className="narrow pointer-events-none absolute -top-2 right-4 text-[22vw] font-extrabold leading-none text-ink/70 lg:text-[13vw]">{CUES[cue].time}</div>
          <div ref={track} className="flex w-max gap-4 px-4 md:gap-6 md:px-6">
            {CUES.map((c, i) => (
              <article key={c.time} className={`relative flex w-[78vw] shrink-0 flex-col rounded-xl border-2 border-ink p-5 transition-colors duration-500 sm:w-[46vw] lg:w-[26vw] ${i === cue ? "bg-ink text-c2" : "bg-transparent text-ink"}`}>
                <div className="mono flex justify-between text-[10px] uppercase"><span>Cue {String(i + 1).padStart(2, "0")}</span><span>{i === cue ? "● Đang diễn" : ""}</span></div>
                <div className="narrow mt-3 text-6xl font-extrabold leading-none md:text-7xl">{c.time}</div>
                <h3 className="mt-3 text-2xl font-bold md:text-3xl">{c.title}</h3>
                <p className={`mt-3 text-sm leading-relaxed ${i === cue ? "text-paper/80" : "text-ink/80"}`}>{c.body}</p>
              </article>
            ))}
            <div className="w-[10vw] shrink-0" />
          </div>
          <div className="mx-4 mt-6 h-1 rounded bg-ink/15 md:mx-6"><div ref={rBar} className="h-full rounded bg-ink" /></div>
        </div>
      </div>

      {/* text clip + event index */}
      <div className="px-4 py-24 md:px-10">
        <div className="ev-clip narrow bg-cover text-[26vw] font-extrabold uppercase leading-[0.82] tracking-tighter text-transparent md:text-[19vw]"
          style={{ backgroundImage: "url(./img/event.jpg)", backgroundPosition: "50% 0%", WebkitBackgroundClip: "text", backgroundClip: "text", backgroundSize: "120% auto" }}>
          Hậu<br />trường.
        </div>
        <p className="serif mt-6 max-w-xl text-2xl md:text-4xl">Phía sau sân khấu là những người phối hợp để từng khoảnh khắc diễn ra đúng nhịp.</p>
        <ul className="mt-16 border-t-2 border-ink">
          {EVENTS.map((e) => (
            <li key={e.name} data-cursor="Chi tiết" className="group flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink py-5 transition-[padding] duration-500 hover:pl-4">
              <a href={e.url} target="_blank" rel="noreferrer" className="narrow text-5xl font-extrabold uppercase md:text-7xl">{e.name} ↗</a>
              <span className="mono text-[11px] uppercase">{e.meta} · {e.year}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
