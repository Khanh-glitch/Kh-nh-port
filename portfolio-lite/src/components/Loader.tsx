import { useEffect, useRef, useState } from "react";
import { gsap, reduced } from "../lib/scroll";
import { CH } from "../data";

// "Tuning in" loader: a radio dial sweeps across static noise, locks on 104.4 MHz,
// then four channel-coloured shutters lift away.
export default function Loader({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [freq, setFreq] = useState(87.5);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext("2d")!;
    const w = (c.width = 160), h = (c.height = 90);
    const img = ctx.createImageData(w, h);
    let raf = 0, noise = 1, lastNoise = 0;
    const loop = (now = 0) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - lastNoise < 100) return;
      lastNoise = now;
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255 * noise;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    };
    loop();
    const o = { f: 87.5, n: 1 };
    const tl = gsap.timeline({ delay: reduced ? 0 : 0.1 });
    tl.to(o, { f: 108, duration: reduced ? 0 : 0.55, ease: "power2.inOut", onUpdate: () => setFreq(o.f) })
      .to(o, { f: 104.4, duration: reduced ? 0 : 0.35, ease: "elastic.out(1, 0.4)", onUpdate: () => setFreq(o.f) })
      .to(o, { n: 0.08, duration: reduced ? 0 : 0.25, onUpdate: () => (noise = o.n) }, "<")
      .add(() => setLocked(true))
      .to(".ld-content", { opacity: 0, y: -20, duration: reduced ? 0 : 0.2, ease: "power2.in" }, "+=0.12")
      .to(".ld-noise", { opacity: 0, duration: reduced ? 0 : 0.2 }, "<")
      .to(".ld-bar", { yPercent: -100, duration: reduced ? 0 : 0.5, ease: "expo.inOut", stagger: reduced ? 0 : 0.04 }, "-=0.1")
      .add(() => onDone(), reduced ? "<" : "-=0.25")
      .set(root.current, { display: "none" })
      .call(() => cancelAnimationFrame(raf));
    return () => { cancelAnimationFrame(raf); tl.kill(); };
  }, [onDone]);

  const pct = ((freq - 87.5) / (108 - 87.5)) * 100;
  return (
    <div ref={root} className="fixed inset-0 z-[95] overflow-hidden">
      <div className="absolute inset-0 flex">
        {CH.map((c, i) => (
          <div key={c.id} className="ld-bar relative h-full flex-1" style={{ background: i % 2 ? "#141412" : "#0d0d0c" }}>
            <div className="absolute bottom-0 left-0 right-0 h-1" style={{ background: c.color }} />
          </div>
        ))}
      </div>
      <canvas ref={cv} className="ld-noise absolute inset-0 h-full w-full opacity-30 mix-blend-screen" style={{ imageRendering: "pixelated" }} />
      <div className="ld-content absolute inset-0 flex flex-col items-center justify-center px-6">
        <div className="mono mb-6 text-[11px] uppercase tracking-[0.3em] text-paper/75">
          {locked ? "● Đã bắt sóng" : "Đang dò tần số…"}
        </div>
        <div className="narrow text-[22vw] font-extrabold leading-none tabular-nums md:text-[13vw]" style={{ color: locked ? "#c8ff2e" : "#efe9dd" }}>
          {freq.toFixed(1)}
        </div>
        <div className="mt-8 w-full max-w-xl">
          <div className="relative h-8">
            {Array.from({ length: 41 }).map((_, i) => (
              <div key={i} className="absolute bottom-0 w-px bg-paper/40" style={{ left: `${(i / 40) * 100}%`, height: i % 5 === 0 ? 18 : 8 }} />
            ))}
            <div className="absolute bottom-0 h-8 w-[2px] bg-c2" style={{ left: `${pct}%` }} />
          </div>
          <div className="mono mt-2 flex justify-between text-[10px] text-paper/75">
            <span>87.5</span><span>MHz · KHÁNH FM</span><span>108</span>
          </div>
        </div>
      </div>
    </div>
  );
}
