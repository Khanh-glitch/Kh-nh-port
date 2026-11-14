import { useCallback, useEffect, useRef, useState } from 'react';
import SpaceScene from './components/SpaceScene';
import { CockpitFrame, Compass, Plx, Radar, Reticle, SpeedGauge, TargetMarker, TopHud } from './components/Cockpit';
import { Brief, Comms, Console, Cta, Experience, Facts, LangToggle, PilotPhoto, Projects, Stack } from './components/Panels';
import { profile, ui, type Lang } from './data/profile';
import { flight } from './lib/flight';
import { useViewport } from './lib/useViewport';

type Jump = 'idle' | 'charging' | 'flash' | 'notice';

export default function App() {
  const vp = useViewport();
  const [lang, setLang] = useState<Lang>('vi');
  const [live] = useState(true);
  const [jump, setJump] = useState<Jump>('idle');
  const [gate, setGate] = useState({ready:false,enterable:false,progress:0});
  const [spacePainted, setSpacePainted] = useState(false);
  const timers = useRef<number[]>([]);
  const jumpState = useRef({ charging: false, startedAt: 0, flashed: false });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'vi' ? `${profile.name} — Buồng lái Portfolio` : `${profile.name} — Portfolio Cockpit`;
  }, [lang]);

  // Fade the original full-quality HUD ON TOP of the real first space frame,
  // not a timer or a fake boot screen. This leaves the finished HUD identical.
  useEffect(() => {
    const ready=()=>setSpacePainted(true);
    if ((window as Window & {__orbitaSpacePainted?:boolean}).__orbitaSpacePainted)
      ready();
    window.addEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);
    return ()=>window.removeEventListener('ORBITA_SPACE_LOCAL_PAINTED',ready);
  },[]);

  // The cockpit is the FIRST visible screen. Do not stack a second
  // text-heavy boot/loading overlay above the spaceship or energy ring.
  useEffect(() => {
    flight.speed = flight.reduced ? 0.4 : 6;
  }, []);

  /** Minimum authored warp read: the acceleration must be seen, never skipped. */
  const minimumWarp = () => (flight.reduced ? 250 : 900);

  const flash = useCallback(() => {
    const j = jumpState.current;
    if (!j.charging || j.flashed) return;
    j.flashed = true;
    setJump('flash');
    timers.current.push(
      window.setTimeout(() => {
        flight.warp = false;
        if (window.parent !== window) {
          window.parent.postMessage({type:'ORBITA_SPACE_WARP_COMPLETE'},window.location.origin);
        } else {
          setJump('notice');
        }
      }, 520),
    );
  }, []);

  /**
   * The jump fires on the first frame where BOTH hold: the authored acceleration
   * has been visible for its minimum, and the island has reported its reveal
   * frame fully resident (assembly sealed, shader programs linked for the
   * default framebuffer, drawing buffer already at the ratio the visitor will
   * see). It never fires on a fixed timer any more — that fixed 1900 ms lead is
   * exactly what used to drop the visitor into a still-building island and
   * freeze the first seconds of the portfolio.
   */
  const tryFlash = useCallback(() => {
    const j = jumpState.current;
    if (!j.charging || j.flashed) return;
    if (!flight.revealReady) return;
    if (performance.now() - j.startedAt < minimumWarp()) return;
    flash();
  }, [flash]);

  useEffect(() => {
    const onMessage=(event: MessageEvent)=>{
      if(event.source!==window.parent || event.origin!==window.location.origin)return;
      const data=event.data as {type?:string;ready?:boolean;enterable?:boolean;progress?:number};
      if(data?.type!=='ORBITA_SPACE_READY')return;
      const progress=Math.max(0,Math.min(100,Number(data.progress)||0));
      // A parent build that only reports `ready` still gates correctly: treat
      // that single verdict as both, so the CTA can never be stuck disabled.
      const enterable=data.enterable===true||data.ready===true;
      const ready=data.ready===true;
      // Real measured island loading drives the approach, the energy ring and
      // the distance readout.
      flight.loadTarget=progress/100;
      flight.revealReady=ready;
      setGate({ready,enterable,progress});
      tryFlash();
    };
    window.addEventListener('message',onMessage);
    return ()=>window.removeEventListener('message',onMessage);
  },[tryFlash]);

  // Opened directly instead of embedded by the island: there is no parent to
  // report loading, so the cockpit's own real first space frame is the only
  // honest gate available.
  useEffect(() => {
    if (window.parent !== window || !spacePainted) return;
    flight.loadTarget = 1;
    flight.revealReady = true;
    setGate({ ready: true, enterable: true, progress: 100 });
    tryFlash();
  }, [spacePainted, tryFlash]);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  /** Primary action: spool up, close the distance with real loading, jump. */
  const engage = useCallback(() => {
    if (jump === 'charging' || jump === 'flash' || !gate.enterable) return;
    clearTimers();
    const j = jumpState.current;
    j.charging = true;
    j.startedAt = performance.now();
    j.flashed = false;
    setJump('charging');
    flight.warp = true;
    window.parent.postMessage({type:'ORBITA_SPACE_ENGAGE'},window.location.origin);
    // Safety net for a slow message cadence: re-check just after the authored
    // minimum rather than waiting for the next progress post.
    timers.current.push(window.setTimeout(tryFlash, minimumWarp() + 40));
  }, [jump,gate.enterable,tryFlash]);

  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        flight.warp = false;
        flight.revealReady = false;
        jumpState.current.charging = false;
        setJump('idle');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setJump((j) => (j === 'notice' ? 'idle' : j));
    };
    window.addEventListener('pageshow', onShow);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pageshow', onShow);
      window.removeEventListener('keydown', onKey);
      clearTimers();
      flight.warp = false;
      jumpState.current.charging = false;
    };
  }, []);

  const jumping = jump === 'charging' || jump === 'flash';

  return (
    <div className="app" data-live={live} data-jump={jump}
      data-space-painted={spacePainted}>
      <SpaceScene />
      <div className="vignette" aria-hidden="true" />

      {vp.mode === 'cockpit' ? (
        <>
          <Reticle />
          <TargetMarker lang={lang} />
          <CockpitFrame W={vp.W} H={vp.H} />
          <main className="stage" style={{ ['--extra' as string]: `${Math.max(0, vp.H - 810) / 16}rem` }}>
            <TopHud lang={lang} setLang={setLang} />
            <Compass />

            {/* nameplate + primary action come first in reading / tab order */}
            <div className="dash-centre">
              <Console lang={lang} delay={60} onEngage={engage} jumping={jumping} entryReady={gate.enterable} entryProgress={gate.progress} />
            </div>

            <Plx depth={0.6} className="col col-left">
              <PilotPhoto lang={lang} delay={150} />
              <Facts lang={lang} delay={330} />
            </Plx>

            <Plx depth={0.32} className="centre">
              <Brief lang={lang} delay={520} />
            </Plx>

            <Plx depth={0.6} className="col col-right">
              <Experience lang={lang} delay={240} />
              <Projects lang={lang} delay={420} />
            </Plx>

            <div className="dash-left">
              <Stack lang={lang} delay={600} />
            </div>
            <div className="dash-right">
              <Comms lang={lang} delay={680} />
            </div>
            <SpeedGauge lang={lang} delay={760} />
            <Radar lang={lang} delay={760} />
          </main>
        </>
      ) : (
        <div className="compact">
          <header className="c-top">
            <div className="tophud-group">
              <span className="badge">{profile.callsign}</span>
              <span className="avail">
                <span className="dot" aria-hidden="true" />
                {profile.availability[lang]}
              </span>
            </div>
            <LangToggle lang={lang} setLang={setLang} />
          </header>
          <main className="c-main">
            <div className="span-2">
              <PilotPhoto lang={lang} delay={100} />
            </div>
            <div className="span-2">
              <Brief lang={lang} delay={200} />
            </div>
            <Facts lang={lang} delay={280} />
            <div className="o-exp">
              <Experience lang={lang} delay={340} />
            </div>
            <div className="o-prj">
              <Projects lang={lang} delay={400} />
            </div>
            <div className="o-stack">
              <Stack lang={lang} delay={460} />
            </div>
            <div className="span-2 o-comms">
              <Comms lang={lang} delay={520} />
            </div>
          </main>
          <footer className="c-console">
            <div className="c-console-inner">
              <h1 className="name">{profile.name}</h1>
              <Cta lang={lang} onEngage={engage} jumping={jumping} entryReady={gate.enterable} entryProgress={gate.progress} />
            </div>
          </footer>
        </div>
      )}

      {jump === 'notice' && (
        <div className="holo notice" role="alert">
          <h2>{ui.noticeTitle[lang]}</h2>
          <p>{ui.noticeBody[lang]}</p>
          <button type="button" onClick={() => setJump('idle')}>
            {ui.dismiss[lang]}
          </button>
        </div>
      )}
      <div className="flash" aria-hidden="true" />

    </div>
  );
}
