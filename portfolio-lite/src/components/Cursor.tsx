import { useEffect, useRef, useState } from "react";

// Blend-mode cursor. Any element with data-cursor="LABEL" morphs the ring into a labelled disc.
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const [down, setDown] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      const t = (e.target as HTMLElement)?.closest?.("[data-cursor]") as HTMLElement | null;
      setLabel(t ? t.dataset.cursor || "" : "");
      wake();
    };
    const wake = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
    const loop = () => {
      raf = 0;
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      if (dot.current) dot.current.style.transform = `translate(${x}px,${y}px)`;
      if (ring.current) {
        const vx = x - rx, vy = y - ry;
        const sp = Math.min(Math.hypot(vx, vy) / 60, 0.5);
        const ang = Math.atan2(vy, vx);
        ring.current.style.transform = `translate(${rx}px,${ry}px) rotate(${ang}rad) scale(${1 + sp},${1 - sp * 0.6})`;
      }
      if (Math.abs(x-rx) + Math.abs(y-ry) > 0.1) wake();
    };
    const onVisibility = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
    const d = () => setDown(true), u = () => setDown(false);
    addEventListener("pointermove", move);
    addEventListener("pointerdown", d);
    addEventListener("pointerup", u);
    document.addEventListener("visibilitychange", onVisibility);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", d);
      removeEventListener("pointerup", u);
    };
  }, []);

  const big = !!label;
  return (
    <div className="pointer-events-none fixed inset-0 z-[100] hidden [@media(pointer:fine)]:block">
      <div ref={dot} className="absolute left-0 top-0 mix-blend-difference">
        <div className="-ml-[3px] -mt-[3px] h-[6px] w-[6px] rounded-full bg-white" />
      </div>
      <div ref={ring} className="absolute left-0 top-0 mix-blend-difference">
        <div
          className="flex items-center justify-center rounded-full border border-white transition-all duration-300 ease-out"
          style={{
            width: big ? 96 : down ? 22 : 38,
            height: big ? 96 : down ? 22 : 38,
            marginLeft: big ? -48 : down ? -11 : -19,
            marginTop: big ? -48 : down ? -11 : -19,
            background: big ? "white" : "transparent",
          }}
        />
      </div>
      {big && (
        <CursorLabel label={label} />
      )}
    </div>
  );
}

function CursorLabel({ label }: { label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const m = (e: PointerEvent) => {
      if (el.current) el.current.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    };
    addEventListener("pointermove", m);
    return () => removeEventListener("pointermove", m);
  }, []);
  return (
    <div ref={el} className="absolute left-0 top-0">
      <span className="mono absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[10px] font-semibold uppercase tracking-widest text-black">
        {label}
      </span>
    </div>
  );
}
