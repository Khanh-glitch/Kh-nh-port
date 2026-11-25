import { useCallback, useEffect, useState } from "react";
import Cursor from "./components/Cursor";
import Loader from "./components/Loader";
import ChannelNav from "./components/ChannelNav";
import Hero from "./components/Hero";
import Manifesto from "./components/Manifesto";
import Music from "./components/Music";
import SelectedWork from "./components/SelectedWork";
import Events from "./components/Events";
import Games from "./components/Games";
import Video from "./components/Video";
import Patchbay from "./components/Patchbay";
import Outro from "./components/Outro";
import { initScroll, ScrollTrigger, stopScroll } from "./lib/scroll";

function Band({ text, bg, fg, dir = 1 }: { text: string; bg: string; fg: string; dir?: 1 | -1 }) {
  return (
    <div className="relative overflow-hidden py-3 md:py-4" style={{ background: bg, color: fg }} aria-hidden>
      <div className="marquee narrow text-4xl font-extrabold uppercase md:text-6xl" style={{ animationDirection: dir === 1 ? "normal" : "reverse" }}>
        {Array.from({ length: 2 }).map((_, k) => (
          <span key={k} className="flex shrink-0 items-center">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="px-6">{text} <span className="serif font-normal">✦</span></span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    initScroll();
    stopScroll(true);
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => window.removeEventListener("load", onLoad);
  }, []);
  const done = useCallback(() => { setReady(true); stopScroll(false); }, []);

  return (
    <main className="relative">
      <Loader onDone={done} />
      <Cursor />
      <div className="grain" />
      <Hero ready={ready} />
      <ChannelNav />
      <SelectedWork />
      <Manifesto />
      <Band text="CH01 · Âm nhạc · Bản thu" bg="#c8ff2e" fg="#0d0d0c" />
      <Music />
      <Events />
      <Band text="CH03 · Trò chơi · Insert coin" bg="#0d0d0c" fg="#5b6bff" dir={-1} />
      <Games />
      <Band text="CH04 · Video · 24 khung hình / giây" bg="#ff3d8b" fg="#0d0d0c" />
      <Video />
      <Patchbay />
      <Outro />
    </main>
  );
}
