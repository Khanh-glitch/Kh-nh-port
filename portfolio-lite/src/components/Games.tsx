import { useEffect, useRef } from "react";
import HeroesVideo from "./HeroesVideo";
import { gsap } from "../lib/scroll";
import { SectionHead } from "./Music";

export default function Games() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".g-cab", { yPercent: 18, rotate: -3, scale: 0.92, ease: "none", scrollTrigger: { trigger: ".g-cab", start: "top bottom", end: "top 30%", scrub: true } });
      gsap.from(".g-card", { y: 28, opacity: 0, stagger: 0.12, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".g-cards", start: "top 80%" } });
    }, root);
    return () => ctx.revert();
  }, []);


  return (
    <section ref={root} id="games" className="relative overflow-hidden bg-[#3947c4] px-4 pb-28 pt-24 md:px-10">
      <SectionHead no="03" vi="Trò chơi" color="#efe9dd" />

      <div id="heroes-preview" className="g-cab mt-14"><HeroesVideo /></div>
      <div className="heroes-process" aria-label="Cách thực hiện Heroes Assemble">
        <h3 className="narrow">THIẾT KẾ<br />&amp; THỬ NGHIỆM</h3>
        <div className="heroes-process-steps"><p>Khánh lên ý tưởng, chia hệ thống thành các phần nhỏ.</p><p>AI hỗ trợ tạo sản phẩm; Khánh chơi thử và tinh chỉnh.</p></div>
      </div>
      <div className="g-cards mt-8 grid gap-5 md:grid-cols-2">
        <GameCard url="https://apex-chaos.pages.dev/" title="APEX CHAOS" kind="Game 2D · playable demo" desc="Đấu trường 2D chơi trên trình duyệt." map={["..#..@.", ".##..#.", "...*...", "#..#.##", ".@...*.", "..##...", "*...#.@"]} />
        <GameCard url="https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy" title="Prompt To Play" kind="VNGGames · bài dự thi nhóm" desc="Thiết kế màn chơi, âm thanh và trình bày nguyên mẫu puzzle-RPG trong 24 giờ." map={["@>>>>v.", "v<<<<<.", ">>>>>>v", ".v<<<<<", ".>>>>>v", "#v<<<<<", "#>>>>>*"]} />
      </div>





    </section>
  );
}

function GameCard({ title, kind, desc, map, url }: { title: string; kind: string; desc: string; map: string[]; url: string }) {
  const col: Record<string, string> = { "#": "#0d0d0c", "@": "#ff5a1f", "*": "#c8ff2e", ".": "rgba(239,233,221,.12)" };
  return (
    <a href={url} target="_blank" rel="noreferrer" data-cursor="Xem" className="g-card group relative block overflow-hidden rounded-2xl border-2 border-ink bg-paper p-5 text-ink shadow-[8px_8px_0_#0d0d0c] transition-transform duration-300 hover:-translate-y-1 hover:-rotate-1">
      <div className="flex gap-5">
        <div aria-hidden="true" className="grid h-32 w-32 shrink-0 grid-cols-7 gap-[3px] rounded-lg bg-ink p-2 md:h-40 md:w-40">
          {map.join("").split("").map((ch, i) => (
            <div key={i} className="flex items-center justify-center rounded-[2px] text-[8px] text-paper transition-transform duration-300 group-hover:scale-90"
              style={{ background: col[ch] || "#5b6bff", transitionDelay: `${i * 8}ms` }}>
              {">v<".includes(ch) ? ({ ">": "→", v: "↓", "<": "←" } as Record<string, string>)[ch] : ""}
            </div>
          ))}
        </div>
        <div>
          <div className="mono text-[10px] uppercase text-ink/75">{kind} · sơ đồ minh họa</div>
          <h3 className="narrow mt-1 text-4xl font-extrabold uppercase leading-none md:text-5xl">{title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-ink/80">{desc}</p>
        </div>
      </div>
    </a>
  );
}
