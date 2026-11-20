/* HX-9 · TRIAD DISPLAY SYSTEM
   The six physical GLB display surfaces are CanvasTextures painted from the
   owner's own portfolio (`redesign-cockpit-display-system`): identity, selected
   works, evidence dossier, canopy navigation, K-roundel and the MENNIVERSE tag.
   A CRT / MFD pass is chained on top of the untouched HX-9 fabrication shader,
   so the ship build, the camera and the flight code stay exactly as shipped.
   Interaction is UV ray-casting against the real meshes: no DOM projection, no
   layout per frame and no second render loop. The three recruiter screens also
   keep a visually hidden, keyboard-reachable text mirror so the same content is
   available to assistive technology (a canvas cannot be read on its own). */
import * as THREE from 'three';
import content from 'ship/content';
import { exitByLift } from 'ship/exitRules';

// Small canvas-2D toolkit shared by every display in the triad.
const C = {
    bg0: '#050b13',
    bg1: '#08121d',
    bg2: '#0c1a28',
    ink: '#eef5fa',
    mute: '#8fa6b6',
    dim: '#5d7486',
    line: 'rgba(150,196,224,.20)',
    amber: '#ff9a3c',
    amberHi: '#ffc58a',
    cyan: '#8fe3ff',
    mint: '#6dffc2',
};
const FONT = 'Manrope, "Segoe UI", system-ui, sans-serif';
const font = (size, weight = 600) => `${weight} ${size}px ${FONT}`;
function spacing(c, px) {
    if ('letterSpacing' in c)
        c.letterSpacing = px + 'px';
}
function rr(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
}
/** Chamfered "avionics" panel path. */
function chamfer(c, x, y, w, h, cut, cut2 = cut) {
    c.beginPath();
    c.moveTo(x + cut, y);
    c.lineTo(x + w - cut2, y);
    c.lineTo(x + w, y + cut2);
    c.lineTo(x + w, y + h - cut);
    c.lineTo(x + w - cut, y + h);
    c.lineTo(x + cut2, y + h);
    c.lineTo(x, y + h - cut2);
    c.lineTo(x, y + cut);
    c.closePath();
}
function text(c, value, x, y, size, color = C.ink, weight = 600, align = 'left', track = 0) {
    c.font = font(size, weight);
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    spacing(c, track);
    c.fillText(value, x, y);
    spacing(c, 0);
}
function measure(c, value, size, weight = 600, track = 0) {
    c.font = font(size, weight);
    spacing(c, track);
    const w = c.measureText(value).width;
    spacing(c, 0);
    return w;
}
/** Shrink-to-fit single line. Returns the final font size. */
function fit(c, value, x, y, maxW, size, color = C.ink, weight = 700, align = 'left', track = 0, min = 10) {
    let px = size;
    while (px > min && measure(c, value, px, weight, track) > maxW)
        px -= 1;
    text(c, value, x, y, px, color, weight, align, track);
    return px;
}
/** Greedy wrap with ellipsis. Returns drawn line count. */
function wrap(c, value, x, y, maxW, size, lh, color = C.mute, weight = 500, maxLines = 3) {
    c.font = font(size, weight);
    const words = value.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
        const next = line ? line + ' ' + words[i] : words[i];
        if (line && c.measureText(next).width > maxW) {
            lines.push(line);
            line = words[i];
            if (lines.length === maxLines) {
                line = '';
                break;
            }
        }
        else
            line = next;
    }
    if (line && lines.length < maxLines)
        lines.push(line);
    const consumed = lines.join(' ').split(/\s+/).length;
    if (consumed < words.length && lines.length) {
        let last = lines[lines.length - 1];
        while (last.length > 1 && c.measureText(last + '…').width > maxW)
            last = last.slice(0, -1);
        lines[lines.length - 1] = last.replace(/[\s,.;:·-]+$/, '') + '…';
    }
    lines.forEach((l, i) => text(c, l, x, y + i * lh, size, color, weight));
    return lines.length;
}
function truncate(c, value, maxW, size, weight = 600) {
    c.font = font(size, weight);
    if (c.measureText(value).width <= maxW)
        return value;
    let v = value;
    while (v.length > 1 && c.measureText(v + '…').width > maxW)
        v = v.slice(0, -1);
    return v.trimEnd() + '…';
}
function icon(c, path, cx, cy, size, color, lw = 1.7) {
    c.save();
    const s = size / 24;
    c.translate(cx - size / 2, cy - size / 2);
    c.scale(s, s);
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke(new Path2D(path));
    c.restore();
}
function chip(c, label, x, y, size, color, opts = {}) {
    const padX = opts.padX ?? 12, h = opts.h ?? size + 14, track = opts.track ?? 1.2, weight = opts.weight ?? 800;
    const tw = measure(c, label, size, weight, track) + (opts.dot ? 16 : 0);
    const w = tw + padX * 2;
    const x0 = opts.align === 'right' ? x - w : x;
    rr(c, x0, y, w, h, h / 2);
    c.fillStyle = opts.fill ?? 'rgba(255,255,255,.06)';
    c.fill();
    c.strokeStyle = color + '88';
    c.lineWidth = 1.3;
    c.stroke();
    let tx = x0 + padX;
    if (opts.dot) {
        c.beginPath();
        c.arc(tx + 4, y + h / 2, 3.5, 0, Math.PI * 2);
        c.fillStyle = color;
        c.fill();
        tx += 16;
    }
    text(c, label, tx, y + h / 2 + size * 0.36, size, color, weight, 'left', track);
    return { x: x0, y, w, h };
}
function brackets(c, x, y, w, h, len, color, lw = 2.5) {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.lineCap = 'square';
    c.beginPath();
    c.moveTo(x, y + len);
    c.lineTo(x, y);
    c.lineTo(x + len, y);
    c.moveTo(x + w - len, y);
    c.lineTo(x + w, y);
    c.lineTo(x + w, y + len);
    c.moveTo(x + w, y + h - len);
    c.lineTo(x + w, y + h);
    c.lineTo(x + w - len, y + h);
    c.moveTo(x + len, y + h);
    c.lineTo(x, y + h);
    c.lineTo(x, y + h - len);
    c.stroke();
    c.restore();
}
function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
function alpha(hex, a) {
    const p = parseInt(hex.slice(1), 16);
    return `rgba(${(p >> 16) & 255},${(p >> 8) & 255},${p & 255},${a})`;
}
const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
/** Draw an image with object-fit: cover and a focal point. */
function cover(c, img, x, y, w, h, focus = [0.5, 0.5], zoom = 1) {
    const iw = img.width, ih = img.height;
    const s = Math.max(w / iw, h / ih) * zoom;
    const sw = w / s, sh = h / s;
    const sx = Math.min(iw - sw, Math.max(0, iw * focus[0] - sw / 2));
    const sy = Math.min(ih - sh, Math.max(0, ih * focus[1] - sh / 2));
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
function contain(c, img, x, y, w, h) {
    const s = Math.min(w / img.width, h / img.height);
    const dw = img.width * s, dh = img.height * s;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
/** Cheap blur: shrink then enlarge with smoothing. Cached by caller. */
function blurred(img, w, h) {
    const tiny = document.createElement('canvas');
    const tw = 96, th = Math.max(24, Math.round((96 * h) / w));
    tiny.width = tw;
    tiny.height = th;
    const tc = tiny.getContext('2d');
    tc.imageSmoothingQuality = 'high';
    cover(tc, img, 0, 0, tw, th);
    const out = document.createElement('canvas');
    out.width = Math.round(w / 2);
    out.height = Math.round(h / 2);
    const oc = out.getContext('2d');
    oc.imageSmoothingQuality = 'high';
    oc.drawImage(tiny, 0, 0, out.width, out.height);
    return out;
}
/** Static glass-cockpit backdrop: gradient, glows, dot-grid, frame. Cached per surface. */
function makeBackdrop(w, h, accent, glowSide) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0a1622');
    g.addColorStop(0.55, '#060d16');
    g.addColorStop(1, '#0a1520');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const gx = glowSide === 'left' ? w * 0.08 : glowSide === 'right' ? w * 0.95 : w * 0.5;
    const r1 = c.createRadialGradient(gx, -h * 0.1, 10, gx, -h * 0.1, h * 0.95);
    r1.addColorStop(0, alpha(accent, 0.2));
    r1.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = r1;
    c.fillRect(0, 0, w, h);
    const r2 = c.createRadialGradient(w * (1 - (glowSide === 'left' ? 0.1 : 0.9)), h * 1.05, 10, w * (glowSide === 'left' ? 0.9 : 0.1), h * 1.05, h * 0.9);
    r2.addColorStop(0, 'rgba(70,170,230,.16)');
    r2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = r2;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(165,215,240,.07)';
    for (let y = 26; y < h; y += 26)
        for (let x = 26; x < w; x += 26)
            c.fillRect(x, y, 1.6, 1.6);
    // hairline telemetry ticks along the top and bottom rails
    c.fillStyle = 'rgba(160,205,230,.22)';
    for (let x = 40; x < w - 40; x += 16)
        c.fillRect(x, 5, 1, x % 80 === 40 ? 8 : 4);
    for (let x = 40; x < w - 40; x += 16)
        c.fillRect(x, h - 9, 1, x % 80 === 40 ? 8 : 4);
    c.strokeStyle = 'rgba(160,205,232,.28)';
    c.lineWidth = 1.5;
    rr(c, 10, 10, w - 20, h - 20, 18);
    c.stroke();
    brackets(c, 16, 16, w - 32, h - 32, 34, alpha(accent, 0.95), 3);
    // vignette
    const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,.5)');
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    return cv;
}


// Manrope is declared by src/exhibition-fonts.css (self-hosted woff2 subsets),
// so painting only has to wait until the family is usable.
const triadRefs = new Set();
let fontsPromise = null;
function ensureFonts() {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    const timeout = new Promise(resolve => setTimeout(resolve, 2500));
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('800 40px Manrope', 'LÊ QUỐC KHÁNH ẤỞỮ'),
          document.fonts.load('700 24px Manrope', 'Điểm đến · MENNIVERSE'),
          document.fonts.load('500 20px Manrope', 'Tiếng Việt 2026 — 01'),
        ]).then(() => document.fonts.ready),
        timeout,
      ]);
    } catch {
      /* a system sans fallback is acceptable */
    }
    for (const triad of triadRefs) triad.enablePainting();
  })();
  return fontsPromise;
}


// Owner-supplied artwork, re-encoded to WebP and served beside index.html.
const mediaUrl = name => new URL('./portfolio/' + name, document.baseURI).href;
const portrait = mediaUrl('portrait.webp');
const queQuaQuao = mediaUrl('que-qua-quao.webp');
const mcyt = mediaUrl('mot-chut-yeu-thuong-3.webp');
const neuNgayMai = mediaUrl('neu-ngay-mai.webp');
const chinaTown = mediaUrl('china-town.webp');
const mathpath = mediaUrl('mathpath.webp');
const apex = mediaUrl('apex-chaos.webp');
const livePerformance = mediaUrl('live-performance.webp');
const promptToPlay = mediaUrl('prompt-to-play-vnggames.webp');
const portfolio = content;
const works = new Map(portfolio.works.map((w) => [w.id, w]));
const sections = new Map(portfolio.sections.map((s) => [s.id, s]));
/** Original owner-supplied artwork / photography (re-encoded to WebP, never altered). */
const media = {
    portrait: { src: portrait, color: '#27333c' },
    'que-qua-quao': { src: queQuaQuao, color: '#e9ddd6' },
    'mot-chut-yeu-thuong-3': { src: mcyt, color: '#463d66', focus: [0.5, 0.36] },
    'neu-ngay-mai': { src: neuNgayMai, color: '#465c51' },
    'china-town': { src: chinaTown, color: '#a74b37', focus: [0.44, 0.4] },
    mathpath: { src: mathpath, color: '#24554b' },
    'apex-chaos': { src: apex, color: '#8b5e32', focus: [0.3, 0.5] },
    'live-performance': { src: livePerformance, color: '#474250', focus: [0.5, 0.35] },
    'prompt-to-play-vnggames': { src: promptToPlay, color: '#1b6d8f', focus: [0.65, 0.5] },
};
// Owner-supplied personal profiles. The Que Quá Quao account stays on that project only.
const social = [
    { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/quockhanh-le/' },
    { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/menisrealforeverbae' },
    { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/menisrealforeverbae/' },
    { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@menisrealforeverbae' },
    { id: 'github', label: 'GitHub', url: 'https://github.com/Khanh-glitch' },
];
const statuses = {
    active_channel: ['Kênh đang hoạt động', 'Active channel'],
    playable_demo: ['Chơi được ngay', 'Playable now'],
    completed_event: ['Đã diễn ra', 'Completed'],
    release_candidate_not_commercially_verified: ['Sản phẩm thử nghiệm', 'Working build'],
    completed_course_project: ['Dự án sản xuất', 'Production project'],
    published_music: ['Đã phát hành', 'Published release'],
    active_development: ['Đang phát triển', 'In development'],
    active_rebuild: ['Sản phẩm vận hành', 'Active build'],
    published_platform_reel: ['Đã đăng bản reel', 'Published reel'],
    photo_documented: ['Tư liệu ảnh gốc', 'Original photographs'],
    completed_student_experiment: ['Thử nghiệm đã thực hiện', 'Completed experiment'],
    completed_editing_work: ['Tác phẩm biên tập', 'Completed editing work'],
    source_link_available: ['Có bản gốc để nghe', 'Original available'],
    thesis_working_draft: ['Khóa luận đang triển khai', 'Thesis working draft'],
    owner_reported_case: ['Gia sư 1:1', 'One-to-one tutoring'],
    completed_internship: ['Thực tập sản xuất', 'Production internship'],
    contest_entry: ['Top 26 · Game jam 24h', 'Top 26 · 24h Game Jam'],
};
const sectionColors = {
    'live-production': '#b9a4f3',
    'film-content': '#ff8a5c',
    'games-interactive': '#ffc14d',
    'digital-products': '#5fe0b4',
    'music-performance': '#8fe3ff',
    'research-experiments': '#a6b8ff',
};
const iconPaths = {
    'live-production': 'M3 3h18v14H3zM3 7h18M8 3 5 7M15 3l-3 4M3 17l4-5M21 17l-4-5M8 21h8M12 17v4',
    'film-content': 'M5 3h14v18H5zM5 7h14M5 17h14M10 9l5 3-5 3z',
    'games-interactive': 'M7 7h10c3 0 5 11 3 12-2 1-4-4-5-4H9c-1 0-3 5-5 4C2 18 4 7 7 7ZM8 9v5M5.5 11.5h5M16 10h.1M18 13h.1',
    'digital-products': 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    'music-performance': 'M9 17V5l11-2v12M9 9l11-2M9 17c0 4-7 4-7 1s7-4 7-1ZM20 15c0 4-7 4-7 1s7-4 7-1Z',
    'research-experiments': 'M8 2h8M10 2v7L3 20v2h18v-2L14 9V2M7 15h10M10 18h.1M15 19h.1',
    linkedin: 'M5 8v13M5 4v.1M10 21V8h4v2c2-4 7-2 7 2v9M14 12v9',
    facebook: 'M15 22V12h4l1-4h-5V6c0-2 1-2 5-2V1h-4c-4 0-6 2-6 6v1H6v4h4v10',
    instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5ZM17 7h.01M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    tiktok: 'M14 3v12a5 5 0 1 1-5-5M14 3c0 4 3 6 7 6',
    github: 'M9 21v-4c-4 1-6-1-6-4M15 21v-4c4-1 5-3 5-6 0-2-1-3-2-4l.1-4-4 2a10 10 0 0 0-4 0L6 3v4c-1 1-2 2-2 4 0 3 2 5 5 6',
};
const ui = {
    d1: { vi: 'HỒ SƠ PHI CÔNG', en: 'PILOT PROFILE' },
    d2: { vi: 'TÁC PHẨM', en: 'WORK' },
    d3: { vi: 'MỘT VIỆC ĐÃ LÀM', en: 'ONE JOB, IN FULL' },
    discipline: { vi: 'LĨNH VỰC', en: 'DISCIPLINES' },
    contribution: { vi: 'PHẦN ĐÃ LÀM', en: 'PART DONE' },
    overview: { vi: 'TỔNG QUAN', en: 'OVERVIEW' },
    outcome: { vi: 'KẾT QUẢ', en: 'OUTCOME' },
    related: { vi: 'CÙNG LĨNH VỰC', en: 'SAME FIELD' },
    channels: { vi: 'KÊNH CÁ NHÂN', en: 'PERSONAL CHANNEL' },
    source: { vi: 'MỞ RA XEM', en: 'OPEN' },
    navRail: { vi: 'HX—9 / NAV', en: 'HX—9 / NAV' },
    navHeadline: { vi: 'ĐIỂM ĐẾN · MENNIVERSE', en: 'DESTINATION · MENNIVERSE' },
    navReady: { vi: 'ĐÃ SẴN SÀNG · ẤN J ĐỂ TĂNG TỐC', en: 'READY · PRESS J TO ACCELERATE' },
    navPrep: { vi: 'ĐANG DỰNG ĐẢO MENNIVERSE', en: 'BUILDING MENNIVERSE ISLAND' },
    a11yEnter: { vi: 'VÀO MENNIVERSE', en: 'ENTER MENNIVERSE' },
    destRail: { vi: 'HX—9 / DESTINATION LOCK', en: 'HX—9 / DESTINATION LOCK' },
    destPlanet: { vi: 'MENNIVERSE', en: 'MENNIVERSE' },
    destLine1: { vi: 'ĐIỂM ĐẾN', en: 'DESTINATION' },
    destLine2: { vi: 'ĐÃ SẴN SÀNG', en: 'IS READY' },
    destKey: { vi: 'VÀO ĐẢO MENNIVERSE', en: 'ENTER MENNIVERSE' },
    destKeyAlt: { vi: 'hoặc Enter / chạm màn hình', en: 'or Enter / tap the screen' },
    works: { vi: 'HỒ SƠ', en: 'FILES' },
    featured: { vi: 'TÁC PHẨM', en: 'FEATURED' },
    keysSelect: { vi: '‹ › ĐỔI TÁC PHẨM', en: '‹ › CHANGE WORK' },
    keysAll: { vi: 'E BUỒNG LÁI', en: 'E COCKPIT' },
    keysSwipe: { vi: 'RÊ VÀO MÀN ĐỂ XEM', en: 'HOVER A DISPLAY' },
    keysBack: { vi: 'ĐƯA TAY LÊN ĐỂ RA', en: 'LIFT UP TO LEAVE' },
    handDock: { vi: 'NHẤN E · RỒI ĐƯA CHUỘT VÀO MÀN', en: 'PRESS E · THEN MOVE INTO A DISPLAY' },
    handReading: { vi: 'RÊ CHUỘT VÀO MÀN · ĐƯA TAY LÊN ĐỂ RA', en: 'MOVE INTO A DISPLAY · LIFT UP TO LEAVE' },
};

const ARROW = 'M7 17 17 7M8 7h9v9';
const arrow = (c, x, y, size, color, lw = 2.2) => icon(c, ARROW, x, y, size, color, lw);
const sectionColor = (id) => sectionColors[id] ?? C.amber;
const grad = (c, x0, y0, x1, y1, stops) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    return g;
};
function rail(p, code, label, accent) {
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
function paintIdentity(p) {
    const { c, w, tx, regions, s } = p;
    c.drawImage(p.backdrop, 0, 0);
    const person = portfolio.person;
    rail(p, 'HX—9 / 01', tx(ui.d1), C.cyan);
    // portrait · chamfered optical frame with holographic scan
    const px = 48, py = 86, pw = 284, ph = 318;
    c.save();
    chamfer(c, px, py, pw, ph, 28, 10);
    c.fillStyle = grad(c, px, py, px + pw, py + ph, [[0, '#d6efff'], [0.34, '#3b5668'], [0.7, '#16222d'], [1, C.amber]]);
    c.shadowColor = 'rgba(143,227,255,.35)';
    c.shadowBlur = 26;
    c.fill();
    c.shadowBlur = 0;
    chamfer(c, px + 4, py + 4, pw - 8, ph - 8, 25, 8);
    c.clip();
    c.fillStyle = '#17232e';
    c.fillRect(px, py, pw, ph);
    const img = p.img('portrait');
    if (img)
        cover(c, img, px, py, pw, ph, [0.5, 0.34], 1.08);
    c.fillStyle = 'rgba(0,10,20,.16)';
    for (let y = py; y < py + ph; y += 4)
        c.fillRect(px, y, pw, 1.3);
    c.fillStyle = grad(c, px, py, px + pw, py + ph, [[0, 'rgba(143,227,255,.2)'], [0.45, 'rgba(143,227,255,0)'], [1, 'rgba(255,154,60,.2)']]);
    c.fillRect(px, py, pw, ph);
    c.fillStyle = grad(c, 0, py + ph - 90, 0, py + ph, [[0, 'rgba(3,8,14,0)'], [1, 'rgba(3,8,14,.92)']]);
    c.fillRect(px, py + ph - 90, pw, 90);
    c.restore();
    // name block
    const words = tx(person.name).split(' ');
    const last = words.pop();
    const first = words.join(' ');
    const nx = 368;
    const size = fit(c, first, nx, 166, 600, 76, C.ink, 800, 'left', -1.5);
    const lastY = 166 + size * 0.94;
    c.save();
    c.shadowColor = 'rgba(255,154,60,.45)';
    c.shadowBlur = 24;
    c.font = font(size, 800);
    c.letterSpacing = '-1.5px';
    c.fillStyle = grad(c, nx, 0, nx + 360, 0, [[0, C.amber], [1, C.amberHi]]);
    c.textAlign = 'left';
    c.fillText(last, nx, lastY);
    c.restore();
    c.fillStyle = C.amber;
    c.fillRect(nx, lastY + 16, 74, 3.5);
    fit(c, tx(person.role), nx, lastY + 48, 610, 22, C.cyan, 700, 'left', 0.2);
    const leadY = lastY + 84;
    const leadLines = wrap(c, tx(person.lead), nx, leadY, 616, 21, 28, '#c9d8e3', 500, 3);
    // location & phone pills
    const pillY = leadY + Math.max(1, leadLines) * 28 + 8;
    const drawInfoPill = (path, label, px0, col, fill) => {
        if (!label) return 0;
        const tw = measure(c, label, 13, 700, 0.4);
        const pw0 = tw + 42, ph0 = 28;
        rr(c, px0, pillY, pw0, ph0, 14);
        c.fillStyle = fill;
        c.fill();
        c.strokeStyle = alpha(col, 0.45);
        c.lineWidth = 1.2;
        c.stroke();
        icon(c, path, px0 + 18, pillY + ph0 / 2, 13, col, 1.8);
        text(c, label, px0 + 31, pillY + 18.5, 13, '#e6f1f8', 700, 'left', 0.4);
        return pw0;
    };
    const locTxt = tx(person.location);
    const phoneTxt = tx(person.phone);
    let ix = nx;
    if (locTxt) {
        const w0 = drawInfoPill('M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10ZM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', locTxt, ix, C.cyan, 'rgba(143,227,255,.08)');
        ix += w0 + 10;
    }
    if (phoneTxt) {
        drawInfoPill('M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 18.8 19.5 19.5 0 0 1 5.2 12.8 19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z', phoneTxt, ix, C.amberHi, 'rgba(255,154,60,.08)');
    }
    // discipline radar
    const secs = portfolio.sections;
    const max = Math.max(...secs.map((x) => x.work_ids.length));
    const activeSection = works.get(s.selected)?.section;
    const cx = 214, cy = 572, R = 82;
    const ang = (i) => -Math.PI / 2 + (i * Math.PI * 2) / secs.length;
    c.save();
    c.strokeStyle = 'rgba(150,196,224,.14)';
    c.lineWidth = 1.2;
    for (let k = 1; k <= 4; k++) {
        c.beginPath();
        secs.forEach((_, i) => { const r = (R * k) / 4; const x = cx + Math.cos(ang(i)) * r, y = cy + Math.sin(ang(i)) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.closePath();
        c.stroke();
    }
    secs.forEach((_, i) => { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang(i)) * R, cy + Math.sin(ang(i)) * R); c.stroke(); });
    const val = (i) => R * (0.2 + 0.8 * (secs[i].work_ids.length / max));
    c.beginPath();
    secs.forEach((_, i) => { const x = cx + Math.cos(ang(i)) * val(i), y = cy + Math.sin(ang(i)) * val(i); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.closePath();
    c.fillStyle = grad(c, cx - R, cy - R, cx + R, cy + R, [[0, 'rgba(255,154,60,.42)'], [1, 'rgba(143,227,255,.22)']]);
    c.shadowColor = C.amber;
    c.shadowBlur = 18;
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = C.amberHi;
    c.lineWidth = 2.6;
    c.lineJoin = 'round';
    c.stroke();
    secs.forEach((sec, i) => {
        const col = sectionColor(sec.id), on = sec.id === activeSection || s.discipline === sec.id;
        const vx = cx + Math.cos(ang(i)) * val(i), vy = cy + Math.sin(ang(i)) * val(i);
        c.beginPath();
        c.arc(vx, vy, on ? 7 : 4.5, 0, Math.PI * 2);
        c.fillStyle = col;
        c.shadowColor = col;
        c.shadowBlur = on ? 16 : 6;
        c.fill();
        c.shadowBlur = 0;
        const bx = cx + Math.cos(ang(i)) * (R + 26), by = cy + Math.sin(ang(i)) * (R + 26);
        c.beginPath();
        c.arc(bx, by, 12.5, 0, Math.PI * 2);
        c.fillStyle = on ? col : alpha(col.length === 7 ? col : '#ffffff', 0.14);
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 1.5;
        c.stroke();
        text(c, String(i + 1), bx, by + 5, 13.5, on ? '#06101a' : col, 800, 'center');
    });
    c.restore();
    text(c, String(secs.reduce((n, x) => n + x.work_ids.length, 0)), cx, cy + 9, 30, C.ink, 800, 'center');
    text(c, tx(ui.works), cx, cy + 27, 10.5, C.mute, 700, 'center', 2);
    // discipline list (click = filter)
    const lx = 438, lw = 546;
    text(c, '//', lx, 462, 14, C.amber, 800);
    text(c, tx(ui.discipline) + ' · ' + String(secs.length).padStart(2, '0'), lx + 26, 462, 13, C.mute, 800, 'left', 3);
    secs.forEach((sec, i) => {
        const y = 480 + i * 37, hot = p.hot('disc:' + sec.id), on = sec.id === activeSection || s.discipline === sec.id;
        const col = sectionColor(sec.id);
        regions.push({ x: lx, y, w: lw, h: 33, id: 'disc:' + sec.id, kind: 'discipline', data: sec.id, cursor: 'pointer' });
        if (hot || on) {
            rr(c, lx, y, lw, 33, 9);
            c.fillStyle = hot ? 'rgba(143,227,255,.12)' : 'rgba(255,154,60,.10)';
            c.fill();
            c.fillStyle = col;
            c.fillRect(lx, y + 6, 3.5, 22);
        }
        c.beginPath();
        c.arc(lx + 28, y + 17, 12, 0, Math.PI * 2);
        c.fillStyle = alpha(col, 0.16);
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 1.4;
        c.stroke();
        text(c, String(i + 1), lx + 28, y + 22, 13, col, 800, 'center');
        fit(c, tx(sec.label), lx + 54, y + 23, 230, 20, on ? C.ink : '#dfeaf2', 700);
        const bx = lx + 300, bw = 180;
        rr(c, bx, y + 13, bw, 8, 4);
        c.fillStyle = 'rgba(255,255,255,.07)';
        c.fill();
        rr(c, bx, y + 13, Math.max(8, (bw * sec.work_ids.length) / max), 8, 4);
        c.fillStyle = grad(c, bx, 0, bx + bw, 0, [[0, col], [1, mix(col, '#ffffff', 0.35)]]);
        c.fill();
        text(c, String(sec.work_ids.length).padStart(2, '0'), lx + lw - 14, y + 23, 19, C.amberHi, 800, 'right');
    });
    // education — anchored to the frame so short surfaces never clip it
    const eduY = Math.min(728, p.h - 30);
    c.fillStyle = 'rgba(150,196,224,.2)';
    c.fillRect(48, eduY - 20, p.w - 96, 1);
    const edu = tx(portfolio.person.education);
    fit(c, edu, 48, eduY, p.w - 96, 14, C.dim, 600, 'left', 0.2, 10);
}
// ═════════════════════════════════════════════════════════════════════════
// DISPLAY 02 · SELECTED WORKS  (centre)
// ═════════════════════════════════════════════════════════════════════════
const HERO = { x: 56, y: 124, w: 864, h: 520 };
function titleBlock(c, title, x, baseline, maxW) {
    if (measure(c, title, 72, 800, -1.5) <= maxW) {
        text(c, title, x, baseline, 72, '#fff', 800, 'left', -1.5);
        return baseline - 62;
    }
    const words = title.split(' ');
    let best = 1, diff = 1e9;
    for (let i = 1; i < words.length; i++) {
        const a = measure(c, words.slice(0, i).join(' '), 58, 800, -1), b = measure(c, words.slice(i).join(' '), 58, 800, -1);
        if (Math.abs(a - b) < diff) {
            diff = Math.abs(a - b);
            best = i;
        }
    }
    const l1 = words.slice(0, best).join(' '), l2 = words.slice(best).join(' ');
    fit(c, l1, x, baseline - 62, maxW, 58, '#fff', 800, 'left', -1);
    fit(c, l2, x, baseline, maxW, 58, '#fff', 800, 'left', -1);
    return baseline - 118;
}
function hero(p, id, a, dx) {
    const { c, tx, s } = p;
    const wk = works.get(id);
    if (!wk || a <= 0.001)
        return;
    const { x, y, w, h } = HERO;
    const col = media[id]?.color ?? sectionColor(wk.section);
    const accent = sectionColor(wk.section);
    const img = p.img(id);
    const square = !!img && img.naturalWidth / img.naturalHeight < 1.25;
    c.save();
    c.globalAlpha = a;
    rr(c, x, y, w, h, 22);
    c.clip();
    c.translate(dx, 0);
    c.fillStyle = mix(col.length === 7 ? col : '#1a2a3a', '#050b13', 0.62);
    c.fillRect(x - 40, y, w + 80, h);
    if (img) {
        if (square) {
            const soft = p.soft(id, w, h);
            if (soft) {
                c.drawImage(soft, x, y, w, h);
                c.fillStyle = 'rgba(4,10,18,.62)';
                c.fillRect(x, y, w, h);
            }
            const sz = 350, ix = x + w - sz - 48, iy = y + (h - sz) / 2;
            c.save();
            c.shadowColor = 'rgba(0,0,0,.6)';
            c.shadowBlur = 40;
            c.shadowOffsetY = 14;
            rr(c, ix, iy, sz, sz, 16);
            c.fillStyle = '#0b1520';
            c.fill();
            c.restore();
            c.save();
            rr(c, ix, iy, sz, sz, 16);
            c.clip();
            cover(c, img, ix, iy, sz, sz);
            c.restore();
            rr(c, ix, iy, sz, sz, 16);
            c.strokeStyle = alpha(accent.length === 7 ? accent : '#ffffff', 0.6);
            c.lineWidth = 2;
            c.stroke();
        }
        else {
            cover(c, img, x, y, w, h, media[id]?.focus ?? [0.5, 0.5], 1);
        }
    }
    else {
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
    c.beginPath();
    c.arc(tx0 + 5, y + 50, 5, 0, Math.PI * 2);
    c.fillStyle = accent;
    c.shadowColor = accent;
    c.shadowBlur = 14;
    c.fill();
    c.shadowBlur = 0;
    text(c, tx(sections.get(wk.section)?.label).toUpperCase(), tx0 + 20, y + 56, 16, accent, 800, 'left', 3);
    const idx = activeListIndex(s, id);
    const total = activeListFor(s).length;
    if (idx >= 0) {
        text(c, String(idx + 1).padStart(2, '0'), x + w - 46, y + 60, 34, 'rgba(255,255,255,.92)', 800, 'right', -1);
        text(c, `/ ${String(total).padStart(2, '0')}`, x + w - 46, y + 82, 13, C.mute, 700, 'right', 2);
    }
    const chipsY = y + h - 70;
    const headY = chipsY - 62;
    const tagY = headY - 54;
    if (wk.headline)
        wrap(c, tx(wk.headline), tx0, headY, maxW, 21, 29, '#cfdde8', 500, 2);
    if (wk.tagline)
        fit(c, tx(wk.tagline), tx0, tagY, maxW, 26, C.amberHi, 700);
    titleBlock(c, tx(wk.title), tx0, tagY - 46, maxW + (square ? 0 : 120));
    let cx = tx0;
    const role = truncate(c, tx(wk.role), square ? 392 : 560, 15, 700);
    const r1 = chip(c, role, cx, chipsY, 15, C.cyan, { fill: 'rgba(8,20,32,.75)', weight: 700, track: 0.4, padX: 14, h: 34 });
    cx += r1.w + 10;
    if (!square) {
        const st = statuses[wk.status]?.[s.lang === 'vi' ? 0 : 1];
        if (st)
            chip(c, st, cx, chipsY, 13, C.mint, { fill: 'rgba(8,24,22,.75)', dot: true, h: 34, track: 0.6, weight: 700 });
    }
    c.restore();
}
function activeListFor(s) {
    if (s.discipline)
        return sections.get(s.discipline)?.work_ids ?? portfolio.home_order;
    if (s.allMode)
        return portfolio.works.map((w) => w.id);
    return portfolio.home_order;
}
function activeListIndex(s, id) {
    return activeListFor(s).indexOf(id);
}
function paintWorks(p) {
    const { c, w, s, tx, regions } = p;
    c.drawImage(p.backdrop, 0, 0);
    text(c, 'HX—9 / 02', 56, 50, 14, C.amber, 800, 'left', 3);
    text(c, tx(ui.d2), 56, 90, 32, '#fff', 800, 'left', 0.5);
    c.fillStyle = grad(c, 56, 0, w - 56, 0, [[0, 'rgba(255,154,60,.9)'], [0.35, 'rgba(150,196,224,.2)'], [1, 'rgba(150,196,224,0)']]);
    c.fillRect(56, 106, w - 112, 1.6);
    // language toggle
    const lx = w - 56 - 108, ly = 44;
    regions.push({ x: lx, y: ly, w: 108, h: 36, id: 'lang', kind: 'lang', cursor: 'pointer' });
    rr(c, lx, ly, 108, 36, 18);
    c.fillStyle = p.hot('lang') ? 'rgba(255,154,60,.22)' : 'rgba(255,255,255,.05)';
    c.fill();
    c.strokeStyle = 'rgba(255,154,60,.7)';
    c.lineWidth = 1.5;
    c.stroke();
    const vi = s.lang === 'vi';
    rr(c, vi ? lx + 4 : lx + 54, ly + 4, 50, 28, 14);
    c.fillStyle = C.amber;
    c.fill();
    text(c, 'VI', lx + 29, ly + 24, 14, vi ? '#1b0f03' : C.mute, 800, 'center', 1.5);
    text(c, 'EN', lx + 79, ly + 24, 14, vi ? C.mute : '#1b0f03', 800, 'center', 1.5);
    // view filter pills: 06 FEATURED / 21 ALL / active discipline clear
    const allLabel = `${String(portfolio.works.length).padStart(2, '0')} ${tx(ui.works)}`;
    const featLabel = `${String(portfolio.home_order.length).padStart(2, '0')} ${tx(ui.featured)}`;
    const drawModePill = (id, label, xRight, active, color, kind, data) => {
        const pw = measure(c, label, 13, 800, 1.8) + 32;
        const px = xRight - pw, py = 46, ph = 32;
        const hot = p.hot(id);
        regions.push({ x: px, y: py, w: pw, h: ph, id, kind, data, cursor: 'pointer' });
        rr(c, px, py, pw, ph, 16);
        c.fillStyle = active ? alpha(color, 0.22) : hot ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.04)';
        c.fill();
        c.strokeStyle = active || hot ? color : 'rgba(150,196,224,.28)';
        c.lineWidth = active ? 1.6 : 1.2;
        c.stroke();
        text(c, label, px + pw / 2, py + 21, 13, active ? color : hot ? '#fff' : C.mute, 800, 'center', 1.8);
        return px;
    };
    let rxRight = lx - 18;
    rxRight = drawModePill('mode:all', allLabel, rxRight, !s.discipline && s.allMode, C.cyan, 'mode', 'all') - 10;
    rxRight = drawModePill('mode:feat', featLabel, rxRight, !s.discipline && !s.allMode, C.amberHi, 'mode', 'featured') - 10;
    if (s.discipline) {
        const secLabel = `${tx(sections.get(s.discipline)?.label).toUpperCase()} ×`;
        const col = sectionColor(s.discipline);
        drawModePill('mode:disc', secLabel, rxRight, true, col, 'discipline', s.discipline);
    }
    // hero with cross-fade
    const e = ease(s.transition);
    if (s.transition < 1) {
        hero(p, s.prev, 1 - e, -34 * e);
        hero(p, s.selected, e, 34 * (1 - e));
    }
    else
        hero(p, s.selected, 1, 0);
    const sel = sections.get(works.get(s.selected)?.section ?? '');
    rr(c, HERO.x, HERO.y, HERO.w, HERO.h, 22);
    c.strokeStyle = alpha(sectionColor(sel?.id ?? ''), 0.8);
    c.lineWidth = 2.5;
    c.shadowColor = sectionColor(sel?.id ?? '');
    c.shadowBlur = 18;
    c.stroke();
    c.shadowBlur = 0;
    // thumbnails (6 per page, from active filter)
    const activeList = activeListFor(s);
    const totalPages = Math.max(1, Math.ceil(activeList.length / 6));
    const page = Math.max(0, Math.min(s.page ?? 0, totalPages - 1));
    const visibleIds = activeList.slice(page * 6, page * 6 + 6);
    const tw = 260, th = 160, gx = 16, gy = 20, ox = 944, oy = 124;
    visibleIds.forEach((id, i) => {
        const wk = works.get(id);
        const globalIdx = page * 6 + i;
        const x = ox + (i % 2) * (tw + gx), y = oy + Math.floor(i / 2) * (th + gy);
        const on = id === s.selected, hot = p.hot('w:' + id);
        regions.push({ x, y, w: tw, h: th, id: 'w:' + id, kind: 'work', data: id, cursor: 'pointer' });
        const accent = sectionColor(wk.section);
        c.save();
        if (on) {
            c.shadowColor = C.amber;
            c.shadowBlur = 26;
            rr(c, x, y, tw, th, 16);
            c.fillStyle = '#000';
            c.fill();
            c.shadowBlur = 0;
        }
        rr(c, x, y, tw, th, 16);
        c.clip();
        c.fillStyle = '#0c1824';
        c.fillRect(x, y, tw, th);
        const img = p.img(id);
        if (img)
            cover(c, img, x, y, tw, th, media[id]?.focus ?? [0.5, 0.5], hot || on ? 1.08 : 1);
        else {
            c.fillStyle = grad(c, x, y, x + tw, y + th, [[0, alpha(accent, 0.28)], [1, '#08111b']]);
            c.fillRect(x, y, tw, th);
            icon(c, iconPaths[wk.section] ?? iconPaths['digital-products'], x + tw - 52, y + 50, 64, alpha(accent, 0.34), 1.5);
        }
        c.fillStyle = grad(c, 0, y, 0, y + th, [[0, 'rgba(3,8,14,.38)'], [0.45, 'rgba(3,8,14,.12)'], [1, 'rgba(3,8,14,.92)']]);
        c.fillRect(x, y, tw, th);
        if (!on && !hot) {
            c.fillStyle = 'rgba(3,8,14,.34)';
            c.fillRect(x, y, tw, th);
        }
        c.fillStyle = accent;
        c.fillRect(x, y + th - 4, tw * (on ? 1 : 0.28), 4);
        text(c, String(globalIdx + 1).padStart(2, '0'), x + 16, y + 30, 15, on ? C.amberHi : 'rgba(255,255,255,.8)', 800, 'left', 1.5);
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
    // pagination controls under the 2x3 grid when list > 6
    if (totalPages > 1) {
        const py = 674, bw = 38, bh = 30;
        const nextX = ox + tw * 2 + gx - bw;
        const pageTxt = `${String(page + 1).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
        const labelW = measure(c, pageTxt, 13, 800, 2) + 24;
        const prevX = nextX - labelW - bw;
        const drawPageBtn = (id, bx, dir) => {
            const hot = p.hot(id);
            regions.push({ x: bx, y: py, w: bw, h: bh, id, kind: 'page', data: dir, cursor: 'pointer' });
            rr(c, bx, py, bw, bh, 10);
            c.fillStyle = hot ? alpha(C.cyan, 0.22) : 'rgba(255,255,255,.05)';
            c.fill();
            c.strokeStyle = hot ? C.cyan : 'rgba(150,196,224,.32)';
            c.lineWidth = 1.3;
            c.stroke();
            text(c, dir < 0 ? '‹' : '›', bx + bw / 2, py + 21, 18, hot ? '#fff' : C.cyan, 800, 'center');
        };
        drawPageBtn('pg:prev', prevX, -1);
        text(c, pageTxt, prevX + bw + labelW / 2, py + 20, 13, C.ink, 800, 'center', 2);
        drawPageBtn('pg:next', nextX, 1);
    }
    // footer — hint chips shrink on narrow surfaces so nothing clips
    const footerKeys = [ui.keysSelect, ui.keysSwipe, ui.keysAll, ui.keysBack];
    const rowW = (size, padX, gap) => footerKeys.reduce((a, k) => a + measure(c, tx(k), size, 700, 1.6) + padX * 2 + gap, 0) - gap;
    const compact = rowW(12, 14, 10) > w - 152;
    const [fs, fpx, fgap, fh] = compact ? [10, 9, 7, 26] : [12, 14, 10, 30];
    let fx = 56;
    for (const k of footerKeys) {
        const r = chip(c, tx(k), fx, 674, fs, C.mute, { weight: 700, track: 1.6, h: fh, padX: fpx, fill: 'rgba(255,255,255,.03)' });
        fx += r.w + fgap;
    }
}
// ═════════════════════════════════════════════════════════════════════════
// DISPLAY 03 · EVIDENCE  (right)
// ═════════════════════════════════════════════════════════════════════════
function dossier(p, id, a, dy) {
    const { c, w, tx, s, regions } = p;
    const wk = works.get(id);
    if (!wk || a <= 0.001)
        return;
    const accent = sectionColor(wk.section);
    c.save();
    c.globalAlpha = a;
    c.translate(0, dy);
    // section · year
    icon(c, iconPaths[wk.section], 64, 106, 28, accent, 1.8);
    text(c, tx(sections.get(wk.section)?.label).toUpperCase(), 90, 112, 15, accent, 800, 'left', 3);
    if (wk.year)
        chip(c, String(wk.year), w - 48, 92, 14, C.cyan, { align: 'right', h: 28, track: 1.4 });
    fit(c, tx(wk.title), 48, 178, w - 96, 54, '#fff', 800, 'left', -1, 28);
    if (wk.tagline)
        fit(c, tx(wk.tagline), 48, 214, w - 96, 22, '#9ddcff', 600);
    fit(c, tx(wk.role), 48, 246, w - 96, 19, C.amberHi, 700);
    c.fillStyle = 'rgba(150,196,224,.2)';
    c.fillRect(48, 266, w - 96, 1);
    let cur = 300;
    const hasContrib = !!wk.contributions?.length;
    text(c, '//', 48, cur, 14, C.amber, 800);
    text(c, tx(hasContrib ? ui.contribution : ui.overview), 74, cur, 13, C.mute, 800, 'left', 3);
    cur += 36;
    if (hasContrib) {
        for (const item of wk.contributions.slice(0, 4)) {
            c.save();
            c.translate(56, cur - 7);
            c.rotate(Math.PI / 4);
            c.fillStyle = C.amber;
            c.fillRect(-4, -4, 8, 8);
            c.restore();
            const n = wrap(c, tx(item), 78, cur, w - 126, 20, 27, '#d6e3ec', 500, 2);
            cur += n * 27 + 11;
        }
    }
    else {
        const n = wrap(c, tx(wk.summary), 48, cur, w - 96, 20, 28, '#d6e3ec', 500, 4);
        cur += n * 28 + 8;
    }
    cur += 4;
    if (wk.outcome) {
        const hh = 108;
        const y0 = Math.min(cur, 470);
        rr(c, 48, y0, w - 96, hh, 14);
        c.fillStyle = 'rgba(255,154,60,.08)';
        c.fill();
        c.strokeStyle = 'rgba(255,154,60,.38)';
        c.lineWidth = 1.4;
        c.stroke();
        c.fillStyle = C.amber;
        c.fillRect(48, y0 + 14, 4, hh - 28);
        text(c, tx(ui.outcome), 72, y0 + 30, 12.5, C.amber, 800, 'left', 3);
        wrap(c, tx(wk.outcome.text), 72, y0 + 58, w - 144, 18.5, 25, '#e3edf4', 500, 2);
        cur = y0 + hh;
    }
    // links (real destinations)
    const links = wk.links ?? [];
    if (links.length) {
        let lx = 48;
        text(c, tx(ui.source), 48, Math.min(cur + 32, 580), 11.5, C.dim, 800, 'left', 2.4);
        const ly = Math.min(cur + 46, 596);
        links.slice(0, 3).forEach((l, i) => {
            const label = truncate(c, l.label, 250, 17, 800);
            const bw = measure(c, label, 17, 800, 0.3) + 66;
            if (lx + bw > w - 48)
                return;
            const hot = p.hot('lnk:' + i);
            regions.push({ x: lx, y: ly + dy, w: bw, h: 46, id: 'lnk:' + i, kind: 'link', data: l.url, cursor: 'pointer' });
            rr(c, lx, ly, bw, 46, 12);
            c.fillStyle = hot ? C.amber : 'rgba(255,154,60,.1)';
            c.fill();
            c.strokeStyle = C.amber;
            c.lineWidth = 1.8;
            c.stroke();
            text(c, label, lx + 20, ly + 29, 17, hot ? '#1b0f03' : C.amberHi, 800, 'left', 0.3);
            arrow(c, lx + bw - 28, ly + 23, 17, hot ? '#1b0f03' : C.amber);
            lx += bw + 12;
        });
    }
    // same-discipline chips (archive navigation)
    const sec = sections.get(wk.section);
    const ry = 658;
    let rx = 48;
    text(c, tx(ui.related), rx, ry + 20, 11.5, C.dim, 800, 'left', 2.4);
    rx += measure(c, tx(ui.related), 11.5, 800, 2.4) + 18;
    for (const wid of sec?.work_ids ?? []) {
        if (wid === id)
            continue;
        const t = truncate(c, tx(works.get(wid)?.title), 150, 14, 700);
        const cw = measure(c, t, 14, 700, 0.2) + 24;
        if (rx + cw > w - 48)
            break;
        const hot = p.hot('rel:' + wid);
        regions.push({ x: rx, y: ry + dy, w: cw, h: 28, id: 'rel:' + wid, kind: 'work', data: wid, cursor: 'pointer' });
        rr(c, rx, ry, cw, 28, 14);
        c.fillStyle = hot ? alpha(accent, 0.3) : 'rgba(255,255,255,.04)';
        c.fill();
        c.strokeStyle = hot ? accent : 'rgba(170,205,228,.28)';
        c.lineWidth = 1.3;
        c.stroke();
        text(c, t, rx + 12, ry + 19, 14, hot ? '#fff' : C.mute, 700, 'left', 0.2);
        rx += cw + 8;
    }
    c.restore();
}
function paintEvidence(p) {
    const { c, w, s, tx, regions } = p;
    c.drawImage(p.backdrop, 0, 0);
    rail(p, 'HX—9 / 03', tx(ui.d3), C.amber);
    const wk = works.get(s.selected);
    const st = statuses[wk.status]?.[s.lang === 'vi' ? 0 : 1];
    if (st)
        chip(c, st, w - 48, 34, 11.5, C.mint, { align: 'right', dot: true, h: 26, fill: 'rgba(109,255,194,.07)', weight: 800 });
    const e = ease(s.transition);
    if (s.transition < 1) {
        dossier(p, s.prev, (1 - e) * 0.9, 0);
        dossier(p, s.selected, e, 16 * (1 - e));
    }
    else
        dossier(p, s.selected, 1, 0);
    // personal channels
    text(c, tx(ui.channels), 48, 722, 11.5, C.dim, 800, 'left', 2.4);
    const bx0 = 48 + measure(c, tx(ui.channels), 11.5, 800, 2.4) + 22;
    let hotLabel = '';
    social.forEach((ch, i) => {
        const x = bx0 + i * 54, y = 700, hot = p.hot('ch:' + ch.id);
        regions.push({ x, y, w: 44, h: 44, id: 'ch:' + ch.id, kind: 'channel', data: ch.url, cursor: 'pointer' });
        c.beginPath();
        c.arc(x + 22, y + 22, 21, 0, Math.PI * 2);
        c.fillStyle = hot ? C.amber : 'rgba(255,255,255,.05)';
        c.fill();
        c.strokeStyle = hot ? C.amberHi : 'rgba(170,205,228,.4)';
        c.lineWidth = 1.5;
        c.stroke();
        icon(c, iconPaths[ch.id], x + 22, y + 22, 22, hot ? '#1b0f03' : '#dfeaf2', 1.8);
        if (hot)
            hotLabel = ch.label;
    });
    if (hotLabel) {
        const lx2 = bx0 + social.length * 54 + 6;
        text(c, hotLabel, lx2, 729, 16, C.amberHi, 800, 'left', 0.5);
        arrow(c, lx2 + measure(c, hotLabel, 16, 800, 0.5) + 16, 722, 15, C.amberHi);
    }
}
// ═════════════════════════════════════════════════════════════════════════
// Auxiliary displays (canopy navigation, K roundel, MENNIVERSE tag): same language
// ═════════════════════════════════════════════════════════════════════════
// The island reported a real first paint: the three recruiter surfaces hand
// over to one shared "destination ready" readout for a few seconds, then return
// to the portfolio they were showing. Nothing here fakes progress - it can only
// appear because the parent said the island is ready.
function paintDestination(p) {
    const { c, w, h, s, regions, tx } = p;
    const appear = p.appear ?? 1;
    const ease = appear * appear * (3 - 2 * appear);
    const vi = s.lang === 'vi';
    const accent = C.amber, accentAlt = C.cyan, ok = C.mint;
    const m = Math.round(Math.max(34, Math.min(56, w * 0.035)));
    // ── instrument background ──────────────────────────────────────────────
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04070d');
    sky.addColorStop(0.55, '#07121c');
    sky.addColorStop(1, '#03070c');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(w * 0.78, h * 0.44, 8, w * 0.78, h * 0.44, Math.max(w, h) * 0.62);
    glow.addColorStop(0, alpha(accent, 0.20));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.save();
    c.strokeStyle = 'rgba(150,196,224,.07)';
    c.lineWidth = 1;
    for (let x = m; x < w - m; x += 58) { c.beginPath(); c.moveTo(x, 92); c.lineTo(x, h - 92); c.stroke(); }
    for (let y = 96; y < h - 92; y += 58) { c.beginPath(); c.moveTo(m, y); c.lineTo(w - m, y); c.stroke(); }
    c.restore();
    // corner brackets
    c.save();
    c.strokeStyle = alpha(accent, 0.55);
    c.lineWidth = 2;
    const bl = 26;
    for (const [cx, cy, sx, sy] of [[m, 82, 1, 1], [w - m, 82, -1, 1], [m, h - 74, 1, -1], [w - m, h - 74, -1, -1]]) {
        c.beginPath();
        c.moveTo(cx, cy + sy * bl); c.lineTo(cx, cy); c.lineTo(cx + sx * bl, cy);
        c.stroke();
    }
    c.restore();
    rail(p, tx(ui.destRail), '', accent);
    // ── composition: wide pages put the planet right, tall ones behind ─────
    const tall = h / w > 0.9;
    const planetX = tall ? w - m - Math.min(150, w * 0.26) : w - m - Math.min(190, w * 0.2);
    const planetY = tall ? h * 0.30 : h * 0.42;
    const planetR = tall ? Math.min(88, w * 0.19) : Math.min(104, w * 0.11);
    c.save();
    c.globalAlpha = 0.5 + 0.5 * (1 - ease * 0.4);
    c.strokeStyle = alpha(accentAlt, 0.30);
    c.lineWidth = 1.4;
    c.setLineDash([3, 9]);
    c.beginPath();
    c.arc(planetX, planetY, planetR + 26, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    const ball = c.createRadialGradient(planetX - planetR * 0.42, planetY - planetR * 0.46, planetR * 0.12, planetX, planetY, planetR);
    ball.addColorStop(0, '#ffe7c6');
    ball.addColorStop(0.42, '#d69557');
    ball.addColorStop(1, '#20120c');
    c.beginPath();
    c.arc(planetX, planetY, planetR, 0, Math.PI * 2);
    c.fillStyle = ball;
    c.fill();
    c.save();
    c.translate(planetX, planetY);
    c.rotate(-0.36);
    c.strokeStyle = alpha('#ffd7a8', 0.55);
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(0, 0, planetR * 1.72, planetR * 0.4, 0, Math.PI, Math.PI * 2);
    c.stroke();
    c.restore();
    c.restore();
    text(c, tx(ui.destPlanet), planetX, planetY + planetR + 40, 15, alpha(accentHiSafe(), 0.85), 800, 'center', 4);
    // ── headline block, rising into place with the crossfade ───────────────
    const colW = tall ? w - m * 2 : Math.min(w * 0.52, w - m * 2 - planetR * 2.4);
    const baseY = tall ? h * 0.56 : h * 0.47;
    c.save();
    c.globalAlpha = 0.15 + 0.85 * ease;
    c.translate(0, (1 - ease) * 22);
    // accelerating chevrons
    const chevY = baseY - (tall ? 126 : 136), chevSize = Math.min(44, h * 0.072);
    for (let i = 0; i < 4; i++) {
        const x = m + i * (chevSize * 1.5);
        const hot = i === 3;
        c.save();
        c.globalAlpha = hot ? 1 : 0.2 + i * 0.18;
        c.strokeStyle = hot ? accentAlt : accent;
        c.lineWidth = hot ? 7 : 4.5;
        c.lineJoin = 'round';
        c.lineCap = 'round';
        if (hot) { c.shadowColor = alpha(accentAlt, 0.7); c.shadowBlur = 20; }
        c.beginPath();
        c.moveTo(x, chevY - chevSize / 2);
        c.lineTo(x + chevSize * 0.6, chevY);
        c.lineTo(x, chevY + chevSize / 2);
        c.stroke();
        c.restore();
    }
    const titleSize = Math.min(tall ? 62 : 74, w * 0.085);
    const line1 = tx(ui.destLine1);
    const line2 = tx(ui.destLine2);
    let ty = baseY;
    fit(c, line1, m, ty, colW, titleSize, C.ink, 800, 'left', -1.6, 26);
    ty += titleSize * 0.98;
    fit(c, line2, m, ty, colW, titleSize, accent, 800, 'left', -1.6, 26);
    // ── the accelerate key ─────────────────────────────────────────────────
    const keyW = Math.round(Math.min(84, w * 0.075)), keyH = Math.round(keyW * 0.86);
    const keyY = ty + Math.round(h * 0.05);
    c.save();
    c.shadowColor = alpha(accent, 0.55);
    c.shadowBlur = 30;
    rr(c, m, keyY, keyW, keyH, 14);
    c.fillStyle = 'rgba(255,214,150,.14)';
    c.fill();
    c.restore();
    rr(c, m, keyY, keyW, keyH, 14);
    c.strokeStyle = C.amberHi;
    c.lineWidth = 2;
    c.stroke();
    text(c, 'J', m + keyW / 2, keyY + keyH * 0.73, Math.round(keyH * 0.62), '#fff', 800, 'center', 0);
    const hintX = m + keyW + 18;
    const hintW = colW - keyW - 18;
    fit(c, tx(ui.destKey), hintX, keyY + keyH * 0.44, hintW, Math.round(keyH * 0.42), C.amberHi, 800, 'left', 0.4, 14);
    fit(c, tx(ui.destKeyAlt), hintX, keyY + keyH * 0.44 + Math.round(keyH * 0.36), hintW, 16, C.mute, 700, 'left', 0.2, 11);
    // The destination charge is genuinely full: this bar cannot be partial,
    // because it only exists once the island reported its own first paint.
    const barY = keyY + keyH + Math.round(h * 0.055);
    const barW = colW;
    rr(c, m, barY, barW, 8, 4);
    c.fillStyle = 'rgba(255,255,255,.07)';
    c.fill();
    rr(c, m, barY, barW, 8, 4);
    c.fillStyle = grad(c, m, 0, m + barW, 0, [[0, accent], [0.55, accentAlt], [1, ok]]);
    c.fill();
    // readiness is the bar itself; the percentage label was redundant
    c.restore();
    if (s.embedded && s.islandReady)
        regions.push({ x: 0, y: 0, w, h, id: 'nav:launch', kind: 'launch', cursor: 'pointer' });
}
function accentHiSafe() { return C.amberHi; }
const DESTINATION_SCREENS = new Set([0, 2, 3]);
function paintNav(p) {
    const { c, w, h, s, regions, tx } = p;
    c.drawImage(p.backdrop, 0, 0);
    rail(p, tx(ui.navRail), '', C.amber);
    const vi = s.lang === 'vi';
    const ready = s.islandReady;
    const hot = p.hot('nav:launch');
    if (s.embedded && ready) {
        regions.push({ x: 0, y: 0, w, h, id: 'nav:launch', kind: 'launch', cursor: 'pointer' });
    }
    text(c, tx(ui.navHeadline), 56, 168, 52, '#fff', 800, 'left', -1);
    const statusCol = ready ? C.mint : C.amberHi;
    c.beginPath();
    c.arc(64, 218, 6, 0, Math.PI * 2);
    c.fillStyle = statusCol;
    c.shadowColor = statusCol;
    c.shadowBlur = 14;
    c.fill();
    c.shadowBlur = 0;
    const statusText = ready ? tx(ui.navReady) : tx(ui.navPrep);
    fit(c, statusText, 82, 225, 560, 20, hot && ready ? '#fff' : statusCol, 800, 'left', 1.6, 14);
    rr(c, 56, 262, 520, 10, 5);
    c.fillStyle = 'rgba(255,255,255,.08)';
    c.fill();
    const fillW = ready ? 520 : Math.max(36, Math.round(520 * (s.islandProgress / 100)));
    rr(c, 56, 262, fillW, 10, 5);
    c.fillStyle = grad(c, 56, 0, 576, 0, [[0, C.amber], [1, C.cyan]]);
    c.fill();
    text(c, `${portfolio.works.length} ${tx(ui.works)} · ${String(portfolio.sections.length).padStart(2, '0')} ${tx(ui.discipline)}`, 56, 330, 15, C.mute, 700, 'left', 3);
    // destination planet
    const px = w - 210, py = 238;
    const g = c.createRadialGradient(px - 28, py - 34, 6, px, py, 96);
    g.addColorStop(0, '#ffe3bd');
    g.addColorStop(0.4, '#c98a52');
    g.addColorStop(1, '#2b1b13');
    c.save();
    c.strokeStyle = hot && ready ? C.amberHi : 'rgba(150,196,224,.2)';
    c.lineWidth = hot && ready ? 2 : 1.2;
    c.setLineDash([3, 8]);
    c.beginPath();
    c.arc(px, py, 150, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    c.translate(px, py);
    c.rotate(-0.38);
    c.strokeStyle = 'rgba(255,205,150,.5)';
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(0, 0, 150, 34, 0, Math.PI, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 78, 0, Math.PI * 2);
    c.fillStyle = g;
    c.shadowColor = 'rgba(255,154,60,.55)';
    c.shadowBlur = 36;
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,205,150,.85)';
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(0, 0, 150, 34, 0, 0, Math.PI);
    c.stroke();
    c.restore();
}
function paintLogo(p) {
    const { c, w, h } = p;
    c.fillStyle = '#060d15';
    c.fillRect(0, 0, w, h);
    c.beginPath();
    c.arc(w / 2, h / 2, 100, 0, Math.PI * 2);
    c.strokeStyle = C.amber;
    c.lineWidth = 8;
    c.shadowColor = C.amber;
    c.shadowBlur = 24;
    c.stroke();
    c.shadowBlur = 0;
    text(c, 'K', w / 2, h / 2 + 52, 150, '#fff', 800, 'center', -4);
}
function paintTagline(p) {
    const { c, w, h } = p;
    c.fillStyle = '#060d15';
    c.fillRect(0, 0, w, h);
    c.fillStyle = grad(c, 0, 0, w, h, [[0, 'rgba(255,154,60,.14)'], [1, 'rgba(143,227,255,.08)']]);
    c.fillRect(0, 0, w, h);
    // Hull nameplate: it tells the visitor which space they are standing in.
    // The three verbs that used to sit under it were a slogan, so they went.
    const label = 'MENNIVERSE';
    let size = 92;
    const maxW = w - 72;
    while (size > 24 && measure(c, label, size, 700, 2) > maxW) size -= 2;
    text(c, label, 36, h / 2 + size * 0.35, size, '#eef5fa', 700, 'left', 2);
}

/* CRT / MFD life for a physical display, chained on top of the untouched
   HX-9 fabrication patch instead of replacing it. Every uniform is prefixed so
   it cannot collide with the fabrication shader's own uTime/uColor set. */
function patchScreenMaterial(material, phase, index) {
  const fx = {
    uTriadTime: { value: 0 },
    uTriadPower: { value: 0 },
    uTriadPhase: { value: phase },
    uTriadFocus: { value: 0 },
  };
  const previous = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'hx9-triad-screen-v1-' + index;
  material.onBeforeCompile = function (shader, renderer) {
    if (typeof previous === 'function') previous.call(this, shader, renderer);
    Object.assign(shader.uniforms, fx);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        /* glsl */ `
uniform float uTriadTime; uniform float uTriadPower; uniform float uTriadPhase; uniform float uTriadFocus;
void main() {`
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
#include <map_fragment>
{
  vec2 suv = vMapUv;
  float p = clamp(uTriadPower, 0.0, 1.0);
  // 1 · power-on: bright filament → vertical opening → settle flicker
  float lineW = smoothstep(0.0, 0.22, p);
  float open = smoothstep(0.2, 0.78, p);
  float halfH = mix(0.0025, 0.52, open * open * (3.0 - 2.0 * open));
  float dy = abs(suv.y - 0.5);
  float inside = 1.0 - smoothstep(halfH - 0.004, halfH + 0.004, dy);
  float filament = exp(-dy * 260.0) * (1.0 - open) * smoothstep(0.0, 0.05, p);
  float hz = 1.0 - smoothstep(lineW, lineW + 0.02, abs(suv.x - 0.5) * 2.0);
  float edge = exp(-abs(dy - halfH) * 70.0) * smoothstep(0.2, 0.4, p) * (1.0 - smoothstep(0.75, 1.0, p));
  float settle = 1.0 - 0.28 * (1.0 - smoothstep(0.78, 1.0, p)) * (0.5 + 0.5 * sin(uTriadTime * 83.0 + suv.y * 40.0));
  vec3 base = diffuseColor.rgb * inside * settle;
  vec3 beam = vec3(0.62, 0.9, 1.0) * (filament * hz * 1.6 + edge * 0.55);
  // 2 · slow scan sweep (cool glass glint)
  float head = 1.0 - fract(uTriadTime * 0.075 + uTriadPhase);
  float sd = suv.y - head;
  float sweep = exp(-sd * sd * 2600.0) * 0.045 + exp(-sd * sd * 260.0) * 0.012;
  // 3 · vignette + faint horizontal phosphor breathing
  vec2 vc = suv - 0.5;
  float vig = 1.0 - dot(vc, vc) * 0.55;
  float breathe = 0.985 + 0.015 * sin(uTriadTime * 1.7 + uTriadPhase * 6.28);
  diffuseColor.rgb = (base + vec3(0.45, 0.8, 1.0) * sweep * inside * smoothstep(0.85, 1.0, p)) * vig * breathe + beam;
}`
      );
  };
  material.needsUpdate = true;
  return fx;
}


// Texture resolution per screen. The three recruiter surfaces are sampled close
// to 1:1 in the dock and only moderately enlarged when the camera reads one of
// them, so half the authored layout keeps the old texture footprint on a
// software renderer while staying sharp on a real GPU.
const TEXTURE_SCALE = { 0: 1, 2: 1, 3: 1, 5: 1, 1: 1, 6: 1, default: 1 };
const SIZES = {
    0: [1536, 730], // centre · selected works
    2: [1024, 758], // left · identity
    3: [1024, 758], // right · evidence
    5: [1024, 448], // canopy · destination
    1: [256, 256], // K logo
    6: [512, 512], // MENNIVERSE tag
};
const INTERACTIVE = new Set([0, 2, 3, 5]);
const IDLE_BEFORE_AUTOPLAY = 11;
const DESTINATION_HOLD = 8;
const FADE_MS = 560; // crossfade between a screen's content and the takeover
const TRIAD_ORDER = [2, 0, 3]; // identity, works, evidence - left to right
// Leaving a display is an upward gesture, never a sideways one: sweeping across
// the cockpit used to snap the eye back mid-sweep, which read as a stutter. The
// rule itself lives in `ship/exitRules` so it can be tested without a browser.
const AUTOPLAY_EVERY = 7.5;
const IS_EMBEDDED = typeof window !== 'undefined' && window.parent !== window;
/**
 * One triad for the whole experience. Every display is a single static
 * canvas texture that is repainted only when its state changes; interaction is
 * resolved from the ray-cast UV, so there is no DOM projection or layout work.
 */
class TriadSurfaces {
    state = {
        lang: 'vi',
        selected: portfolio.home_order[0],
        prev: portfolio.home_order[0],
        transition: 1,
        discipline: null,
        allMode: false,
        page: 0,
        hover: null,
        focused: 'dock',
        embedded: IS_EMBEDDED,
        islandReady: !IS_EMBEDDED,
        islandProgress: IS_EMBEDDED ? 0 : 100,
        destination: false,
        destinationAt: 0,
    };
    onChange;
    onLaunch;
    surfaces = new Map();
    images = new Map();
    soft = new Map();
    lastInput = performance.now() / 1000;
    lastAuto = 0;
    fontsReady = false;
    forcePaint = false;
    constructor() {
        for (const [id, m] of Object.entries(media)) {
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => this.dirtyAll();
            img.src = m.src;
            this.images.set(id, img);
        }
        triadRefs.add(this);
        void ensureFonts().then(() => {
            this.fontsReady = true;
            this.dirtyAll();
        });
    }
    enablePainting() {
        this.fontsReady = true;
        this.forcePaint = true;
        this.dirtyAll();
    }
    dispose() {
        for (const s of this.surfaces.values())
            s.texture.dispose();
        this.surfaces.clear();
        this.images.clear();
        this.soft.clear();
    }
    interactive(index) { return INTERACTIVE.has(index); }
    attachSurface(index, mesh) {
        const size = SIZES[index];
        if (!size || this.surfaces.has(index))
            return null;
        const [w, h] = size;
        const canvas = document.createElement('canvas');
        const scale = TEXTURE_SCALE[index] || TEXTURE_SCALE.default;
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const c = canvas.getContext('2d', { alpha: false });
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 1;
        texture.minFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        const accent = index === 0 ? C.amber : index === 2 ? C.cyan : index === 3 ? C.amber : C.amber;
        const paint = index === 0 ? paintWorks : index === 2 ? paintIdentity : index === 3 ? paintEvidence
            : index === 5 ? paintNav : index === 1 ? paintLogo : paintTagline;
        const backdrop = makeBackdrop(w, h, accent, index === 2 ? 'left' : index === 3 ? 'right' : 'center');
        const material = mesh.material;
        material.map = texture;
        material.color.setRGB(1, 1, 1);
        material.toneMapped = false;
        // Quantised geometry can sit a hair behind its bezel plate; bias the glass forward.
        material.polygonOffset = true;
        material.polygonOffsetFactor = -4;
        material.polygonOffsetUnits = -4;
        if (index === 5) {
            material.opacity = 1;
            material.transparent = false;
            material.depthWrite = false;
        }
        if ('emissive' in material)
            material.emissive?.setRGB(0, 0, 0);
        const fx = patchScreenMaterial(material, (index * 0.173) % 1, index);
        this.surfaces.set(index, { index, w, h, scale, canvas, c, texture, backdrop, regions: [], dirty: true, paint, fx });
        return fx;
    }
    // ── painting ────────────────────────────────────────────────────────────
    dirtyAll() { for (const s of this.surfaces.values())
        s.dirty = true; }
    mark(...indexes) { for (const i of indexes) {
        const s = this.surfaces.get(i);
        if (s)
            s.dirty = true;
    } }
    tx = (l) => (l ? l[this.state.lang] : '');
    flush() {
        if (!this.fontsReady && !this.forcePaint)
            return;
        for (const s of this.surfaces.values()) {
            if (!s.dirty)
                continue;
            s.dirty = false;
            s.regions = [];
            const st = this.state;
            const p = {
                c: s.c, w: s.w, h: s.h, regions: s.regions, s: st, index: s.index, backdrop: s.backdrop,
                hot: (id) => st.hover === `${s.index}:${id}`,
                tx: this.tx,
                img: (id) => { const i = this.images.get(id); return i && i.complete && i.naturalWidth ? i : null; },
                soft: (id, w, h) => {
                    const key = `${id}:${w}x${h}`;
                    let cached = this.soft.get(key);
                    if (!cached) {
                        const i = this.images.get(id);
                        if (!i || !i.complete || !i.naturalWidth)
                            return null;
                        cached = blurred(i, w, h);
                        this.soft.set(key, cached);
                    }
                    return cached;
                },
            };
            const takeover = st.destination && DESTINATION_SCREENS.has(s.index) && st.embedded;
            const fade = s.from && s.fadeAt ? Math.min(1, (performance.now() - s.fadeAt) / FADE_MS) : 1;
            p.appear = fade;
            s.c.save();
            if (s.scale !== 1)
                s.c.scale(s.scale, s.scale);
            (takeover ? paintDestination : s.paint)(p);
            s.c.restore();
            // Crossfade from whatever the glass was showing, so the takeover and
            // the return never cut. Repainting is requested until it settles.
            if (fade < 1) {
                s.c.save();
                s.c.globalAlpha = 1 - fade * fade * (3 - 2 * fade);
                s.c.drawImage(s.from, 0, 0);
                s.c.restore();
                s.dirty = true;
                s.texture.needsUpdate = true;
            }
            else if (s.from) {
                s.from = null;
                s.fadeAt = 0;
            }
            s.texture.needsUpdate = true;
        }
    }
    // ── interaction ─────────────────────────────────────────────────────────
    touch() { this.lastInput = performance.now() / 1000; }
    regionAt(index, u, v) {
        const s = this.surfaces.get(index);
        if (!s)
            return null;
        const x = u * s.w, y = (1 - v) * s.h;
        for (let i = s.regions.length - 1; i >= 0; i--) {
            const r = s.regions[i];
            if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
                return r;
        }
        return null;
    }
    // Freeze what a surface is showing right now; the next paint fades from it.
    snapshot(index) {
        const s = this.surfaces.get(index);
        if (!s || !s.canvas)
            return;
        const copy = document.createElement('canvas');
        copy.width = s.canvas.width;
        copy.height = s.canvas.height;
        const c = copy.getContext('2d');
        if (!c)
            return;
        c.drawImage(s.canvas, 0, 0);
        s.from = copy;
        s.fadeAt = performance.now();
        s.dirty = true;
    }
    setHover(key) {
        if (key === this.state.hover)
            return;
        const old = this.state.hover;
        this.state.hover = key;
        for (const k of [old, key])
            if (k)
                this.mark(Number(k.split(':')[0]));
    }
    pointer(index, u, v, focused) {
        this.touch();
        const r = this.regionAt(index, u, v);
        this.setHover(r ? `${index}:${r.id}` : null);
        return { cursor: r?.cursor === 'pointer' || (!focused && !r) ? 'pointer' : 'default' };
    }
    leave() { this.setHover(null); }
    select(id, quiet = false) {
        if (!works.has(id) || id === this.state.selected)
            return;
        this.state.prev = this.state.selected;
        this.state.selected = id;
        this.state.transition = 0;
        const idx = activeListIndex(this.state, id);
        if (idx >= 0)
            this.state.page = Math.floor(idx / 6);
        if (!quiet)
            this.touch();
        this.mark(0, 3);
        this.onChange?.();
    }
    click(index, u, v, focused) {
        this.touch();
        const r = this.regionAt(index, u, v);
        if (!r)
            return focused ? 'none' : 'focus';
        switch (r.kind) {
            case 'work':
                this.select(r.data);
                return 'consumed';
            case 'lang':
                this.state.lang = this.state.lang === 'vi' ? 'en' : 'vi';
                this.dirtyAll();
                this.onChange?.();
                return 'consumed';
            case 'mode': {
                this.state.discipline = null;
                this.state.allMode = r.data === 'all';
                this.state.page = 0;
                const list = activeListFor(this.state);
                if (!list.includes(this.state.selected) && list[0])
                    this.select(list[0]);
                this.mark(0, 2, 3);
                return 'consumed';
            }
            case 'page': {
                const list = activeListFor(this.state);
                const totalPages = Math.max(1, Math.ceil(list.length / 6));
                this.state.page = ((this.state.page ?? 0) + r.data + totalPages) % totalPages;
                const firstOnPage = list[this.state.page * 6];
                if (firstOnPage)
                    this.select(firstOnPage);
                this.mark(0, 3);
                return 'consumed';
            }
            case 'discipline': {
                const id = r.data;
                this.state.discipline = this.state.discipline === id ? null : id;
                this.state.page = 0;
                const list = activeListFor(this.state);
                const pick = list.includes(this.state.selected) ? this.state.selected : list[0];
                if (pick)
                    this.select(pick);
                this.mark(0, 2, 3);
                return 'consumed';
            }
            case 'link':
            case 'channel':
                if (!focused)
                    return 'focus';
                if (r.data)
                    window.open(r.data, '_blank', 'noopener,noreferrer');
                return 'consumed';
            case 'launch':
                if (this.state.islandReady && this.onLaunch) {
                    this.onLaunch();
                    return 'consumed';
                }
                return 'none';
            default:
                return 'consumed';
        }
    }
    setIslandGate(ready, progress) {
        const pct = ready ? 100 : Math.max(0, Math.min(99, Math.round(progress)));
        if (this.state.islandReady === ready && this.state.islandProgress === pct)
            return;
        const arriving = ready && !this.state.islandReady;
        this.state.islandReady = ready;
        this.state.islandProgress = pct;
        if (arriving) {
            this.state.destination = true;
            this.state.destinationAt = performance.now() / 1000 + DESTINATION_HOLD;
            for (const index of TRIAD_ORDER) this.snapshot(index);
            this.mark(0, 2, 3);
        }
        this.mark(5);
    }
    key(code) {
        this.touch();
        const order = activeListFor(this.state);
        const at = order.indexOf(this.state.selected);
        if (code === 'ArrowRight' || code === 'ArrowDown') {
            this.select(order[(at + 1 + order.length) % order.length]);
            return true;
        }
        if (code === 'ArrowLeft' || code === 'ArrowUp') {
            this.select(order[(at - 1 + order.length) % order.length]);
            return true;
        }
        const m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
        if (m) {
            this.select(order[Number(m[1]) - 1]);
            return true;
        }
        if (code === 'KeyL') {
            this.state.lang = this.state.lang === 'vi' ? 'en' : 'vi';
            this.dirtyAll();
            this.onChange?.();
            return true;
        }
        return false;
    }
    setFocus(f) { this.state.focused = f; this.mark(0); }
    tick(_t, dt) {
        const st = this.state;
        if (st.destination && performance.now() / 1000 > st.destinationAt) {
            st.destination = false;
            for (const index of TRIAD_ORDER) this.snapshot(index);
            this.mark(0, 2, 3);
        }
        // Keep a crossfade alive even when nothing else changes.
        for (const s of this.surfaces.values())
            if (s.from && s.fadeAt) { s.dirty = true; break; }
        if (st.transition < 1) {
            st.transition = Math.min(1, st.transition + dt / 0.6);
            this.mark(0, 3);
        }
        const now = performance.now() / 1000;
        if (st.focused !== 'dock' && st.focused !== 'all') {
            this.lastAuto = now;
            return;
        }
        if (now - this.lastInput > IDLE_BEFORE_AUTOPLAY && now - this.lastAuto > AUTOPLAY_EVERY) {
            this.lastAuto = now;
            const order = portfolio.home_order;
            const at = order.indexOf(st.selected);
            this.select(order[(at + 1) % order.length], true);
        }
    }
}
{};


/* ────────────────────────────────────────────────────────────────────────────
   Screen adapter for the untouched SpaceScene contract:
     displays = { prepare, attach(screen), update(now, intro, warp, reduced),
                  project(camera, w, h, intro, warp), park, dispose }
   ──────────────────────────────────────────────────────────────────────────── */
const PANEL_ORDER = [2, 0, 3]; // identity, selected works, evidence (DOM order)
const PANEL_LABEL = {
  2: `HX—9 / 01 · ${ui.d1.vi} · ${ui.d1.en}`,
  0: `HX—9 / 02 · ${ui.d2.vi} · ${ui.d2.en}`,
  3: `HX—9 / 03 · ${ui.d3.vi} · ${ui.d3.en}`,
};
const esc = value => String(value ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function createExhibition(renderer) {
  const triad = new TriadSurfaces();
  const surfaces = new Map(); // screen index → { mesh, fx }
  const interactive = [];
  const canvas = renderer?.domElement ?? null;
  const host = document.createElement('div');
  host.className = 'hx9-exhibition';
  host.setAttribute('data-hx9-displays', 'triad');
  const panels = new Map();
  for (const index of PANEL_ORDER) {
    const panel = document.createElement('section');
    panel.className = 'ex-panel';
    panel.dataset.screen = String(index);
    panel.setAttribute('aria-label', PANEL_LABEL[index]);
    panel.tabIndex = -1;
    host.append(panel);
    panels.set(index, panel);
  }
  // The virtual hand: the cockpit hides the cursor, so the only way to learn the
  // two gestures is to be shown them. It never takes a pointer event itself.
  const hand = document.createElement('div');
  hand.className = 'ex-hand';
  hand.setAttribute('hidden', '');
  hand.setAttribute('aria-hidden', 'true');
  hand.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M8.5 13.5V6a1.5 1.5 0 0 1 3 0v6"/>' +
    '<path d="M11.5 12V4.5a1.5 1.5 0 0 1 3 0V12"/>' +
    '<path d="M14.5 12V6.5a1.5 1.5 0 0 1 3 0V15"/>' +
    '<path d="M8.5 13.5 6.6 11a1.5 1.5 0 0 0-2.3 1.9l3 4.3A5.6 5.6 0 0 0 11.8 20h2.7a3 3 0 0 0 3-3"/>' +
    '</svg><span class="ex-hand-label"></span>';
  host.append(hand);
  let handTimer = 0;
  function hideHand() {
    if (hand.dataset.show !== 'true') return;
    hand.dataset.show = 'false';
    clearTimeout(handTimer);
    handTimer = window.setTimeout(() => hand.setAttribute('hidden', ''), 320);
  }
  function showHand(kind) {
    if (disposed || parked || !introCompleted) return;
    hand.querySelector('.ex-hand-label').textContent = tx(kind === 'dock' ? ui.handDock : ui.handReading);
    hand.removeAttribute('hidden');
    requestAnimationFrame(() => { hand.dataset.show = 'true'; });
    clearTimeout(handTimer);
    handTimer = window.setTimeout(hideHand, 6400);
  }
  document.body.append(host);

  const reducedQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const ndc = new THREE.Vector2();
  // `armed` is the difference between "the pointer is somewhere" and "the
  // visitor moved it". Opening the displays with E must not read the resting
  // pointer as a request to lean into whatever happens to sit under it.
  const pointer = { x: 0, y: 0, inside: false, dirty: false, armed: false, anchorY: 0 };
  let cameraRef = null;
  let introCompleted = false;
  let parked = false;
  let disposed = false;
  let lastNow = 0;
  let mode = 'dock';
  let selected = triad.state.selected;
  let gate = { ready: triad.state.islandReady, progress: triad.state.islandProgress };
  // One gesture, one job (laptop):
  //   cockpit  - no cursor at all; E opens the three displays; Enter/J launches
  //   displays - the cursor appears; a display under it leans the eye in;
  //              the gap between two displays holds the eye halfway;
  //              riding above the top edge (or leaving the canvas) goes back
  let pairKey = '';
  let pairWanted = null;
  const rects = new Map();
  let unionRect = null;

  const isFocused = index => mode === index || index === 5;

  /* ── content mirror: same facts, real links, real buttons ─────────────── */
  const lang = () => triad.state.lang;
  const tx = value => (value ? value[lang()] ?? value.vi : '');
  function syncA11y() {
    if (disposed) return;
    const person = portfolio.person;
    const identity = panels.get(2);
    if (identity) {
      identity.innerHTML = [
        `<h2>${esc(tx(person.name))}</h2>`,
        `<p class="ex-role-line">${esc(tx(person.role))}</p>`,
        `<p>${esc(tx(person.lead))}</p>`,
        `<p class="ex-education">${esc(tx(person.location))} · ${esc(tx(person.phone))}</p>`,
        `<p class="ex-education">${esc(tx(person.education))}</p>`,
        `<ul>${portfolio.sections.map(section =>
          `<li><span>${esc(tx(section.label))}</span> <b>${section.work_ids.length}</b></li>`).join('')}</ul>`,
        `<p class="ex-keys">${esc(tx(ui.keysSelect))} · ${esc(tx(ui.keysSwipe))} · ${esc(tx(ui.keysAll))} · ${esc(tx(ui.keysBack))}</p>`,
      ].join('');
    }
    const worksPanel = panels.get(0);
    if (worksPanel) {
      const titles = portfolio.home_order.map((id, position) => {
        const work = works.get(id);
        if (!work) return '';
        const current = id === triad.state.selected ? ' aria-current="true"' : '';
        return `<li><button type="button" data-work="${esc(id)}"${current}>${esc(tx(work.title))}</button>` +
          `<span class="ex-num">${String(position + 1).padStart(2, '0')}</span>` +
          `<span class="ex-work-role">${esc(tx(work.role))}</span></li>`;
      }).join('');
      worksPanel.innerHTML = `<h2>${esc(tx(ui.d2))}</h2><ul class="ex-works">${titles}</ul>` +
        `<p class="ex-keys">${portfolio.works.length} ${esc(tx(ui.works))}</p>`;
    }
    const evidence = panels.get(3);
    if (evidence) {
      const work = works.get(triad.state.selected);
      const state = work ? statuses[work.status]?.[lang() === 'vi' ? 0 : 1] : '';
      const ready = triad.state.islandReady;
      evidence.innerHTML = `<h2>${esc(tx(ui.d3))}</h2>` +
        `<p class="ex-evidence-title">${esc(tx(work?.title))}</p>` +
        (state ? `<p class="ex-evidence-state">${esc(state)}</p>` : '') +
        `<p>${esc(tx(work?.headline ?? work?.summary))}</p>` +
        `<p class="ex-contribution">${esc(tx(ui.contribution))}: ${esc(tx(work?.role))}</p>` +
        `<ul class="ex-channels">${social.map(channel =>
          `<li><a href="${esc(channel.url)}" rel="noopener noreferrer" target="_blank">${esc(channel.label)}</a></li>`).join('')}</ul>` +
        `<button type="button" class="ex-launch" data-launch="true"${ready ? '' : ' aria-disabled="true"'}>` +
        `${esc(tx(ui.a11yEnter))}</button>` +
        `<p class="ex-keys">${esc(tx(ready ? ui.navReady : ui.navPrep))}</p>`;
    }
  }
  triad.onChange = () => {
    if (triad.state.selected !== selected) {
      selected = triad.state.selected;
      const work = works.get(selected);
      if (work) window.dispatchEvent(new CustomEvent('orbita-exhibition-selection', { detail: { id: work.id, title: tx(work.title) } }));
    }
    syncA11y();
  };
  triad.onLaunch = () => {
    if (!triad.state.islandReady) return;
    window.dispatchEvent(new Event('orbita-hx9-enter'));
  };

  host.addEventListener('click', event => {
    const workButton = event.target?.closest?.('[data-work]');
    if (workButton) { triad.select(workButton.dataset.work); return; }
    if (event.target?.closest?.('[data-launch]')) {
      event.preventDefault();
      triad.click(5, 0.5, 0.5, true);
    }
  });

  /* ── picking ──────────────────────────────────────────────────────────── */
  function pick(clientX, clientY) {
    if (!cameraRef || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(ndc, cameraRef);
    const hit = raycaster.intersectObjects(interactive, false)[0];
    if (!hit?.uv) return null;
    const index = hit.object.userData.hx9TriadIndex;
    if (index === undefined) return null;
    return { index, u: hit.uv.x, v: hit.uv.y };
  }
  // Where each display currently sits, in CSS pixels. The gap between two of
  // them is a real place on the screen, and riding above them is the way out,
  // so both need the projected quads, not just the ray-cast hit.
  function measure() {
    rects.clear();
    unionRect = null;
    if (!cameraRef || !canvas) return rects;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return rects;
    const v = new THREE.Vector3();
    const eyeSpace = new THREE.Vector3();
    for (const [index, entry] of surfaces) {
      const mesh = entry?.mesh;
      if (!mesh || !SIZES[index] || index === 5) continue;
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, seen = 0;
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y]) {
          v.set(x, y, (b.min.z + b.max.z) / 2).applyMatrix4(mesh.matrixWorld);
          // A display partly behind the eye projects mirrored coordinates; a
          // rect built from those would swallow the whole window.
          eyeSpace.copy(v).applyMatrix4(cameraRef.matrixWorldInverse);
          if (eyeSpace.z > -0.05) continue;
          v.project(cameraRef);
          if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
          seen += 1;
          const px = (v.x * 0.5 + 0.5) * box.width;
          const py = (-v.y * 0.5 + 0.5) * box.height;
          minX = Math.min(minX, px); maxX = Math.max(maxX, px);
          minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        }
      if (seen < 4) continue;
      rects.set(index, { left: minX, right: maxX, top: minY, bottom: maxY });
      unionRect = unionRect
        ? { left: Math.min(unionRect.left, minX), right: Math.max(unionRect.right, maxX),
            top: Math.min(unionRect.top, minY), bottom: Math.max(unionRect.bottom, maxY) }
        : { left: minX, right: maxX, top: minY, bottom: maxY };
    }
    // Opt-in probe for the browser acceptance run: the same rects the hover
    // logic just used, so the test aims at what the visitor aims at instead of
    // guessing fractions of the viewport.
    if (window.__orbitaProbe) window.__orbitaDisplayRects = { rects: Object.fromEntries(rects), union: unionRect };
    if (window.__orbitaProbe) {
      // Hand the acceptance run the same hit test the visitor's pointer uses,
      // so it aims at real geometry instead of guessing screen fractions.
      window.__orbitaProbePick = pick;
      window.__orbitaProbeGap = gapAt;
    }
    return rects;
  }
  // Two displays side by side: the space between their projected edges is the
  // halfway view. Nothing else is blended, so the eye never drifts on its own.
  function gapAt(x, y) {
    if (!unionRect) measure();
    if (!unionRect || y < unionRect.top || y > unionRect.bottom) return null;
    const list = [...rects.entries()].sort((a, b) => a[1].left - b[1].left);
    for (let i = 0; i < list.length - 1; i += 1) {
      const a = list[i], b = list[i + 1];
      if (x > a[1].right && x < b[1].left) {
        const span = Math.max(1, b[1].left - a[1].right);
        return { a: a[0], b: b[0], t: Math.min(1, Math.max(0, (x - a[1].right) / span)) };
      }
    }
    return null;
  }
  function focusScreen(index) {
    pairKey = '';
    pairWanted = null;
    hideHand();
    window.dispatchEvent(new CustomEvent('orbita-screen-focus-request', { detail: index }));
  }
  function focusPair(a, b, t) {
    const key = a + ':' + b + ':' + t.toFixed(2);
    pairWanted = { a, b, t };
    if (key === pairKey) return;
    pairKey = key;
    hideHand();
    window.dispatchEvent(new CustomEvent('orbita-screen-focus-request', { detail: { pair: true, a, b, t } }));
  }
  // Leaving a display lands on the three-screen view, not on the pilot seat:
  // the seat is what E gave up, so E is what goes back to it.
  function liftOut() {
    const wasPair = pairKey !== '';
    pairKey = '';
    pairWanted = null;
    if (mode === 'dock' || (mode === 'all' && !wasPair)) return;
    window.dispatchEvent(new CustomEvent('orbita-screen-focus-request', { detail: 'all' }));
  }
  function hover() {
    if (parked || disposed || !introCompleted) { triad.leave(); return; }
    // Cockpit view: the pointer is not a tool here, so it is not shown and it
    // does not move the eye. E is what opens the displays.
    if (mode === 'dock') {
      if (canvas) canvas.style.cursor = 'none';
      triad.leave();
      return;
    }
    if (!pointer.inside) return;
    const hit = pick(pointer.x, pointer.y);
    if (hit) {
      const result = triad.pointer(hit.index, hit.u, hit.v, isFocused(hit.index));
      canvas.style.cursor = result?.cursor ?? 'default';
      pairKey = '';
      pairWanted = null;
      // Where the visitor last touched the glass: the exit is measured from here.
      pointer.anchorY = pointer.y;
      hideHand();
      if ([0, 2, 3].includes(hit.index) && mode !== hit.index) focusScreen(hit.index);
      return;
    }
    triad.leave();
    canvas.style.cursor = 'default';
    const gap = gapAt(pointer.x, pointer.y);
    if (gap) { focusPair(gap.a, gap.b, gap.t); return; }
    // Out of a display needs two things at once: the pointer is above the glass,
    // and it climbed there from where it last touched a display. A sideways
    // sweep passes the first test on a corner but never the second, so it can
    // no longer shake the camera back and forth.
    if (unionRect && exitByLift(pointer.y, unionRect.top, pointer.anchorY)) {
      hideHand();
      liftOut();
    }
  }
  function activate(hit) {
    const result = triad.click(hit.index, hit.u, hit.v, isFocused(hit.index));
    if (result === 'focus' && (hit.index === 0 || hit.index === 2 || hit.index === 3)) {
      window.dispatchEvent(new CustomEvent('orbita-screen-focus-request', { detail: hit.index }));
    }
  }

  /* ── input ────────────────────────────────────────────────────────────── */
  const onPointerMove = event => { pointer.x = event.clientX; pointer.y = event.clientY; pointer.inside = true; pointer.dirty = true; pointer.armed = true; };
  const onPointerLeave = () => {
    pointer.inside = false; pointer.dirty = true;
    pairKey = '';
    // Leaving the canvas is one of the two ways out of a display.
    if (introCompleted && mode !== 'dock') liftOut();
    if (canvas) canvas.style.cursor = mode === 'dock' ? 'none' : 'default';
  };
  const onClick = event => {
    if (parked || disposed || !introCompleted || event.button !== 0) return;
    const hit = pick(event.clientX, event.clientY);
    // Cockpit view: the pointer is hidden here, so a tap on a display opens the
    // reading view (phones have no E) and any other tap is the launch prompt the
    // canopy is already showing. Enter and J launch too.
    if (mode === 'dock') {
      if (hit && [0, 2, 3].includes(hit.index)) { focusScreen(hit.index); return; }
      if (gate.ready) window.dispatchEvent(new Event('orbita-hx9-enter'));
      return;
    }
    if (hit) { activate(hit); return; }
    // Touch has no hover: a tap on the empty cockpit lifts one step, the same
    // step the mouse takes when it leaves the glass. A second tap from the
    // three-screen view goes back to the pilot seat, since phones have no E.
    if (mode === 'all' && pairKey === '') {
      window.dispatchEvent(new CustomEvent('orbita-screen-focus-request', { detail: 'dock' }));
      return;
    }
    liftOut();
  };
  const onKey = event => {
    if (parked || disposed || !introCompleted || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const target = event.target;
    if (target?.isContentEditable || target?.closest?.('input,textarea,select,button,a,[role="button"]')) return;
    // Enter / E / Escape belong to the ship entry and the reading-view camera.
    if (event.code === 'Enter' || event.code === 'KeyE' || event.code === 'Escape') return;
    if (triad.key(event.code)) event.preventDefault();
  };
  const onCameraMode = event => {
    mode = event.detail ?? 'dock';
    pairKey = '';
    pointer.dirty = true;
    pointer.armed = false;
    pointer.anchorY = pointer.y;
    if (canvas) canvas.style.cursor = mode === 'dock' ? 'none' : 'default';
    showHand(mode === 'dock' ? 'dock' : 'reading');
  };
  canvas?.addEventListener('pointermove', onPointerMove);
  canvas?.addEventListener('pointerleave', onPointerLeave);
  canvas?.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  window.addEventListener('orbita-camera-mode', onCameraMode);

  /* ── lifecycle ────────────────────────────────────────────────────────── */
  function setIslandGate(ready, progress) {
    const next = { ready: ready === true, progress: Math.max(0, Math.min(100, Number(progress) || 0)) };
    if (next.ready === gate.ready && next.progress === gate.progress) return;
    gate = next;
    triad.setIslandGate(next.ready, next.progress);
    syncA11y();
  }
  function prepare() {
    syncA11y();
    return ensureFonts();
  }
  function attach(screen) {
    const index = screen?.index;
    if (disposed || index === 4 || !SIZES[index]) return false;
    // SpaceScene drives the power-up as `material.color = base × hx.screenPower()`;
    // the base must be white for the painted texture to survive that multiply.
    screen.base?.setRGB(1, 1, 1);
    const created = triad.attachSurface(index, screen.mesh);
    if (!surfaces.has(index)) {
      screen.mesh.userData.hx9TriadIndex = index;
      surfaces.set(index, { mesh: screen.mesh, fx: created });
      if (INTERACTIVE.has(index)) interactive.push(screen.mesh);
    }
    if (created) {
      screen.mesh.material.needsUpdate = true;
      syncA11y();
    }
    return true;
  }
  function update(now, introDone) {
    if (disposed || parked) return;
    const wasComplete = introCompleted;
    introCompleted = introDone === true;
    if (!wasComplete && introCompleted) showHand(mode === 'dock' ? 'dock' : 'reading');
    const time = now / 1000;
    const dt = lastNow ? Math.min(0.05, Math.max(0, (now - lastNow) / 1000)) : 1 / 60;
    lastNow = now;
    const still = reducedQuery?.matches === true;
    let lit = 0;
    for (const { mesh, fx } of surfaces.values()) {
      if (!fx) continue;
      fx.uTriadTime.value = still ? 0 : time;
      // Reuse the untouched power-up ramp instead of duplicating its cue table.
      const color = mesh.material.color;
      const power = Math.min(1, Math.max(0, Math.max(color.r, color.g, color.b)));
      fx.uTriadPower.value = power;
      fx.uTriadFocus.value = isFocused(mesh.userData.hx9TriadIndex) ? 1 : 0;
      lit = Math.max(lit, power);
    }
    // The screens are black until the fabrication build powers them on, so no
    // canvas work is spent while the ship is still being assembled.
    if (!lit && !introCompleted) return;
    // The ZIP's idle autoplay belongs to a settled dock, never to the build
    // cinematic: keep the featured work stable until the cockpit is ready.
    const gate = introCompleted ? (mode === 'pair' ? 'all' : mode) : 'paused';
    if (triad.state.focused !== gate) triad.state.focused = gate;
    triad.tick(time, dt);
    triad.flush();
  }
  function project(camera) {
    if (disposed) return;
    cameraRef = camera;
    if (parked || !introCompleted) return;
    // The projected quads only change when the camera does, so they are taken
    // once per frame that also needs them, never per pointer event.
    if (pointer.dirty) { pointer.dirty = false; measure(); if (pointer.armed) hover(); }
    // Written after hover(), so the run sees the cursor the visitor would see.
    if (window.__orbitaProbe) window.__orbitaProbeState = { mode, parked, introCompleted, inside: pointer.inside, armed: pointer.armed, cursor: canvas?.style.cursor ?? null };
  }
  function park() {
    parked = true;
    hideHand();
    triad.leave();
    if (canvas) {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.style.cursor = 'default';
    }
    window.removeEventListener('keydown', onKey);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    park();
    window.removeEventListener('orbita-camera-mode', onCameraMode);
    triad.dispose();
    surfaces.clear();
    interactive.length = 0;
    host.remove();
    panels.clear();
  }
  return { prepare, attach, update, project, park, dispose, setIslandGate };
}


export { portfolio, works, sections, social, media, statuses, ui, ensureFonts, TriadSurfaces };
