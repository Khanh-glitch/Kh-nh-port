import type { Paint } from './Triad';
import {
  C, font, text, fit, wrap, truncate, measure, icon, chip, rr, chamfer, cover, ease, alpha, mix,
} from './draw';
import {
  portfolio, works, sections, media, social, statuses, basisLabels, sectionColors, iconPaths, ui, type Work,
} from './data';

const ARROW = 'M7 17 17 7M8 7h9v9';
const arrow = (c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, lw = 2.2) => icon(c, ARROW, x, y, size, color, lw);
const sectionColor = (id: string) => sectionColors[id] ?? C.amber;
const grad = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
};

function rail(p: Paint, code: string, label: string, accent: string) {
  const { c, w } = p;
  text(c, code, 48, 54, 15, accent, 800, 'left', 3);
  const cw = measure(c, code, 15, 800, 3);
  text(c, label, 48 + cw + 18, 54, 15, C.mute, 700, 'left', 3);
  c.fillStyle = grad(c, 48, 0, w - 48, 0, [[0, alpha(accent, 0.7)], [0.5, 'rgba(150,196,224,.16)'], [1, 'rgba(150,196,224,0)']]);
  c.fillRect(48, 66, w - 96, 1.5);
}

// ═════════════════════════════════════════════════════════════════════════
// DISPLAY 01 · IDENTITY  (left)
// ═════════════════════════════════════════════════════════════════════════
export function paintIdentity(p: Paint) {
  const { c, w, tx, regions, s } = p;
  c.drawImage(p.backdrop, 0, 0);
  const person = portfolio.person;
  rail(p, 'HX—9 / 01', tx(ui.d1), C.cyan);
  chip(c, tx(ui.verified), w - 48, 34, 11.5, C.mint, { align: 'right', dot: true, h: 26, fill: 'rgba(109,255,194,.07)' });

  // portrait · chamfered optical frame with holographic scan
  const px = 48, py = 86, pw = 284, ph = 318;
  c.save();
  chamfer(c, px, py, pw, ph, 28, 10);
  c.fillStyle = grad(c, px, py, px + pw, py + ph, [[0, '#d6efff'], [0.34, '#3b5668'], [0.7, '#16222d'], [1, C.amber]]);
  c.shadowColor = 'rgba(143,227,255,.35)'; c.shadowBlur = 26;
  c.fill();
  c.shadowBlur = 0;
  chamfer(c, px + 4, py + 4, pw - 8, ph - 8, 25, 8);
  c.clip();
  c.fillStyle = '#17232e'; c.fillRect(px, py, pw, ph);
  const img = p.img('portrait');
  if (img) cover(c, img, px, py, pw, ph, [0.5, 0.34], 1.08);
  c.fillStyle = 'rgba(0,10,20,.16)';
  for (let y = py; y < py + ph; y += 4) c.fillRect(px, y, pw, 1.3);
  c.fillStyle = grad(c, px, py, px + pw, py + ph, [[0, 'rgba(143,227,255,.2)'], [0.45, 'rgba(143,227,255,0)'], [1, 'rgba(255,154,60,.2)']]);
  c.fillRect(px, py, pw, ph);
  c.fillStyle = grad(c, 0, py + ph - 90, 0, py + ph, [[0, 'rgba(3,8,14,0)'], [1, 'rgba(3,8,14,.92)']]);
  c.fillRect(px, py + ph - 90, pw, 90);
  text(c, 'ID-01 · ' + tx(ui.pilotCaption), px + 20, py + ph - 20, 12, C.amberHi, 800, 'left', 2.2);
  c.restore();

  // name block
  const words = person.name.split(' ');
  const last = words.pop()!;
  const first = words.join(' ');
  const nx = 368;
  const size = fit(c, first, nx, 184, 600, 80, C.ink, 800, 'left', -1.5);
  c.save();
  c.shadowColor = 'rgba(255,154,60,.45)'; c.shadowBlur = 24;
  c.font = font(size, 800);
  (c as any).letterSpacing = '-1.5px';
  c.fillStyle = grad(c, nx, 0, nx + 360, 0, [[0, C.amber], [1, C.amberHi]]) as any;
  c.textAlign = 'left';
  c.fillText(last, nx, 184 + size * 0.94);
  c.restore();
  c.fillStyle = C.amber; c.fillRect(nx, 184 + size * 0.94 + 22, 74, 3.5);
  fit(c, tx(person.role), nx, 184 + size * 0.94 + 58, 610, 22, C.cyan, 700, 'left', 0.2);
  wrap(c, tx(person.lead), nx, 184 + size * 0.94 + 100, 616, 23, 32, '#c9d8e3', 500, 3);

  // discipline radar
  const secs = portfolio.sections;
  const max = Math.max(...secs.map((x) => x.work_ids.length));
  const activeSection = works.get(s.selected)?.section;
  const cx = 214, cy = 582, R = 88;
  const ang = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / secs.length;
  c.save();
  c.strokeStyle = 'rgba(150,196,224,.14)'; c.lineWidth = 1.2;
  for (let k = 1; k <= 4; k++) {
    c.beginPath();
    secs.forEach((_, i) => { const r = (R * k) / 4; const x = cx + Math.cos(ang(i)) * r, y = cy + Math.sin(ang(i)) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.closePath(); c.stroke();
  }
  secs.forEach((_, i) => { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang(i)) * R, cy + Math.sin(ang(i)) * R); c.stroke(); });
  const val = (i: number) => R * (0.2 + 0.8 * (secs[i].work_ids.length / max));
  c.beginPath();
  secs.forEach((_, i) => { const x = cx + Math.cos(ang(i)) * val(i), y = cy + Math.sin(ang(i)) * val(i); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.closePath();
  c.fillStyle = grad(c, cx - R, cy - R, cx + R, cy + R, [[0, 'rgba(255,154,60,.42)'], [1, 'rgba(143,227,255,.22)']]);
  c.shadowColor = C.amber; c.shadowBlur = 18; c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = C.amberHi; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke();
  secs.forEach((sec, i) => {
    const col = sectionColor(sec.id), on = sec.id === activeSection || s.discipline === sec.id;
    const vx = cx + Math.cos(ang(i)) * val(i), vy = cy + Math.sin(ang(i)) * val(i);
    c.beginPath(); c.arc(vx, vy, on ? 7 : 4.5, 0, Math.PI * 2); c.fillStyle = col; c.shadowColor = col; c.shadowBlur = on ? 16 : 6; c.fill(); c.shadowBlur = 0;
    const bx = cx + Math.cos(ang(i)) * (R + 28), by = cy + Math.sin(ang(i)) * (R + 28);
    c.beginPath(); c.arc(bx, by, 13, 0, Math.PI * 2);
    c.fillStyle = on ? col : alpha(col.length === 7 ? col : '#ffffff', 0.14); c.fill();
    c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
    text(c, String(i + 1), bx, by + 5, 14, on ? '#06101a' : col, 800, 'center');
  });
  c.restore();
  text(c, String(secs.reduce((n, x) => n + x.work_ids.length, 0)), cx, cy + 9, 30, C.ink, 800, 'center');
  text(c, tx(ui.works), cx, cy + 27, 10.5, C.mute, 700, 'center', 2);

  // discipline list (click = filter)
  const lx = 438, lw = 546;
  text(c, '//', lx, 466, 14, C.amber, 800);
  text(c, tx(ui.discipline) + ' · ' + String(secs.length).padStart(2, '0'), lx + 26, 466, 13, C.mute, 800, 'left', 3);
  secs.forEach((sec, i) => {
    const y = 484 + i * 38, hot = p.hot('disc:' + sec.id), on = sec.id === activeSection || s.discipline === sec.id;
    const col = sectionColor(sec.id);
    regions.push({ x: lx, y, w: lw, h: 34, id: 'disc:' + sec.id, kind: 'discipline', data: sec.id, cursor: 'pointer' });
    if (hot || on) {
      rr(c, lx, y, lw, 34, 9);
      c.fillStyle = hot ? 'rgba(143,227,255,.12)' : 'rgba(255,154,60,.10)'; c.fill();
      c.fillStyle = col; c.fillRect(lx, y + 6, 3.5, 24);
    }
    c.beginPath(); c.arc(lx + 28, y + 18, 12, 0, Math.PI * 2);
    c.fillStyle = alpha(col, 0.16); c.fill(); c.strokeStyle = col; c.lineWidth = 1.4; c.stroke();
    text(c, String(i + 1), lx + 28, y + 23, 13, col, 800, 'center');
    fit(c, tx(sec.label), lx + 54, y + 24, 230, 20, on ? C.ink : '#dfeaf2', 700);
    const bx = lx + 300, bw = 180;
    rr(c, bx, y + 14, bw, 8, 4); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
    rr(c, bx, y + 14, Math.max(8, (bw * sec.work_ids.length) / max), 8, 4);
    c.fillStyle = grad(c, bx, 0, bx + bw, 0, [[0, col], [1, mix(col, '#ffffff', 0.35)]]); c.fill();
    text(c, String(sec.work_ids.length).padStart(2, '0'), lx + lw - 14, y + 24, 19, C.amberHi, 800, 'right');
  });

  // education
  c.fillStyle = 'rgba(150,196,224,.2)'; c.fillRect(48, 716, p.w - 96, 1);
  const edu = tx(portfolio.person.education);
  fit(c, edu, 48, 735, p.w - 96, 14, C.dim, 600, 'left', 0.2, 10);
}

// ═════════════════════════════════════════════════════════════════════════
// DISPLAY 02 · SELECTED WORKS  (centre)
// ═════════════════════════════════════════════════════════════════════════
const HERO = { x: 56, y: 124, w: 864, h: 520 };

function titleBlock(c: CanvasRenderingContext2D, title: string, x: number, baseline: number, maxW: number) {
  if (measure(c, title, 72, 800, -1.5) <= maxW) {
    text(c, title, x, baseline, 72, '#fff', 800, 'left', -1.5);
    return baseline - 62;
  }
  const words = title.split(' ');
  let best = 1, diff = 1e9;
  for (let i = 1; i < words.length; i++) {
    const a = measure(c, words.slice(0, i).join(' '), 58, 800, -1), b = measure(c, words.slice(i).join(' '), 58, 800, -1);
    if (Math.abs(a - b) < diff) { diff = Math.abs(a - b); best = i; }
  }
  const l1 = words.slice(0, best).join(' '), l2 = words.slice(best).join(' ');
  fit(c, l1, x, baseline - 62, maxW, 58, '#fff', 800, 'left', -1);
  fit(c, l2, x, baseline, maxW, 58, '#fff', 800, 'left', -1);
  return baseline - 118;
}

function hero(p: Paint, id: string, a: number, dx: number) {
  const { c, tx, s } = p;
  const wk = works.get(id) as Work;
  if (!wk || a <= 0.001) return;
  const { x, y, w, h } = HERO;
  const col = media[id]?.color ?? sectionColor(wk.section);
  const accent = sectionColor(wk.section);
  const img = p.img(id);
  const square = !!img && img.naturalWidth / img.naturalHeight < 1.25;
  c.save();
  c.globalAlpha = a;
  rr(c, x, y, w, h, 22); c.clip();
  c.translate(dx, 0);
  c.fillStyle = mix(col.length === 7 ? col : '#1a2a3a', '#050b13', 0.62); c.fillRect(x - 40, y, w + 80, h);
  if (img) {
    if (square) {
      const soft = p.soft(id, w, h);
      if (soft) { c.drawImage(soft, x, y, w, h); c.fillStyle = 'rgba(4,10,18,.62)'; c.fillRect(x, y, w, h); }
      const sz = 350, ix = x + w - sz - 48, iy = y + (h - sz) / 2;
      c.save();
      c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; c.shadowOffsetY = 14;
      rr(c, ix, iy, sz, sz, 16); c.fillStyle = '#0b1520'; c.fill();
      c.restore();
      c.save(); rr(c, ix, iy, sz, sz, 16); c.clip(); cover(c, img, ix, iy, sz, sz); c.restore();
      rr(c, ix, iy, sz, sz, 16); c.strokeStyle = alpha(accent.length === 7 ? accent : '#ffffff', 0.6); c.lineWidth = 2; c.stroke();
    } else {
      cover(c, img, x, y, w, h, media[id]?.focus ?? [0.5, 0.5], 1.04);
    }
  } else {
    c.fillStyle = grad(c, x, y, x + w, y + h, [[0, alpha(accent, 0.34)], [1, '#050b13']]);
    c.fillRect(x, y, w, h);
    icon(c, iconPaths[wk.section] ?? iconPaths['digital-products'], x + w - 230, y + h / 2, 260, alpha(accent, 0.3), 1.2);
  }
  c.fillStyle = grad(c, x, 0, x + w, 0, [[0, 'rgba(3,8,14,.94)'], [0.5, 'rgba(3,8,14,.62)'], [square ? 0.62 : 0.95, 'rgba(3,8,14,.04)']]);
  c.fillRect(x - 40, y, w + 80, h);
  c.fillStyle = grad(c, 0, y + h * 0.35, 0, y + h, [[0, 'rgba(3,8,14,0)'], [1, 'rgba(3,8,14,.9)']]);
  c.fillRect(x - 40, y, w + 80, h);
  // text
  const tx0 = x + 46, maxW = square ? 400 : 640;
  c.beginPath(); c.arc(tx0 + 5, y + 50, 5, 0, Math.PI * 2); c.fillStyle = accent; c.shadowColor = accent; c.shadowBlur = 14; c.fill(); c.shadowBlur = 0;
  text(c, tx(sections.get(wk.section)?.label).toUpperCase(), tx0 + 20, y + 56, 16, accent, 800, 'left', 3);
  const idx = portfolio.home_order.indexOf(id);
  if (idx >= 0) {
    text(c, String(idx + 1).padStart(2, '0'), x + w - 46, y + 60, 34, 'rgba(255,255,255,.92)', 800, 'right', -1);
    text(c, '/ 06', x + w - 46, y + 82, 13, C.mute, 700, 'right', 2);
  }
  const chipsY = y + h - 70;
  const headY = chipsY - 62;
  const tagY = headY - 54;
  if (wk.headline) wrap(c, tx(wk.headline), tx0, headY, maxW, 21, 29, '#cfdde8', 500, 2);
  if (wk.tagline) fit(c, tx(wk.tagline), tx0, tagY, maxW, 26, C.amberHi, 700);
  titleBlock(c, tx(wk.title), tx0, tagY - 46, maxW + (square ? 0 : 120));
  let cx = tx0;
  const role = truncate(c, tx(wk.role), square ? 392 : 560, 15, 700);
  const r1 = chip(c, role, cx, chipsY, 15, C.cyan, { fill: 'rgba(8,20,32,.75)', weight: 700, track: 0.4, padX: 14, h: 34 });
  cx += r1.w + 10;
  if (!square) {
    const st = statuses[wk.status]?.[s.lang === 'vi' ? 0 : 1];
    if (st) chip(c, st, cx, chipsY, 13, C.mint, { fill: 'rgba(8,24,22,.75)', dot: true, h: 34, track: 0.6, weight: 700 });
  }
  c.restore();
}

export function paintWorks(p: Paint) {
  const { c, w, s, tx, regions } = p;
  c.drawImage(p.backdrop, 0, 0);
  text(c, 'HX—9 / DISPLAY 02', 56, 50, 14, C.amber, 800, 'left', 3);
  text(c, tx(ui.d2), 56, 90, 32, '#fff', 800, 'left', 0.5);
  c.fillStyle = grad(c, 56, 0, w - 56, 0, [[0, 'rgba(255,154,60,.9)'], [0.35, 'rgba(150,196,224,.2)'], [1, 'rgba(150,196,224,0)']]);
  c.fillRect(56, 106, w - 112, 1.6);
  // language toggle
  const lx = w - 56 - 108, ly = 44;
  regions.push({ x: lx, y: ly, w: 108, h: 36, id: 'lang', kind: 'lang', cursor: 'pointer' });
  rr(c, lx, ly, 108, 36, 18);
  c.fillStyle = p.hot('lang') ? 'rgba(255,154,60,.22)' : 'rgba(255,255,255,.05)'; c.fill();
  c.strokeStyle = 'rgba(255,154,60,.7)'; c.lineWidth = 1.5; c.stroke();
  const vi = s.lang === 'vi';
  rr(c, vi ? lx + 4 : lx + 54, ly + 4, 50, 28, 14); c.fillStyle = C.amber; c.fill();
  text(c, 'VI', lx + 29, ly + 24, 14, vi ? '#1b0f03' : C.mute, 800, 'center', 1.5);
  text(c, 'EN', lx + 79, ly + 24, 14, vi ? C.mute : '#1b0f03', 800, 'center', 1.5);
  text(c, `${String(portfolio.home_order.length).padStart(2, '0')} ${tx(ui.featured)} · 19 ${tx(ui.works)}`, lx - 26, 76, 14, C.mute, 700, 'right', 2.2);

  // hero with cross-fade
  const e = ease(s.transition);
  if (s.transition < 1) {
    hero(p, s.prev, 1 - e, -34 * e);
    hero(p, s.selected, e, 34 * (1 - e));
  } else hero(p, s.selected, 1, 0);
  const sel = sections.get(works.get(s.selected)?.section ?? '');
  rr(c, HERO.x, HERO.y, HERO.w, HERO.h, 22);
  c.strokeStyle = alpha(sectionColor(sel?.id ?? ''), 0.8); c.lineWidth = 2.5;
  c.shadowColor = sectionColor(sel?.id ?? ''); c.shadowBlur = 18; c.stroke(); c.shadowBlur = 0;

  // thumbnails
  const tw = 260, th = 160, gx = 16, gy = 20, ox = 944, oy = 124;
  portfolio.home_order.forEach((id, i) => {
    const wk = works.get(id)!;
    const x = ox + (i % 2) * (tw + gx), y = oy + Math.floor(i / 2) * (th + gy);
    const on = id === s.selected, hot = p.hot('w:' + id);
    regions.push({ x, y, w: tw, h: th, id: 'w:' + id, kind: 'work', data: id, cursor: 'pointer' });
    const accent = sectionColor(wk.section);
    c.save();
    if (on) { c.shadowColor = C.amber; c.shadowBlur = 26; rr(c, x, y, tw, th, 16); c.fillStyle = '#000'; c.fill(); c.shadowBlur = 0; }
    rr(c, x, y, tw, th, 16); c.clip();
    c.fillStyle = '#0c1824'; c.fillRect(x, y, tw, th);
    const img = p.img(id);
    if (img) cover(c, img, x, y, tw, th, media[id]?.focus ?? [0.5, 0.5], hot || on ? 1.08 : 1);
    c.fillStyle = grad(c, 0, y, 0, y + th, [[0, 'rgba(3,8,14,.38)'], [0.45, 'rgba(3,8,14,.12)'], [1, 'rgba(3,8,14,.92)']]);
    c.fillRect(x, y, tw, th);
    if (!on && !hot) { c.fillStyle = 'rgba(3,8,14,.34)'; c.fillRect(x, y, tw, th); }
    c.fillStyle = accent; c.fillRect(x, y + th - 4, tw * (on ? 1 : 0.28), 4);
    text(c, String(i + 1).padStart(2, '0'), x + 16, y + 30, 15, on ? C.amberHi : 'rgba(255,255,255,.8)', 800, 'left', 1.5);
    const label = tx(wk.title);
    const sz = fit(c, label, x + 16, y + th - 24, tw - 56, 22, '#fff', 800, 'left', -0.3, 13);
    void sz;
    arrow(c, x + tw - 26, y + th - 31, 18, on ? C.amberHi : 'rgba(255,255,255,.65)');
    c.restore();
    rr(c, x, y, tw, th, 16);
    c.lineWidth = on ? 3.5 : 1.6;
    c.strokeStyle = on ? C.amber : hot ? C.cyan : 'rgba(170,205,228,.28)';
    c.stroke();
  });

  // footer
  let fx = 56;
  for (const k of [ui.keysSelect, ui.keysQuick, ui.keysAll, ui.keysBack]) {
    const r = chip(c, tx(k), fx, 674, 12, C.mute, { weight: 700, track: 1.6, h: 30, padX: 14, fill: 'rgba(255,255,255,.03)' });
    fx += r.w + 10;
  }
  text(c, tx(ui.tail), w - 56, 695, 14, C.amber, 800, 'right', 3.2);
}

// ═════════════════════════════════════════════════════════════════════════
// DISPLAY 03 · EVIDENCE  (right)
// ═════════════════════════════════════════════════════════════════════════
function dossier(p: Paint, id: string, a: number, dy: number) {
  const { c, w, tx, s, regions } = p;
  const wk = works.get(id) as Work;
  if (!wk || a <= 0.001) return;
  const accent = sectionColor(wk.section);
  c.save();
  c.globalAlpha = a;
  c.translate(0, dy);
  // section · year
  icon(c, iconPaths[wk.section], 64, 106, 28, accent, 1.8);
  text(c, tx(sections.get(wk.section)?.label).toUpperCase(), 90, 112, 15, accent, 800, 'left', 3);
  if (wk.year) chip(c, String(wk.year), w - 48, 92, 14, C.cyan, { align: 'right', h: 28, track: 1.4 });
  fit(c, tx(wk.title), 48, 178, w - 96, 54, '#fff', 800, 'left', -1, 28);
  if (wk.tagline) fit(c, tx(wk.tagline), 48, 214, w - 96, 22, '#9ddcff', 600);
  fit(c, tx(wk.role), 48, 246, w - 96, 19, C.amberHi, 700);
  c.fillStyle = 'rgba(150,196,224,.2)'; c.fillRect(48, 266, w - 96, 1);

  let cur = 300;
  const hasContrib = !!wk.contributions?.length;
  text(c, '//', 48, cur, 14, C.amber, 800);
  text(c, tx(hasContrib ? ui.contribution : ui.overview), 74, cur, 13, C.mute, 800, 'left', 3);
  cur += 36;
  if (hasContrib) {
    for (const item of wk.contributions!.slice(0, 4)) {
      c.save(); c.translate(56, cur - 7); c.rotate(Math.PI / 4); c.fillStyle = C.amber; c.fillRect(-4, -4, 8, 8); c.restore();
      const n = wrap(c, tx(item), 78, cur, w - 126, 20, 27, '#d6e3ec', 500, 2);
      cur += n * 27 + 11;
    }
  } else {
    const n = wrap(c, tx(wk.summary), 48, cur, w - 96, 20, 28, '#d6e3ec', 500, 4);
    cur += n * 28 + 8;
  }
  cur += 4;
  if (wk.outcome) {
    const hh = 108;
    const y0 = Math.min(cur, 470);
    rr(c, 48, y0, w - 96, hh, 14);
    c.fillStyle = 'rgba(255,154,60,.08)'; c.fill();
    c.strokeStyle = 'rgba(255,154,60,.38)'; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = C.amber; c.fillRect(48, y0 + 14, 4, hh - 28);
    text(c, tx(ui.outcome), 72, y0 + 30, 12.5, C.amber, 800, 'left', 3);
    const basis = basisLabels[wk.outcome.basis]?.[s.lang === 'vi' ? 0 : 1];
    if (basis) chip(c, basis.toUpperCase(), w - 66, y0 + 12, 11, C.mint, { align: 'right', h: 24, track: 1, fill: 'rgba(109,255,194,.06)', weight: 800 });
    wrap(c, tx(wk.outcome.text), 72, y0 + 58, w - 144, 18.5, 25, '#e3edf4', 500, 2);
    cur = y0 + hh;
  }
  // links (real destinations)
  const links = wk.links ?? [];
  let lx = 48;
  const ly = Math.min(cur + 16, 598);
  links.slice(0, 3).forEach((l, i) => {
    const label = truncate(c, l.label, 250, 17, 800);
    const bw = measure(c, label, 17, 800, 0.3) + 66;
    if (lx + bw > w - 48) return;
    const hot = p.hot('lnk:' + i);
    regions.push({ x: lx, y: ly + dy, w: bw, h: 46, id: 'lnk:' + i, kind: 'link', data: l.url, cursor: 'pointer' });
    rr(c, lx, ly, bw, 46, 12);
    c.fillStyle = hot ? C.amber : 'rgba(255,154,60,.1)'; c.fill();
    c.strokeStyle = C.amber; c.lineWidth = 1.8; c.stroke();
    text(c, label, lx + 20, ly + 29, 17, hot ? '#1b0f03' : C.amberHi, 800, 'left', 0.3);
    arrow(c, lx + bw - 28, ly + 23, 17, hot ? '#1b0f03' : C.amber);
    lx += bw + 12;
  });
  // same-discipline chips (archive navigation)
  const sec = sections.get(wk.section);
  const ry = 658;
  let rx = 48;
  text(c, tx(ui.related), rx, ry + 20, 11.5, C.dim, 800, 'left', 2.4);
  rx += measure(c, tx(ui.related), 11.5, 800, 2.4) + 18;
  for (const wid of sec?.work_ids ?? []) {
    if (wid === id) continue;
    const t = truncate(c, tx(works.get(wid)?.title), 150, 14, 700);
    const cw = measure(c, t, 14, 700, 0.2) + 24;
    if (rx + cw > w - 48) break;
    const hot = p.hot('rel:' + wid);
    regions.push({ x: rx, y: ry + dy, w: cw, h: 28, id: 'rel:' + wid, kind: 'work', data: wid, cursor: 'pointer' });
    rr(c, rx, ry, cw, 28, 14);
    c.fillStyle = hot ? alpha(accent, 0.3) : 'rgba(255,255,255,.04)'; c.fill();
    c.strokeStyle = hot ? accent : 'rgba(170,205,228,.28)'; c.lineWidth = 1.3; c.stroke();
    text(c, t, rx + 12, ry + 19, 14, hot ? '#fff' : C.mute, 700, 'left', 0.2);
    rx += cw + 8;
  }
  c.restore();
}

export function paintEvidence(p: Paint) {
  const { c, w, s, tx, regions } = p;
  c.drawImage(p.backdrop, 0, 0);
  rail(p, 'HX—9 / 03', tx(ui.d3), C.amber);
  const wk = works.get(s.selected)!;
  const st = statuses[wk.status]?.[s.lang === 'vi' ? 0 : 1];
  if (st) chip(c, st, w - 48, 34, 11.5, C.mint, { align: 'right', dot: true, h: 26, fill: 'rgba(109,255,194,.07)', weight: 800 });
  const e = ease(s.transition);
  if (s.transition < 1) {
    dossier(p, s.prev, (1 - e) * 0.9, 0);
    dossier(p, s.selected, e, 16 * (1 - e));
  } else dossier(p, s.selected, 1, 0);

  // personal channels
  text(c, tx(ui.channels), 48, 722, 11.5, C.dim, 800, 'left', 2.4);
  const bx0 = 48 + measure(c, tx(ui.channels), 11.5, 800, 2.4) + 22;
  let hotLabel = '';
  social.forEach((ch, i) => {
    const x = bx0 + i * 54, y = 700, hot = p.hot('ch:' + ch.id);
    regions.push({ x, y, w: 44, h: 44, id: 'ch:' + ch.id, kind: 'channel', data: ch.url, cursor: 'pointer' });
    c.beginPath(); c.arc(x + 22, y + 22, 21, 0, Math.PI * 2);
    c.fillStyle = hot ? C.amber : 'rgba(255,255,255,.05)'; c.fill();
    c.strokeStyle = hot ? C.amberHi : 'rgba(170,205,228,.4)'; c.lineWidth = 1.5; c.stroke();
    icon(c, iconPaths[ch.id], x + 22, y + 22, 22, hot ? '#1b0f03' : '#dfeaf2', 1.8);
    if (hot) hotLabel = ch.label;
  });
  if (hotLabel) { const lx2 = bx0 + social.length * 54 + 6; text(c, hotLabel, lx2, 729, 16, C.amberHi, 800, 'left', 0.5); arrow(c, lx2 + measure(c, hotLabel, 16, 800, 0.5) + 16, 722, 15, C.amberHi); }
}

// ═════════════════════════════════════════════════════════════════════════
// Auxiliary displays (canopy navigation, K roundel, ORBITA tag): same language
// ═════════════════════════════════════════════════════════════════════════
export function paintNav(p: Paint) {
  const { c, w, h, s, regions } = p;
  c.drawImage(p.backdrop, 0, 0);
  rail(p, 'HX—9 / NAV', 'FLIGHT CONTROL', C.amber);
  const vi = s.lang === 'vi';
  const ready = s.islandReady;
  const hot = p.hot('nav:launch');
  if (s.embedded && ready) {
    regions.push({ x: 0, y: 0, w, h, id: 'nav:launch', kind: 'launch', cursor: 'pointer' });
  }
  text(c, vi ? 'ĐIỂM ĐẾN · ORBITA' : 'DESTINATION · ORBITA', 56, 168, 52, '#fff', 800, 'left', -1);
  const statusCol = ready ? C.mint : C.amberHi;
  c.beginPath(); c.arc(64, 218, 6, 0, Math.PI * 2); c.fillStyle = statusCol; c.shadowColor = statusCol; c.shadowBlur = 14; c.fill(); c.shadowBlur = 0;
  const statusText = !s.embedded
    ? (vi ? 'TUYẾN XEM · NGHE · CHƠI ĐÃ SẴN SÀNG' : 'ROUTE WATCH · LISTEN · PLAY READY')
    : ready
      ? (vi ? 'ĐÃ SẴN SÀNG · NHẤN HOẶC ENTER ĐỂ KHỞI HÀNH' : 'READY · CLICK OR PRESS ENTER TO LAUNCH')
      : (vi ? 'ĐANG CHUẨN BỊ KHÔNG GIAN ĐẢO ORBITA' : 'PREPARING ORBITA ISLAND');
  fit(c, statusText, 82, 225, 560, 20, hot && ready ? '#fff' : statusCol, 800, 'left', 1.6, 14);
  rr(c, 56, 262, 520, 10, 5); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
  const fillW = ready ? 520 : Math.max(36, Math.round(520 * (s.islandProgress / 100)));
  rr(c, 56, 262, fillW, 10, 5); c.fillStyle = grad(c, 56, 0, 576, 0, [[0, C.amber], [1, C.cyan]]); c.fill();
  text(c, 'HX—9 · ORBITAL PORTFOLIO', 56, 330, 15, C.mute, 700, 'left', 3);
  text(c, vi ? 'XEM · NGHE · CHƠI · SỬ DỤNG' : 'WATCH · LISTEN · PLAY · USE', 56, 370, 16, C.amber, 800, 'left', 3.5);
  // destination planet
  const px = w - 210, py = 238;
  const g = c.createRadialGradient(px - 28, py - 34, 6, px, py, 96);
  g.addColorStop(0, '#ffe3bd'); g.addColorStop(0.4, '#c98a52'); g.addColorStop(1, '#2b1b13');
  c.save();
  c.strokeStyle = hot && ready ? C.amberHi : 'rgba(150,196,224,.2)'; c.lineWidth = hot && ready ? 2 : 1.2; c.setLineDash([3, 8]);
  c.beginPath(); c.arc(px, py, 150, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  c.translate(px, py); c.rotate(-0.38);
  c.strokeStyle = 'rgba(255,205,150,.5)'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, 150, 34, 0, Math.PI, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(0, 0, 78, 0, Math.PI * 2); c.fillStyle = g; c.shadowColor = 'rgba(255,154,60,.55)'; c.shadowBlur = 36; c.fill(); c.shadowBlur = 0;
  c.strokeStyle = 'rgba(255,205,150,.85)'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, 150, 34, 0, 0, Math.PI); c.stroke();
  c.restore();
}

export function paintLogo(p: Paint) {
  const { c, w, h } = p;
  c.fillStyle = '#060d15'; c.fillRect(0, 0, w, h);
  c.beginPath(); c.arc(w / 2, h / 2, 100, 0, Math.PI * 2);
  c.strokeStyle = C.amber; c.lineWidth = 8; c.shadowColor = C.amber; c.shadowBlur = 24; c.stroke(); c.shadowBlur = 0;
  text(c, 'K', w / 2, h / 2 + 52, 150, '#fff', 800, 'center', -4);
}

export function paintTagline(p: Paint) {
  const { c, w, h } = p;
  c.fillStyle = '#060d15'; c.fillRect(0, 0, w, h);
  c.fillStyle = grad(c, 0, 0, w, h, [[0, 'rgba(255,154,60,.14)'], [1, 'rgba(143,227,255,.08)']]); c.fillRect(0, 0, w, h);
  text(c, 'ORBITA', 36, 92, 56, '#eef5fa', 700, 'left', 2);
  ['XEM.', 'NGHE.', 'CHƠI.'].forEach((t, i) => {
    c.save(); c.shadowColor = 'rgba(255,154,60,.6)'; c.shadowBlur = 18;
    text(c, t, 36, 200 + i * 100, 82, C.amber, 700, 'left', 1); c.restore();
  });
}
