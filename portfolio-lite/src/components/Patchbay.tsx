import { useEffect, useRef, useState } from "react";
import { CH } from "../data";
import { reduced } from "../lib/scroll";

// Jacks per channel column (x = column, y = row)
const JACKS: { ch: number; row: number; name: string }[] = [
  { ch: 0, row: 0, name: "Nếu Ngày Mai" }, { ch: 0, row: 1, name: "Mùa Hạ Thứ 18" }, { ch: 0, row: 2, name: "Biểu diễn" },
  { ch: 1, row: 0, name: "Một Chút Yêu Thương 3" }, { ch: 1, row: 1, name: "GET DOWNTOWN" }, { ch: 1, row: 2, name: "Bản Giao Hưởng Xanh" },
  { ch: 2, row: 0, name: "APEX CHAOS" }, { ch: 2, row: 1, name: "Prompt To Play" }, { ch: 2, row: 2, name: "Ragnarok" },
  { ch: 3, row: 0, name: "China Town" }, { ch: 3, row: 1, name: "Que Quá Quao" }, { ch: 3, row: 2, name: "Voice-over" },
];
// Các dây là tương tác đồ họa, không khẳng định quan hệ giữa các dự án.
const CABLES: { a: number; b: number; color: string; story: string }[] = [
  { a: 0, b: 9, color: "#c8ff2e", story: "Âm thanh và hình ảnh — hai cách kể chuyện." },
  { a: 2, b: 6, color: "#5b6bff", story: "Từ biểu diễn đến thiết kế trải nghiệm." },
  { a: 1, b: 3, color: "#ff5a1f", story: "Nhịp điệu là một chất liệu chung." },
  { a: 4, b: 10, color: "#ff3d8b", story: "Vận hành và truyền thông đều cần phối hợp." },
  { a: 7, b: 5, color: "#efe9dd", story: "Thiết kế và tổ chức cùng hướng đến trải nghiệm." },
  { a: 8, b: 11, color: "#ffcf6b", story: "Mỗi lĩnh vực là một cách thử nghiệm ý tưởng." },
];

export default function Patchbay() {
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number>(0);
  const [mouse, setMouse] = useState({ x: 500, y: 300 });
  const [t, setT] = useState(0);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (tm: number) => { if (!document.hidden && tm - last >= 32) { last = tm; setT(tm / 1000); } raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting && !reduced) raf = requestAnimationFrame(loop); });
    io.observe(svg.current!);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);

  const pos = (j: number) => ({ x: 110 + JACKS[j].ch * 260, y: 120 + JACKS[j].row * 130 });
  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    setMouse({ x: ((e.clientX - r.left) / r.width) * 1000, y: ((e.clientY - r.top) / r.height) * 520 });
  };

  return (
    <section className="relative bg-paper px-4 py-24 text-ink md:px-10 md:py-32">
      <div className="grid gap-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <div className="mono text-[11px] uppercase tracking-[0.25em] text-ink/75">Patchbay · Kết nối đồ họa minh họa</div>
          <h2 className="narrow mt-4 text-6xl font-extrabold uppercase leading-[0.85] tracking-tight md:text-8xl">Mọi kênh<br /><span className="serif font-normal normal-case">đều</span> nối<br />với nhau.</h2>
          <div className="mt-8 min-h-[7rem] border-l-4 pl-4 transition-colors" style={{ borderColor: CABLES[hover].color === "#efe9dd" ? "#0d0d0c" : CABLES[hover].color }}>
            <div className="mono text-[10px] uppercase text-ink/75">{JACKS[CABLES[hover].a].name} ⟶ {JACKS[CABLES[hover].b].name}</div>
            <p className="mt-2 text-lg leading-snug">{CABLES[hover].story}</p>
          </div>
        </div>
        <div className="md:col-span-8">
          <div className="overflow-hidden rounded-2xl bg-ink p-2 md:p-4">
            <svg ref={svg} viewBox="0 0 1000 520" className="w-full touch-none" onPointerMove={onMove}>
              {CH.map((c, i) => (
                <g key={c.id}>
                  <rect x={40 + i * 260} y={30} width={140} height={460} rx={10} fill="#1a1a18" stroke="#2a2a27" />
                  <text x={110 + i * 260} y={60} textAnchor="middle" fill={c.color} style={{ font: "600 13px JetBrains Mono Variable" }}>CH{c.no} {c.vi.toUpperCase()}</text>
                </g>
              ))}
              {JACKS.map((j, i) => {
                const p = pos(i);
                const lit = CABLES[hover].a === i || CABLES[hover].b === i;
                return (
                  <g key={j.name}>
                    <circle cx={p.x} cy={p.y} r={18} fill="#0d0d0c" stroke={lit ? CH[j.ch].color : "#3a3a36"} strokeWidth={3} />
                    <circle cx={p.x} cy={p.y} r={7} fill="#000" />
                    <text x={p.x} y={p.y + 40} textAnchor="middle" fill={lit ? "#efe9dd" : "#8a857c"} style={{ font: "11px JetBrains Mono Variable" }}>{j.name}</text>
                  </g>
                );
              })}
              {CABLES.map((c, i) => {
                const A = pos(c.a), B = pos(c.b);
                const mx = (A.x + B.x) / 2, my = Math.max(A.y, B.y) + 90 + Math.abs(A.x - B.x) * 0.12;
                const dx = mouse.x - mx, dy = mouse.y - my, dist = Math.hypot(dx, dy);
                const pull = Math.max(0, 1 - dist / 260);
                const cx = mx + dx * pull * 0.5 + Math.sin(t * 1.3 + i) * 6;
                const cy = my + dy * pull * 0.5 + Math.cos(t * 1.1 + i * 2) * 5;
                const on = hover === i;
                return (
                  <g key={i} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)} data-cursor="Theo dây" style={{ cursor: "none" }}>
                    <path d={`M${A.x} ${A.y} Q${cx} ${cy} ${B.x} ${B.y}`} stroke="transparent" strokeWidth={26} fill="none" />
                    <path d={`M${A.x} ${A.y} Q${cx} ${cy} ${B.x} ${B.y}`} stroke="#000" strokeOpacity={0.5} strokeWidth={on ? 11 : 8} fill="none" transform="translate(3 6)" />
                    <path d={`M${A.x} ${A.y} Q${cx} ${cy} ${B.x} ${B.y}`} stroke={c.color} strokeWidth={on ? 9 : 6} strokeLinecap="round" fill="none" opacity={on ? 1 : 0.55} />
                    {on && <path d={`M${A.x} ${A.y} Q${cx} ${cy} ${B.x} ${B.y}`} stroke="#fff" strokeWidth={2} strokeDasharray="4 18" strokeDashoffset={-t * 60} fill="none" />}
                    <circle cx={A.x} cy={A.y} r={9} fill={c.color} /><circle cx={B.x} cy={B.y} r={9} fill={c.color} />
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="mono mt-2 text-right text-[10px] uppercase text-ink/75">Rê chuột lên dây để đọc tín hiệu</div>
        </div>
      </div>
    </section>
  );
}
