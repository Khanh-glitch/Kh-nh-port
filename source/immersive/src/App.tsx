import { useCallback, useEffect, useRef, useState } from 'react';
import { startCockpit, type CockpitHandle, type CockpitMode } from './cockpit/Cockpit';
import { Triad } from './triad/Triad';
import { portfolio, works } from './triad/data';

type JumpState = 'idle' | 'charging' | 'flash';

const IS_EMBEDDED = typeof window !== 'undefined' && window.parent !== window;

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<CockpitHandle | null>(null);
  const triadRef = useRef<Triad | null>(null);
  const timers = useRef<number[]>([]);
  const [progress, setProgress] = useState(0.02);
  const [label, setLabel] = useState('Đang mở không gian');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [mode, setMode] = useState<CockpitMode>('dock');
  const [selected, setSelected] = useState(portfolio.home_order[0]);
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  const [islandGate, setIslandGate] = useState({ ready: !IS_EMBEDDED, progress: IS_EMBEDDED ? 0 : 100 });
  const [jump, setJump] = useState<JumpState>('idle');

  const readyRef = useRef(false);
  const gateRef = useRef(islandGate);
  const jumpRef = useRef<JumpState>('idle');
  readyRef.current = ready;
  gateRef.current = islandGate;
  jumpRef.current = jump;

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const engage = useCallback(() => {
    if (!readyRef.current || !gateRef.current.ready || jumpRef.current !== 'idle') return;
    clearTimers();
    jumpRef.current = 'charging';
    setJump('charging');
    handle.current?.setMode('dock');
    handle.current?.setWarp(true);
    if (IS_EMBEDDED) {
      window.parent.postMessage({ type: 'ORBITA_SPACE_ENGAGE' }, window.location.origin);
    }
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const spoolMs = reduced ? 250 : 1650;
    const flashMs = reduced ? 40 : 480;
    timers.current.push(
      window.setTimeout(() => {
        jumpRef.current = 'flash';
        setJump('flash');
        timers.current.push(
          window.setTimeout(() => {
            handle.current?.setWarp(false);
            if (IS_EMBEDDED) {
              window.parent.postMessage({ type: 'ORBITA_SPACE_WARP_COMPLETE' }, window.location.origin);
            } else {
              jumpRef.current = 'idle';
              setJump('idle');
            }
          }, flashMs),
        );
      }, spoolMs),
    );
  }, [clearTimers]);

  useEffect(() => {
    if (IS_EMBEDDED) {
      window.parent.postMessage({ type: 'ORBITA_SPACE_HTML_ALIVE' }, window.location.origin);
    }
    if (!host.current) return;
    const triad = new Triad();
    triadRef.current = triad;
    triad.onChange = () => {
      setSelected(triad.state.selected);
      setLang(triad.state.lang);
    };
    triad.onLaunch = () => engage();

    const h = startCockpit(host.current, {
      triad,
      onProgress: (r, l) => {
        setProgress(r);
        setLabel(l);
      },
      onReady: () => {
        readyRef.current = true;
        setReady(true);
        (window as unknown as { __orbitaSpacePainted?: boolean }).__orbitaSpacePainted = true;
        window.dispatchEvent(new Event('ORBITA_SPACE_LOCAL_PAINTED'));
        if (IS_EMBEDDED) {
          const stats = h.getStats();
          window.parent.postMessage(
            {
              type: 'ORBITA_SPACE_FRAME_READY',
              renderedFrames: stats.frames,
              programCount: stats.programs,
            },
            window.location.origin,
          );
        }
      },
      onMode: (m) => {
        setMode(m);
        triad.setFocus(m);
      },
      onFail: (reason) => {
        setFailed(reason);
        window.dispatchEvent(new Event('ORBITA_SPACE_LOCAL_FAILED'));
        if (IS_EMBEDDED) {
          window.parent.postMessage({ type: 'ORBITA_SPACE_RENDERER_FAILED', reason }, window.location.origin);
        }
      },
    });
    handle.current = h;
    (window as unknown as { __hx9?: unknown }).__hx9 = { cockpit: h, triad, engage };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; ready?: boolean; progress?: number };
      if (data?.type === 'ORBITA_SPACE_READY') {
        const nextReady = data.ready === true;
        const nextProg = Math.max(0, Math.min(100, Number(data.progress) || 0));
        setIslandGate((prev) =>
          prev.ready === nextReady && prev.progress === nextProg ? prev : { ready: nextReady, progress: nextProg },
        );
        triad.setIslandGate(nextReady, nextProg);
      } else if (data?.type === 'ORBITA_READING_TOGGLE') {
        h.setMode(h.getMode() === 'dock' ? 'all' : 'dock');
      } else if (data?.type === 'ORBITA_SPACE_ENTER_KEY') {
        engage();
      } else if (data?.type === 'ORBITA_SPACE_RETIRE') {
        clearTimers();
        h.dispose();
        window.parent.postMessage({ type: 'ORBITA_SPACE_RELEASED' }, window.location.origin);
      }
    };
    window.addEventListener('message', onMessage);

    return () => {
      clearTimers();
      window.removeEventListener('message', onMessage);
      h.dispose();
      handle.current = null;
    };
  }, [clearTimers, engage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' || e.repeat || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || target.closest('button,a,input,textarea,select,[role="button"]'))) return;
      if (!readyRef.current || !gateRef.current.ready || jumpRef.current !== 'idle') return;
      e.preventDefault();
      engage();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engage]);

  const order = portfolio.home_order;
  const at = order.indexOf(selected);
  const go = (d: number) => triadRef.current?.select(order[(Math.max(0, at) + d + order.length) % order.length]);
  const vi = lang === 'vi';
  const sel = works.get(selected);
  const canLaunch = ready && islandGate.ready && jump === 'idle';

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#02040a]"
      data-space-painted={ready ? 'true' : 'false'}
      data-island-ready={islandGate.ready ? 'true' : 'false'}
      data-jump={jump}
    >
      <div ref={host} className="absolute inset-0" />

      <p className="hx-sr" role="status" aria-live="polite">
        {ready ? `${portfolio.person.name}. ${portfolio.person.role.vi}. ${sel?.title[lang] ?? ''}` : label}
      </p>

      {/* minimal controls: the displays themselves carry all content */}
      <div className="hx-dock pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3" data-on={ready && jump === 'idle'}>
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          <button type="button" className="hx-btn" aria-label={vi ? 'Tác phẩm trước' : 'Previous work'} onClick={() => go(-1)}>‹</button>
          <div className="flex items-center gap-1.5 px-1" role="group" aria-label={vi ? 'Chọn tác phẩm' : 'Select work'}>
            {order.map((id, i) => (
              <button
                key={id}
                type="button"
                className="hx-dot"
                data-on={id === selected}
                aria-label={works.get(id)?.title[lang]}
                onClick={() => triadRef.current?.select(id)}
                style={{ transitionDelay: `${i * 10}ms` }}
              />
            ))}
          </div>
          <button type="button" className="hx-btn" aria-label={vi ? 'Tác phẩm kế tiếp' : 'Next work'} onClick={() => go(1)}>›</button>
          <span className="mx-1 h-4 w-px bg-white/20" />
          <button type="button" className="hx-btn" onClick={() => handle.current?.setMode(mode === 'dock' ? 'all' : 'dock')}>
            {mode === 'dock' ? (vi ? 'Cả ba màn' : 'All displays') : (vi ? 'Buồng lái' : 'Cockpit')}
          </button>
          {IS_EMBEDDED && (
            <>
              <span className="mx-1 h-4 w-px bg-white/20" />
              <span className="energy-gate inline-flex">
                <button
                  type="button"
                  className="hx-btn hx-btn-launch btn-primary"
                  disabled={!canLaunch}
                  onClick={engage}
                >
                  {jump !== 'idle'
                    ? (vi ? 'Đang khởi hành…' : 'Launching…')
                    : islandGate.ready
                      ? (vi ? 'Khởi hành ORBITA ↗' : 'Enter ORBITA ↗')
                      : (vi ? 'Đang mở đảo…' : 'Preparing island…')}
                </button>
              </span>
            </>
          )}
        </div>
      </div>

      <div
        className="hx-veil absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#02040a]"
        data-done={ready || !!failed}
        aria-hidden={ready}
      >
        <div className="text-[11px] font-extrabold tracking-[.5em] text-[#ff9a3c]">HX—9 · ORBITA</div>
        <div className="text-2xl font-extrabold tracking-wide text-white">LÊ QUỐC KHÁNH</div>
        <div className="hx-bar h-[3px] w-64 overflow-hidden rounded bg-white/10">
          <i style={{ transform: `scaleX(${progress})`, width: '100%' }} />
        </div>
        <div className="text-xs tracking-[.2em] text-slate-400 uppercase">{label}</div>
      </div>

      <div className="hx-flash pointer-events-none absolute inset-0 z-25" data-on={jump === 'flash'} aria-hidden="true" />

      {failed && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#02040a] p-8 text-center">
          <div className="text-xl font-extrabold text-white">Không thể khởi tạo buồng lái 3D</div>
          <div className="max-w-md text-sm text-slate-400">Trình duyệt của bạn cần hỗ trợ WebGL để hiển thị HX—9. Hãy bật tăng tốc phần cứng hoặc thử Chrome / Edge / Safari mới.</div>
          <div className="text-xs text-slate-600">{failed}</div>
        </div>
      )}
    </div>
  );
}
