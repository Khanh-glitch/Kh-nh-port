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

function Band({ bg }: { bg: string }) {
  return <div className="h-3 md:h-4" style={{ background: bg }} aria-hidden />;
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
      <Band bg="#c8ff2e" />
      <Music />
      <Events />
      <Band bg="#0d0d0c" />
      <Games />
      <Band bg="#ff3d8b" />
      <Video />
      <Patchbay />
      <Outro />
    </main>
  );
}
