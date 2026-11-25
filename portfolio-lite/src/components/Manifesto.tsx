import { useEffect, useRef } from "react";
import { gsap, reduced } from "../lib/scroll";

function Wave() {
  return (
    <span className="relative mx-1 inline-flex h-[0.8em] w-[2.2em] items-center gap-[3px] overflow-hidden rounded-full bg-c1 px-2 align-middle">
      {Array.from({ length: 11 }).map((_, i) => (
        <span key={i} className="block w-[3px] rounded bg-ink" style={{ height: "60%", animation: `eq 0.${5 + (i % 4)}s ease-in-out ${i * 0.07}s infinite alternate` }} />
      ))}
      <style>{`@keyframes eq{0%{transform:scaleY(.15)}100%{transform:scaleY(1)}}`}</style>
    </span>
  );
}
function Crowd() {
  return (
    <span className="relative mx-1 inline-block h-[0.8em] w-[2.2em] overflow-hidden rounded-full bg-c2 align-middle">
      {Array.from({ length: 26 }).map((_, i) => (
        <span key={i} className="absolute h-[5px] w-[5px] rounded-full bg-ink" style={{ left: `${(i * 37) % 92 + 3}%`, top: `${(i * 53) % 70 + 12}%`, animation: `jump .${4 + (i % 5)}s ease-in-out ${i * 0.03}s infinite alternate` }} />
      ))}
      <style>{`@keyframes jump{to{transform:translateY(-5px)}}`}</style>
    </span>
  );
}
function Sprite() {
  // 8x8 pixel lantern character, bobbing
  const px = "..XXXX...XXXXXX.XX.XX.XXXXXXXXX.XXXXXX..XXXX....X..X....X..X..".split("");
  return (
    <span className="relative mx-1 inline-flex h-[0.8em] w-[2.2em] items-center justify-center overflow-hidden rounded-full bg-c3 align-middle">
      <span className="grid grid-cols-8" style={{ width: "0.5em", height: "0.5em", animation: "bob .6s steps(2) infinite alternate" }}>
        {px.map((p, i) => <span key={i} style={{ background: p === "X" ? "#efe9dd" : "transparent" }} />)}
      </span>
      <style>{`@keyframes bob{to{transform:translateY(-15%)}}`}</style>
    </span>
  );
}
function Film() {
  return (
    <span className="relative mx-1 inline-block h-[0.8em] w-[2.6em] overflow-hidden rounded-full bg-c4 align-middle">
      <span className="absolute inset-y-[18%] left-0 flex gap-[3px]" style={{ animation: "film 3s linear infinite" }}>
        {["shot-1", "shot-2", "shot-3", "shot-1", "shot-2", "shot-3"].map((s, i) => (
          <img loading="lazy" key={i} src={`./img/${s}.jpg`} alt="" className="h-full w-[1.1em] object-cover" />
        ))}
      </span>
      <style>{`@keyframes film{to{transform:translateX(-50%)}}`}</style>
    </span>
  );
}

const W = (s: string) => s.split(" ").map((w, i) => <span key={i} className="mf-w inline-block">{w}&nbsp;</span>);

export default function Manifesto() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!reduced) gsap.fromTo(".mf-w", { opacity: 0.72 }, {
        opacity: 1, stagger: 0.05, ease: "none",
        scrollTrigger: { trigger: ".mf-text", start: "top 80%", end: "bottom 45%", scrub: true },
      });
      if (!reduced) gsap.from(".mf-pill", { scale: 0, rotate: -20, stagger: 0.2, ease: "back.out(3)",
        scrollTrigger: { trigger: ".mf-text", start: "top 70%", end: "bottom 50%", scrub: true } });
      gsap.to(".mf-portrait", { yPercent: -18, rotate: 4, ease: "none",
        scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} className="relative bg-ink px-4 py-28 md:px-10 md:py-48">
      <div className="mono mb-10 flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-paper/75">
        <span className="h-px w-10 bg-paper/40" /> CH00 · Tuyên ngôn
      </div>
      <div className="relative grid gap-10 md:grid-cols-12">
        <p className="mf-text text-[9.5vw] font-semibold leading-[0.98] tracking-tight md:col-span-10 md:text-[5.6vw]">
          {W("Tôi làm việc với")} <span className="mf-pill inline-block"><Wave /></span> {W("âm thanh, với")} <span className="mf-pill inline-block"><Crowd /></span> {W("đám đông, với")} <span className="mf-pill inline-block"><Sprite /></span> {W("luật chơi và với")} <span className="mf-pill inline-block"><Film /></span> {W("thời gian.")}{" "}
          <span className="serif font-normal text-c1">{W("Bốn chất liệu — ")}</span>{W("một kỹ năng duy nhất: sắp xếp khoảnh khắc sao cho người ta nhớ.")}
        </p>
        <div className="mf-portrait pointer-events-none absolute -top-16 right-0 hidden w-[17vw] md:block">
          <div className="relative overflow-hidden rounded-sm">
            <img loading="lazy" src="./img/portrait.jpg" alt="Chân dung Lê Quốc Khánh" className="aspect-[3/4] w-full object-cover grayscale contrast-125" />
            <div className="absolute inset-0 bg-c1 mix-blend-multiply" />
          </div>
          <div className="mono mt-2 flex justify-between text-[10px] text-paper/75"><span>FIG.00</span><span>Lê Quốc Khánh</span></div>
        </div>
      </div>
      <div className="mono mt-20 grid grid-cols-2 gap-6 border-t border-paper/15 pt-6 text-[11px] uppercase text-paper/75 md:grid-cols-4">
        {[["01", "âm nhạc"], ["02", "sự kiện"], ["03", "trò chơi"], ["04", "video"]].map(([n, l]) => (
          <div key={l}><div className="narrow text-6xl font-bold text-paper md:text-7xl">{n}</div><div className="mt-1">{l}</div></div>
        ))}
      </div>
    </section>
  );
}
