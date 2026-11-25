import { useEffect, useRef, useState } from "react";
import { CH } from "../data";
import { gsap, reduced, scrollState, scrollToId } from "../lib/scroll";
import { createHeroRenderer } from "../lib/heroRenderer";

const FADER_INFO = ["Sóng", "Lệch màu", "Glitch", "Bóng mờ"];

export default function Hero({ ready }: { ready: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const faders = useRef([0.35, 0.3, 0.12, 0.25]);
  const intro = useRef({ v: 1, reveal: 0 });
  const [fv, setFv] = useState(faders.current.slice());
  const [clock, setClock] = useState("");

  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString("vi-VN", { hour12: false, timeZone: "Asia/Ho_Chi_Minh" }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ready) return;
    gsap.to(intro.current, { v: 0, duration: reduced ? 0 : 1.25, ease: "expo.out" });
    gsap.to(intro.current, { reveal: 1, duration: reduced ? 0 : 0.7, ease: "expo.out" });
    gsap.from(".hero-ui", { y: 20, opacity: 0, duration: reduced ? 0 : 0.65, stagger: reduced ? 0 : 0.04, ease: "expo.out", delay: reduced ? 0 : 0.08 });
  }, [ready]);

  useEffect(() => {
    // The loader fully covers the canvas. Do not spend GPU time drawing an
    // invisible hero while its animation and assets are still loading.
    if (!ready) return;
    const c = cv.current!;
    const painter = createHeroRenderer(c);
    let raf = 0, visible = false, lastDraw = 0;
    const build = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 1, Math.sqrt(500000 / Math.max(1, r.width * r.height)));
      painter.resize(r.width, r.height, dpr);
    };
    const onMove = (e: PointerEvent) => {
      if (!visible) return;
      const r = c.getBoundingClientRect();
      painter.move((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    const ro = new ResizeObserver(build);
    ro.observe(c);
    document.fonts.load('800 100px "Bricolage Grotesque Variable"').then(build).catch(build);
    document.fonts.ready.then(build);
    addEventListener("pointermove", onMove);
    const wake = () => { if (visible && !document.hidden && !raf) raf = requestAnimationFrame(loop); };
    const sleep = () => { cancelAnimationFrame(raf); raf = 0; lastDraw = 0; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else sleep(); });
    io.observe(c);
    const onVisibility = () => { if (document.hidden) sleep(); else wake(); };
    document.addEventListener("visibilitychange", onVisibility);
    const loop = (now = 0) => {
      raf = 0;
      if (!visible || document.hidden) return;
      wake();
      const interval = document.documentElement.dataset.hx9Focus === "overview" || reduced ? 125 : 16;
      if (lastDraw && now - lastDraw < interval) return;
      const delta = lastDraw ? Math.min(.1, (now - lastDraw) / 1000) : 1 / 60; lastDraw = now;
      painter.draw({ faders: faders.current, intro: intro.current, velocity: scrollState.velocity, reduced, sliceHeight: 20, crop: true, fast: true, delta });
    };
    wake();
    return () => {
      sleep(); document.removeEventListener("visibilitychange", onVisibility);
      ro.disconnect(); io.disconnect(); removeEventListener("pointermove", onMove);
      painter.dispose();
    };
  }, [ready]);

  // scroll-out: hero content compresses + darkens like a CRT turning off
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(".hero-canvas", { scaleY: 1, scaleX: 1 }, {
        scaleY: 0.02, scaleX: 1.2,
        ease: "power2.in",
        scrollTrigger: { trigger: wrap.current, start: "top top", end: "bottom top", scrub: true },
      });
    }, wrap);
    return () => ctx.revert();
  }, []);


  return (
    <>
    <section ref={wrap} className="lite-hero relative h-[100svh] min-h-[560px] w-full overflow-hidden bg-ink">
      <div className="lite-hero-inner sticky top-0 h-[100svh] min-h-[560px]">
        <h1 className="sr-only">Lê Quốc Khánh · Game Design và Sản xuất sự kiện</h1>
        <canvas ref={cv} className="hero-canvas absolute inset-0 h-full w-full origin-center" aria-label="LÊ QUỐC KHÁNH" />
        <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 md:p-6">
          <div className="hero-ui mono text-[10px] uppercase leading-relaxed tracking-widest md:text-[11px]">
            <div className="text-paper">Lê Quốc Khánh <span className="text-c1">●</span> Studio</div>
            <div className="text-paper/75">Game Design · Sản xuất sự kiện</div><div className="text-paper/75">Sen Việt · Nhân sự theo dự án</div>
          </div>
          <div className="hero-ui mono hidden text-center text-[11px] uppercase tracking-widest text-paper/75 md:block">
            <div><span className="blink text-c2">●</span> On air · Sài Gòn</div>
            <div className="tabular-nums text-paper">{clock}</div>
          </div>
          <a href="#contact" onClick={(e) => { e.preventDefault(); scrollToId("contact"); }} data-cursor="Viết thư" className="hero-ui mono whitespace-nowrap rounded-full border border-paper/30 px-4 py-2 text-[10px] uppercase tracking-widest transition-colors hover:bg-paper hover:text-ink md:text-[11px]">Liên hệ ↗</a>
        </header>
        <div className="absolute bottom-24 left-4 z-10 max-w-[19rem] rounded-xl border border-paper/15 bg-ink/95 px-4 py-3 md:bottom-10 md:left-6 md:max-w-sm">
          <p className="hero-ui serif text-3xl leading-[1.05] text-paper md:text-5xl">một người,<br />bốn tần số.</p>
          <p className="hero-ui mt-4 max-w-[15rem] text-sm leading-relaxed text-paper/85 md:max-w-sm md:text-base">Từ thiết kế trò chơi đến điều phối sân khấu, tôi kết nối ý tưởng, con người và thử nghiệm để tạo trải nghiệm thực tế.</p>
          <div className="hero-ui mt-4 flex flex-wrap gap-2"><a href="#selected-work" onClick={(e) => { e.preventDefault(); scrollToId("selected-work"); }} className="inline-flex min-h-11 items-center rounded-full bg-c1 px-3 text-xs font-bold text-ink">Xem dự án tiêu biểu ↗</a><a href="#heroes-preview" onClick={(e) => { e.preventDefault(); scrollToId("heroes-preview"); }} className="inline-flex min-h-11 items-center rounded-full border border-paper/40 px-3 text-xs font-bold text-paper">Chơi game ↗</a></div>
        </div>
        <div className="hero-ui absolute bottom-24 right-3 z-10 hidden gap-2 rounded-xl border border-paper/15 bg-ink/95 p-3 md:bottom-10 md:right-6 md:flex md:gap-3 md:p-4">
          <div className="mono absolute -top-6 right-0 whitespace-nowrap text-[9px] uppercase tracking-widest text-paper/75">Kéo fader để phối chữ ↓</div>
          {CH.map((c, i) => (
            <div key={c.id} className="flex flex-col items-center gap-2">
              <span className="mono text-[9px] tabular-nums text-paper/75">{Math.round(fv[i] * 100).toString().padStart(2, "0")}</span>
              <div data-cursor="Kéo" className="relative h-24 w-7 md:h-36 md:w-8">
                <input aria-label={`Fader ${FADER_INFO[i]}`} type="range" min={0} max={100} value={Math.round(fv[i] * 100)} onChange={(e) => { faders.current[i] = Number(e.target.value) / 100; setFv(faders.current.slice()); }} className="fader-input absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" style={{ writingMode: "vertical-lr", direction: "rtl" }} />
                <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-paper/15" />
                <div className="absolute bottom-0 left-1/2 w-[2px] -translate-x-1/2" style={{ height: `${fv[i] * 100}%`, background: c.color }} />
                {Array.from({ length: 9 }).map((_, k) => <div key={k} className="absolute left-0 h-px w-1.5 bg-paper/30" style={{ top: `${(k / 8) * 100}%` }} />)}
                <div className="absolute left-1/2 h-3 w-7 -translate-x-1/2 translate-y-1/2 rounded-[3px] border border-ink shadow-lg md:w-8" style={{ bottom: `${fv[i] * 100}%`, background: c.color }}><div className="mx-auto mt-[5px] h-px w-4 bg-ink/60" /></div>
              </div>
              <button onClick={() => scrollToId(c.id)} aria-label={`Đến ${c.vi}`} data-cursor={c.vi} className="mono text-[9px] uppercase tracking-wider" style={{ color: c.color }}>{c.no}</button>
              <span className="mono hidden text-[8px] uppercase text-paper/75 md:block">{FADER_INFO[i]}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
    <div className="border-t border-paper/15 bg-ink px-4 py-6 md:hidden" aria-label="Phối chữ">
      <p className="mono mb-4 text-xs uppercase tracking-widest text-paper/80">Phối chữ · kéo để thay đổi hiệu ứng</p>
      <div className="grid grid-cols-2 gap-x-5 gap-y-3">
        {CH.map((c, i) => <label key={c.id} className="text-sm text-paper"><span className="flex justify-between"><span>{FADER_INFO[i]}</span><span>{Math.round(fv[i] * 100)}%</span></span><input aria-label={`Fader ${FADER_INFO[i]}`} type="range" min={0} max={100} value={Math.round(fv[i] * 100)} onChange={e => { faders.current[i] = Number(e.target.value) / 100; setFv(faders.current.slice()); }} className="mt-1 h-6 w-full" style={{accentColor:c.color}} /></label>)}
      </div>
    </div>
    </>
  );
}
