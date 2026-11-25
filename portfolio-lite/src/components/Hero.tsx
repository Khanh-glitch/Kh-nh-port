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
    const painter = createHeroRenderer(c, Math.random, true);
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
    <section ref={wrap} className="lite-hero relative w-full bg-ink">
      <div className="lite-hero-inner hero-layout">
        <h1 className="sr-only">Lê Quốc Khánh · Game Design và Sản xuất sự kiện</h1>
        <div className="hero-art" aria-label="Lê Quốc Khánh, chữ hiệu ứng tương tác">
          <canvas ref={cv} className="hero-canvas h-full w-full origin-center" aria-hidden="true" />
        </div>
        <div className="hero-intro hero-ui">
          <div className="hero-intro-copy">
            <h2 className="hero-intro-title narrow">THIẾT KẾ GAME<br /><span>SẢN XUẤT SỰ KIỆN.</span></h2>
          </div>
          <div className="hero-intro-actions">
            <p className="hero-role mono">Sen Việt · Nhân sự theo dự án</p>
            <div className="hero-action-links"><a href="#selected-work" onClick={(e) => { e.preventDefault(); scrollToId("selected-work"); }}>Xem dự án tiêu biểu ↗</a><a href="#heroes-preview" onClick={(e) => { e.preventDefault(); scrollToId("heroes-preview"); }}>Xem gameplay ↗</a><a href="#contact" onClick={(e) => { e.preventDefault(); scrollToId("contact"); }}>Liên hệ ↗</a></div>
          </div>
        </div>
        <aside className="hero-mixer hero-ui" aria-label="Bảng phối chữ">
          <div className="hero-mixer-controls">
          {CH.map((c, i) => (
            <div key={c.id} className="hero-fader">
              <span className="mono hero-fader-value">{Math.round(fv[i] * 100).toString().padStart(2, "0")}</span>
              <div data-cursor="Kéo" className="hero-fader-track">
                <input aria-label={`Fader ${FADER_INFO[i]}`} type="range" min={0} max={100} value={Math.round(fv[i] * 100)} onChange={(e) => { faders.current[i] = Number(e.target.value) / 100; setFv(faders.current.slice()); }} className="fader-input absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" style={{ writingMode: "vertical-lr", direction: "rtl" }} />
                <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-paper/15" />
                <div className="absolute bottom-0 left-1/2 w-[2px] -translate-x-1/2" style={{ height: `${fv[i] * 100}%`, background: c.color }} />
                {Array.from({ length: 9 }).map((_, k) => <div key={k} className="absolute left-0 h-px w-1.5 bg-paper/30" style={{ top: `${(k / 8) * 100}%` }} />)}
                <div className="absolute left-1/2 h-3 w-7 -translate-x-1/2 translate-y-1/2 rounded-[3px] border border-ink shadow-lg" style={{ bottom: `${fv[i] * 100}%`, background: c.color }}><div className="mx-auto mt-[5px] h-px w-4 bg-ink/60" /></div>
              </div>
              <span className="mono hero-fader-label">{FADER_INFO[i]}</span>
            </div>
          ))}
          </div>
        </aside>
      </div>
    </section>
    <div className="border-t border-paper/15 bg-ink px-4 py-6 md:hidden" aria-label="Phối chữ">
      <div className="grid grid-cols-2 gap-x-5 gap-y-3">
        {CH.map((c, i) => <label key={c.id} className="text-sm text-paper"><span className="flex justify-between"><span>{FADER_INFO[i]}</span><span>{Math.round(fv[i] * 100)}%</span></span><input aria-label={`Fader ${FADER_INFO[i]}`} type="range" min={0} max={100} value={Math.round(fv[i] * 100)} onChange={e => { faders.current[i] = Number(e.target.value) / 100; setFv(faders.current.slice()); }} className="mt-1 h-6 w-full" style={{accentColor:c.color}} /></label>)}
      </div>
    </div>
    </>
  );
}
