import { useEffect, useRef, useState } from "react";
import { CH } from "../data";
import { ScrollTrigger, scrollToId } from "../lib/scroll";

// Floating "channel strip" — shows which frequency is on air.
export default function ChannelNav() {
  const [active, setActive] = useState(-1);
  const [prog, setProg] = useState(0);
  const [floating, setFloating] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);

  // The strip starts in the document after the opening artwork. It docks at
  // the bottom only when the user has scrolled far enough to reach it.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!slot.current || !nav.current) return;
      const bottomGap = matchMedia("(min-width: 768px)").matches ? 24 : 8;
      setFloating(slot.current.getBoundingClientRect().top <= innerHeight - nav.current.offsetHeight - bottomGap);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    if (slot.current) observer.observe(slot.current);
    if (nav.current) observer.observe(nav.current);
    schedule();
    return () => { window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); observer.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => {
    const st = CH.map((c, i) =>
      ScrollTrigger.create({
        trigger: `#${c.id}`, start: "top 55%", end: "bottom 55%",
        onToggle: (s) => s.isActive ? setActive(i) : setActive((a) => (a === i ? -1 : a)),
      })
    );
    const p = ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => setProg(s.progress) });
    return () => { st.forEach((s) => s.kill()); p.kill(); };
  }, []);

  return (
    <div ref={slot} className="channel-nav-slot">
    <nav ref={nav} aria-label="Chuyển mục" data-floating={floating} className={`${floating ? "fixed bottom-2 left-1/2 -translate-x-1/2 md:bottom-6" : "relative mx-auto"} z-[80] w-fit rounded-xl border border-paper/25 bg-ink/95 px-2 py-2 shadow-lg md:px-3`}>
      <div className="flex items-end gap-1 md:gap-2">
        {CH.map((c, i) => (
          <button
            key={c.id}
            data-cursor="Chuyển kênh"
            aria-label={`Đến ${c.vi}`}
            aria-current={active === i ? "location" : undefined}
            onClick={() => scrollToId(c.id)}
            className="group flex min-h-11 flex-col items-center justify-center gap-1 px-1 md:px-2"
          >
            <span className={`mono whitespace-nowrap text-[10px] uppercase tracking-normal transition-opacity md:text-xs md:tracking-widest ${active === i ? "opacity-100" : "opacity-80 group-hover:opacity-100"}`} style={{ color: "#fff" }}>
              <span>{c.vi}</span>
            </span>
            <span className="block h-[3px] w-11 bg-white/30 md:w-20">
              <span className="block h-full bg-white transition-all duration-500" style={{ width: active === i ? "100%" : active > i ? "100%" : "0%", opacity: active === i ? 1 : 0.6 }} />
            </span>
          </button>
        ))}
      </div>
      <div className="mono mt-1 text-center text-[9px] text-white/60 tabular-nums">{(prog * 100).toFixed(0).padStart(3, "0")}%</div>
    </nav>
    </div>
  );
}
