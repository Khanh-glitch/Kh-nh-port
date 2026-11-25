import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ScrollTrigger, scrollToPosition, reduced } from '../lib/scroll';
import { SELECTED_WORK, PROJECT_CHANNELS as channels, PROJECT_ORDER as allIds, PROJECT_SOURCE_NOTES as sourceNotes } from '../data';

export default function SelectedWork() {
  const [selectedId, setSelectedId] = useState<string>(allIds[0]);
  const [details, setDetails] = useState(false);
  const root = useRef<HTMLElement>(null);
  const pin = useRef<ScrollTrigger | null>(null);
  const selectedRef = useRef(selectedId);
  const gesture = useRef<{x:number; y:number} | null>(null);
  const channel = channels.find(item => (item.ids as readonly string[]).includes(selectedId))!;
  const work = SELECTED_WORK.find(item => item.id === selectedId)!;
  const position = allIds.indexOf(work.id);
  useEffect(() => {
    if (!root.current) return;
    // The section stays one screen tall: like the original Events sequence,
    // vertical page progress advances a horizontal sequence of projects.
    const media = window.matchMedia('(min-height: 501px)');
    const install = () => {
      pin.current?.kill(); pin.current = null;
      if (!media.matches || !root.current) return;
      pin.current = ScrollTrigger.create({
        trigger: root.current, start: 'top top',
        end: () => '+=' + Math.round(Math.min(420, Math.max(180, window.innerHeight * .45)) * (allIds.length - 1)),
        pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: trigger => {
          root.current?.style.setProperty('--project-progress', String(reduced ? Math.round(trigger.progress * (allIds.length - 1)) : trigger.progress * (allIds.length - 1)));
          root.current?.style.setProperty('--project-progress-ratio', String(trigger.progress));
          const id = allIds[Math.max(0, Math.min(allIds.length - 1, Math.round(trigger.progress * (allIds.length - 1))))];
          if (selectedRef.current !== id) { selectedRef.current = id; setSelectedId(id); setDetails(false); }
        },
      });
      ScrollTrigger.refresh();
    };
    install(); media.addEventListener('change', install);
    return () => { media.removeEventListener('change', install); pin.current?.kill(); pin.current = null; };
  }, []);
  const frameRail = useRef<HTMLDivElement>(null);
  const frames = useRef<Record<string,HTMLButtonElement | null>>({});
  useEffect(() => {
    const rail=frameRail.current, frame=frames.current[selectedId];
    if (!rail || !frame) return;
    const r=rail.getBoundingClientRect(), f=frame.getBoundingClientRect();
    rail.scrollTo({left:rail.scrollLeft+f.left-r.left-(rail.clientWidth-frame.clientWidth)/2,behavior:'auto'});
  },[selectedId]);
  const choose = (id:string) => {
    const index = allIds.indexOf(id);
    if (index < 0) return;
    selectedRef.current = id; setSelectedId(id); setDetails(false);
    root.current?.style.setProperty('--project-progress', String(index));
    root.current?.style.setProperty('--project-progress-ratio', String(index / (allIds.length - 1)));
    const trigger = pin.current;
    if (trigger && root.current && Math.abs(root.current.getBoundingClientRect().top) < 4) {
      scrollToPosition(trigger.start + (trigger.end - trigger.start) * index / (allIds.length - 1));
    }
  };
  const changeProject = (direction:number) => choose(allIds[(position + direction + allIds.length) % allIds.length]);
  const startSwipe = (event:PointerEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button,a,input')) return;
    gesture.current = {x:event.clientX,y:event.clientY};
  };
  const endSwipe = (event:PointerEvent<HTMLElement>) => {
    const start = gesture.current; gesture.current = null;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) changeProject(dx < 0 ? 1 : -1);
  };

  return <section ref={root} id="selected-work" className="project-screen" aria-labelledby="work-title" style={{'--project-accent':channel.color,'--project-on-accent':channel.id==='games'?'#efe9dd':'#0d0d0c','--project-title':channel.id==='games'?'#efe9dd':channel.color} as CSSProperties}>
    <div className="project-screen-inner">
      <header className="project-screen-header">
        <div><p className="mono project-eyebrow"><span aria-hidden="true">●</span> LQK · SELECTED WORK</p><h2 id="work-title" className="narrow">DỰ ÁN</h2></div>
        <div className="project-screen-counter mono">CUỘN ↓ · {String(position+1).padStart(2,'0')} / 08</div>
      </header>
      <div role="group" aria-label="Chọn lĩnh vực dự án" className="project-screen-channels">
        {channels.map(item => <button key={item.id} type="button" aria-label={item.title} aria-pressed={channel.id===item.id} onClick={() => choose(item.ids[0])} style={{'--channel-color':item.color,'--channel-ink':item.id==='games'?'#efe9dd':'#0d0d0c'} as CSSProperties}>
          <span className="mono">CH{item.number}</span><strong>{item.id==='video' ? 'Video' : item.title}</strong>
        </button>)}
      </div>

      <article aria-labelledby="selected-project-title" className="project-screen-stage" onPointerDown={startSwipe} onPointerUp={endSwipe} onPointerCancel={() => { gesture.current=null; }}>
        <div className="project-screen-visual">
          <div className="project-screen-caption mono"><span>● CH{channel.number} · {work.category}</span><span>{String(position+1).padStart(2,'0')} / 08</span></div>
          <div className="project-screen-picture">
            <div className="project-screen-track">
              {allIds.map(id => {const item=SELECTED_WORK.find(project => project.id===id)!;return <div key={id} className="project-screen-slide" aria-hidden={id!==selectedId}>
                {item.image ? <img loading="lazy" src={`../portfolio/${item.image}`} alt="" draggable={false} decoding="async" /> : <div className="project-concept"><span className="mono">Ý TƯỞNG / QUY TRÌNH SỰ KIỆN</span><strong className="narrow">BRIEF<br />→ BOQ<br />→ BÁO GIÁ</strong><span className="mono">CHƯA CÓ SẢN PHẨM CÔNG KHAI</span></div>}
              </div>})}
            </div>
          </div>
          <div className="project-scroll-progress" aria-hidden="true"><span /></div>
        </div>
        <div className="project-screen-info">
          <div className="project-screen-meta mono"><span>{work.category}</span><span>{String(position+1).padStart(2,'0')} / 08</span></div>
          <h3 aria-live="polite" id="selected-project-title" className="narrow">{work.title}</h3>
          <div className="project-screen-rule" />
          <div className="project-screen-copy" key={`${work.id}-${details}`}>
            {details ? <><p className="mono project-label">PHẦN VIỆC</p><p>{work.detail}</p>{sourceNotes[work.id] && <p className="project-source">{sourceNotes[work.id]}</p>}</> : <><p className="mono project-label">VAI TRÒ</p><p className="project-role">{work.role}</p><p className="mono project-label">ĐIỂM ĐÁNG CHÚ Ý</p><p>{work.result}</p></>}
          </div>
          <div className="project-screen-actions">
            <button type="button" aria-pressed={details} onClick={() => setDetails(!details)}>{details ? '← Tổng quan' : 'Chi tiết +'}</button>
            {work.url ? <a href={work.url} target="_blank" rel="noopener noreferrer">{work.label} ↗<span className="sr-only"> (mở tab mới)</span></a> : <span>Chưa có link công khai</span>}
          </div>
        </div>
      </article>

      <div className="project-screen-bottom">
        <button type="button" onClick={() => changeProject(-1)} aria-label="Dự án trước" className="project-arrow">←</button>
        <div ref={frameRail} className="project-frames" role="group" aria-label="Chọn dự án">
          {allIds.map((id,i) => {const item=SELECTED_WORK.find(project => project.id===id)!;return <button key={id} ref={node => { frames.current[id]=node; }} type="button" aria-label={item.title} aria-pressed={id===selectedId} onClick={() => choose(id)} title={item.title}>
            <span className="mono" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><span className="narrow" aria-hidden="true">{item.title}</span>
          </button>})}
        </div>
        <button type="button" onClick={() => changeProject(1)} aria-label="Dự án tiếp theo" className="project-arrow">→</button>
      </div>
      <p className="mono project-screen-hint">CUỘN DỌC ĐỂ CHUYỂN DỰ ÁN · HOẶC VUỐT NGANG</p>
    </div>
  </section>;
}
