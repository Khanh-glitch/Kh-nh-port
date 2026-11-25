import { useEffect, useRef, useState } from "react";
import { TRACKS } from "../data";
import { engine, recordingPlayer } from "../lib/audio";
import { gsap } from "../lib/scroll";
import { createSpectrumRenderer } from "../lib/spectrumRenderer";

const clock = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;

export default function Music() {
  const root = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(0);
  const [recordStatus, setRecordStatus] = useState(recordingPlayer.status);
  const recordPlaying = recordStatus === "playing" || recordStatus === "loading";
  const [progress, setProgress] = useState({ time: 0, duration: 0 });
  const [focusStep, setFocusStep] = useState(0);
  const seekButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const hitsRef = useRef<Record<string, number>>({ kick: 0, snare: 0, hat: 0, bass: 0 });
  const track = TRACKS[sel];

  useEffect(() => { engine.load(TRACKS[0].song); }, []);
  useEffect(() => recordingPlayer.onState(setRecordStatus), []);
  useEffect(() => recordingPlayer.onProgress((time, duration) => setProgress({ time, duration })), []);
  useEffect(() => { const hidden = () => { if (document.hidden) { recordingPlayer.pause(); if (engine.playing) engine.stop(); } }; document.addEventListener("visibilitychange", hidden); return () => { document.removeEventListener("visibilitychange", hidden); recordingPlayer.dispose(); engine.stop(); }; }, []);


  // stop audio when section leaves view
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) { if (engine.playing) engine.stop(); recordingPlayer.pause(); } }, { threshold: 0 });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);

  const choose = (i: number) => {
    if (i !== sel) { recordingPlayer.dispose(); if (engine.playing) engine.stop(); }
    setSel(i);
    engine.load(TRACKS[i].song);
    gsap.fromTo(".m-story", { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "expo.out" });
  };

  const toggleRecording = () => { if (!track.recording) return; if (recordPlaying) recordingPlayer.pause(); else recordingPlayer.play(track.recording); };

  // Radial spectrum is also usable as a canvas texture.
  useEffect(() => {
    const c = cv.current!;
    const spectrum = createSpectrumRenderer(c);
    let raf = 0, visible = false, width = 0;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(c);
    const data = new Uint8Array(256);
    const resize = () => { const r = c.getBoundingClientRect(); width = r.width; spectrum.resize(width, Math.min(devicePixelRatio, 2)); };
    const ro = new ResizeObserver(resize); ro.observe(c);
    const loop = (tm: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || !width) return;
      if (engine.analyser && engine.playing) engine.analyser.getByteFrequencyData(data); else data.fill(0);
      const transform = spectrum.draw(tm, TRACKS[selRef.current], engine.playing || recordingPlayer.playing, data, hitsRef.current);
      if (disc.current) disc.current.style.transform = transform;
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);
  const selRef = useRef(sel); selRef.current = sel;

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".m-disc", { rotate: -120, scale: 0.6, opacity: 0, ease: "none", scrollTrigger: { trigger: ".m-disc", start: "top bottom", end: "center 60%", scrub: true } });
    }, root);
    return () => ctx.revert();
  }, []);

  const seek = (index: number) => { if (track.recording) recordingPlayer.seek(track.recording, index / 64); };
  const seekKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -16, ArrowDown: 16 };
    let next = event.key === "Home" ? 0 : event.key === "End" ? 63 : index + (offsets[event.key] ?? 0);
    if (!(event.key in offsets) && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault(); next = Math.max(0, Math.min(63, next)); setFocusStep(next); seekButtons.current[next]?.focus();
  };
  const currentStep = progress.duration ? Math.min(63, Math.floor(progress.time / progress.duration * 64)) : 0;


  return (
    <section ref={root} id="music" className="relative overflow-hidden bg-ink px-4 pb-28 pt-24 md:px-10 md:pb-40">
      <SectionHead no="01" vi="Âm nhạc" en="Sound / Music" color="#c8ff2e" className="m-title" note="Chọn một bài và chạm đĩa để nghe bản thu gốc. Dùng bảng bên dưới để tua đến đoạn muốn nghe." />

      <div className="mt-16 grid items-center gap-12 lg:grid-cols-12">
        {/* disc */}
        <div className="m-disc relative mx-auto aspect-square w-full max-w-[560px] lg:col-span-6">
          <canvas ref={cv} className="absolute inset-0 h-full w-full" />
          <button type="button" disabled={!track.recording} aria-label={track.recording ? `${recordPlaying ? "Tạm dừng" : "Phát"} bản thu ${track.title}` : "Không có bản thu cho mục này"} onClick={toggleRecording} data-cursor={recordPlaying ? "Dừng" : "Phát"}
            className="absolute left-[14%] top-[14%] h-[72%] w-[72%] rounded-full">
            <div ref={disc} className="vinyl pointer-events-none absolute inset-0 rounded-full">
            <div className="absolute left-1/2 top-1/2 flex h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-center text-ink transition-colors duration-700" style={{ background: track.hue }}>
              <span className="mono text-[8px] uppercase tracking-widest opacity-70">LQK-0{sel + 1} · Side A</span>
              <span className="narrow px-2 text-[min(4vw,22px)] font-extrabold uppercase leading-none">{track.title}</span>
              <span className="mono mt-1 text-[8px]">{track.key}</span>
              <span className="absolute h-2 w-2 rounded-full bg-ink" />
            </div>
            </div>
          </button>
          {/* tonearm */}
          <div className="pointer-events-none absolute right-[2%] top-[4%] h-[52%] w-[6px] origin-top rounded-full bg-paper/80 transition-transform duration-700" style={{ transform: `rotate(${recordPlaying ? 24 : 6}deg)` }}>
            <div className="absolute -left-2 -top-2 h-5 w-5 rounded-full border-2 border-paper bg-ink" />
            <div className="absolute -bottom-1 -left-1.5 h-6 w-4 rounded-sm bg-paper" />
          </div>
          <div className="mono absolute bottom-0 left-0 text-[10px] uppercase tracking-widest text-paper/75">
            {!track.recording ? "○ Mục này là tuyển tập hình ảnh" : recordStatus === "error" ? "Không phát được bản thu · thử lại hoặc mở liên kết gốc" : recordPlaying ? <span className="text-c1">● Đang phát bản thu gốc</span> : "○ Chạm đĩa để nghe bản thu gốc"}
          </div>
        </div>

        {/* tracklist */}
        <div className="lg:col-span-6">
          <ol className="border-t border-paper/15">
            {TRACKS.map((t, i) => (
              <li key={t.title}>
                <button onClick={() => choose(i)} data-cursor={sel === i ? "Đang chọn" : "Chọn"} aria-pressed={sel === i}
                  className="group relative flex w-full items-baseline gap-4 overflow-hidden border-b border-paper/15 py-5 text-left">
                  <span className={`absolute inset-0 origin-left transition-transform duration-500 ease-out ${sel === i ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`} style={{ background: t.hue }} />
                  <span className={`mono relative text-[11px] ${sel === i ? "text-ink" : "text-paper/75 group-hover:text-ink"}`}>0{i + 1}</span>
                  <span className={`narrow relative text-4xl font-bold uppercase leading-none tracking-tight transition-colors md:text-6xl ${sel === i ? "text-ink" : "group-hover:text-ink"}`}>{t.title}</span>

                </button>
                {t.links?.length ? <div className="flex flex-wrap gap-2 pb-3 pt-2">{t.links.map(link => <a key={link.url} onClick={() => { recordingPlayer.pause(); if (engine.playing) engine.stop(); }} href={link.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-paper/35 px-4 py-2 text-base font-bold text-paper hover:bg-paper hover:text-ink">{link.label} ↗</a>)}</div> : null}
              </li>
            ))}
          </ol>
          <div className="m-story mt-8 grid gap-6 md:grid-cols-5">
            <p className="serif text-xl leading-snug text-paper/90 md:col-span-3 md:text-2xl">“{track.story}”</p>
            <div className="space-y-2 text-base text-paper/80 md:col-span-2">Vai trò: {track.role}</div>
          </div>
        </div>
      </div>

      {/* Sixty-four equal time segments, not a synthetic drum pattern. */}
      <div className="mt-20 rounded-2xl border border-paper/15 bg-ink2 p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><div className="mono text-[11px] uppercase tracking-widest text-paper/75">Bản thu · {track.title}</div>
            <p className="mt-2 text-sm text-paper/80">{track.recording ? "Chọn một ô để nghe từ đoạn đó. Dùng phím mũi tên để chuyển ô." : "Mục này là tuyển tập hình ảnh, chưa có bản thu để phát."}</p></div>
          <div className="flex items-center gap-4"><span className="mono text-sm text-paper/75" aria-live="off">{clock(progress.time)} / {progress.duration ? clock(progress.duration) : "--:--"}</span>
            <button type="button" disabled={!track.recording} onClick={toggleRecording} data-cursor={recordPlaying ? "Dừng" : "Phát"} className="mono rounded-full bg-c1 px-5 py-2 text-[11px] font-semibold uppercase tracking-widest text-ink transition-transform active:scale-95 disabled:opacity-40">
              {recordPlaying ? "■ Tạm dừng" : "▶ Phát bản thu"}
            </button></div>
        </div>
        <div role="group" aria-label={`Tua bản thu ${track.title}`} className="space-y-1.5 overflow-x-auto">
          {Array.from({ length: 4 }, (_, row) => (
            <div key={row} className="flex min-w-[560px] items-center gap-1.5">
              <span className="mono w-14 shrink-0 text-[10px] text-paper/75">{String(row * 16 + 1).padStart(2, "0")}–{String((row + 1) * 16).padStart(2, "0")}</span>
              {Array.from({ length: 16 }, (_, col) => { const index = row * 16 + col; const current = progress.duration > 0 && index === currentStep; const passed = progress.duration > 0 && index < currentStep;
                return <button key={index} ref={el => { seekButtons.current[index] = el; }} type="button" disabled={!track.recording} tabIndex={focusStep === index ? 0 : -1} onFocus={() => setFocusStep(index)} onKeyDown={e => seekKey(e, index)} onClick={() => seek(index)} data-cursor="Tua" aria-label={`Phát từ đoạn ${index + 1} trên 64${progress.duration ? ` · ${clock(progress.duration * index / 64)}` : ""}`} aria-current={current ? "true" : undefined}
                  className="h-9 flex-1 rounded-[4px] transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-30 md:h-11"
                  style={{background: current ? "#efe9dd" : passed ? track.hue : col % 4 === 0 ? "rgba(239,233,221,.14)" : "rgba(239,233,221,.07)", boxShadow: current ? `0 0 18px -4px ${track.hue}` : "none"}} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SectionHead({ no, vi, en, color, note, className = "", dark = false }: { no: string; vi: string; en: string; color: string; note: string; className?: string; dark?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".sh-char", { yPercent: 105, rotate: 8, stagger: 0.045, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ref.current, start: "top 82%" } });
    }, ref);
    return () => ctx.revert();
  }, []);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <div className={`mono mb-4 flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] ${dark ? "text-ink" : (no === "03" ? "text-paper" : "text-paper/75")}`}>
        <span className="inline-block h-3 w-3 rounded-full" style={{ background: dark ? "#0d0d0c" : color }} /> CH{no} · {en}
      </div>
      <h2 className="narrow overflow-hidden pb-[0.08em] pt-[0.16em] text-[23vw] font-extrabold uppercase leading-[0.86] tracking-tighter md:text-[15vw]">
        <span className="block" style={{ color: dark ? "#0d0d0c" : color }}>
          {vi.split("").map((ch, i) => <span key={i} className="sh-char inline-block origin-bottom-left">{ch === " " ? "\u00a0" : ch}</span>)}
        </span>
      </h2>
      <p className={`mt-6 max-w-2xl text-base leading-relaxed md:text-xl ${dark ? "text-ink/80" : no === "03" ? "text-paper" : "text-paper/75"}`}>{note}</p>
    </div>
  );
}
