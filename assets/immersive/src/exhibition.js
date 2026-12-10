import {language as deckLanguage,setLocale,observeLocale,say} from './deck-locale.js';
import {authorRoles} from './readme-reader.js';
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
import { Text as SpatialText } from 'ship/spatialText';
import { createPortfolioSurface } from 'ship/lite-portfolio';
import { makeCatalog,opening } from './recruiter-catalog.js?v=1210-keys2';
import { createDeckPainter } from './recruiter-paint.js';
import { createDeckUI } from './recruiter-ui.js?v=1210-keys2';
import { createSpatialDeck } from './spatial-deck.js?v=1210-entry7';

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
const promptToPlay = mediaUrl('prompt-to-play-vnggames.webp?v=imj3883');
const portfolio = content;
const deckCatalog = makeCatalog(portfolio,{apexDuel:false});
const recruiter = new URL(location.href).searchParams.get("legacy") !== "1";
// Explicit old-deck compatibility route for regression comparison, never automatic.
const spatialRecruiter = recruiter && new URL(location.href).searchParams.get("deck") !== "canvas";
const defaultProject=opening(deckCatalog);
const workById = id => deckCatalog.find(w=>w.id===id);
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
    'prompt-to-play-vnggames': { src: promptToPlay, color: '#c87339', focus: [0.52, 0.36] },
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
const workProofs = {
    'mot-chut-yeu-thuong-3': {
        badge: { vi: '500 SUẤT HỌC BỔNG · 2.000 MŨ BẢO HIỂM', en: '500 GRANTS · 2,000 HELMETS' },
        tag: { vi: '500 HỌC BỔNG', en: '500 GRANTS' },
        tier: 'impact',
    },
    'que-qua-quao': {
        badge: { vi: '1,1M VIEWS · 4.000+ FOLLOWERS', en: '1.1M VIEWS · 4,000+ FOLLOWERS' },
        tag: { vi: '1,1M VIEWS', en: '1.1M VIEWS' },
        tier: 'impact',
    },
    'prompt-to-play-vnggames': {
        badge: { vi: 'TOP 26 · VNGGAMES 24H GAME JAM', en: 'TOP 26 · VNGGAMES 24H GAME JAM' },
        tag: { vi: 'TOP 26', en: 'TOP 26' },
        tier: 'award',
    },
    mathpath: {
        badge: { vi: '7 CHẶNG HỌC · LIVING BOARD', en: '7 STAGES · LIVING BOARD' },
        tag: { vi: '7 CHẶNG HỌC', en: '7 STAGES' },
        tier: 'product',
    },
    'apex-chaos': {
        badge: { vi: 'CHƠI NGAY TRÊN ITCH.IO · 5 ĐẤU TRƯỜNG', en: 'PLAYABLE ON ITCH.IO · 5 ARENAS' },
        tag: { vi: 'ITCH.IO', en: 'ITCH.IO' },
        tier: 'live',
    },
    'neu-ngay-mai': {
        badge: { vi: 'PHÁT HÀNH SPOTIFY · LYRIC VIDEO', en: 'ON SPOTIFY · LYRIC VIDEO' },
        tag: { vi: 'SPOTIFY', en: 'SPOTIFY' },
        tier: 'release',
    },
};
const ui = {
    d1: { vi: 'HỒ SƠ PHI CÔNG', en: 'PILOT PROFILE' },
    d2: { vi: 'DỰ ÁN', en: 'PROJECTS' },
    d3: { vi: 'VAI TRÒ & KẾT QUẢ', en: 'ROLE & OUTCOME' },
    discipline: { vi: 'LĨNH VỰC', en: 'DISCIPLINES' },
    contribution: { vi: 'PHẦN ĐÃ LÀM', en: 'PART DONE' },
    overview: { vi: 'TỔNG QUAN', en: 'OVERVIEW' },
    outcome: { vi: 'KẾT QUẢ', en: 'OUTCOME' },
    related: { vi: 'DỰ ÁN KHÁC', en: 'OTHER PROJECTS' },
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
    works: { vi: 'DỰ ÁN', en: 'PROJECTS' },
    featured: { vi: 'DỰ ÁN TIÊU BIỂU', en: 'SELECTED PROJECTS' },
    keysSelect: { vi: '‹ › ĐỔI DỰ ÁN', en: '‹ › CHANGE PROJECT' },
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
    const size = fit(c, first, nx, 146, 600, 74, C.ink, 800, 'left', -1.5);
    const lastY = 146 + size * 0.94;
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
    c.fillRect(nx, lastY + 12, 74, 3.5);
    fit(c, tx(person.role), nx, lastY + 42, 610, 23.5, C.cyan, 800, 'left', 0.2);
    const leadY = lastY + 72;
    const leadLines = wrap(c, tx(person.lead), nx, leadY, 616, 19.5, 25, '#dce8f2', 500, 2);
    // primary experience card (Sen Viet internship) above secondary contact pills
    const expTxt = tx(person.experience);
    const expY = leadY + Math.max(1, leadLines) * 25 + 10;
    let pillY = expY;
    if (expTxt) {
        const expW = w - 48 - nx;
        const expH = 38;
        rr(c, nx, expY, expW, expH, 10);
        c.fillStyle = 'rgba(109,255,194,.09)';
        c.fill();
        c.strokeStyle = 'rgba(109,255,194,.42)';
        c.lineWidth = 1.3;
        c.stroke();
        c.fillStyle = C.mint;
        c.fillRect(nx, expY + 8, 3.5, expH - 16);
        icon(c, 'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16M2 7h20v13H2z', nx + 22, expY + expH / 2, 16, C.mint, 1.9);
        fit(c, expTxt, nx + 40, expY + 25, expW - 56, 15.5, '#eef8f4', 800, 'left', 0.2, 12);
        pillY = expY + expH + 8;
    }
    const drawInfoPill = (path, label, px0, py0, col, fill, ph0 = 26) => {
        if (!label) return 0;
        const tw = measure(c, label, 12.5, 600, 0.2);
        const pw0 = Math.min(w - 48 - px0, tw + 38);
        rr(c, px0, py0, pw0, ph0, ph0 / 2);
        c.fillStyle = fill;
        c.fill();
        c.strokeStyle = alpha(col, 0.32);
        c.lineWidth = 1.1;
        c.stroke();
        icon(c, path, px0 + 16, py0 + ph0 / 2, 12, col, 1.7);
        fit(c, label, px0 + 28, py0 + 17, pw0 - 40, 12.5, '#b8ccda', 600, 'left', 0.2, 10.5);
        return pw0;
    };
    const locTxt = tx(person.location);
    const phoneTxt = tx(person.phone);
    let ix = nx;
    if (locTxt) {
        const w0 = drawInfoPill('M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10ZM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', locTxt, ix, pillY, C.cyan, 'rgba(255,255,255,.04)');
        ix += w0 + 10;
    }
    if (phoneTxt) {
        drawInfoPill('M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 18.8 19.5 19.5 0 0 1 5.2 12.8 19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z', phoneTxt, ix, pillY, C.amberHi, 'rgba(255,255,255,.04)');
    }
    // discipline radar
    const secs = portfolio.sections;
    const max = Math.max(...secs.map((x) => x.work_ids.length));
    const activeSection = works.get(s.selected)?.section;
    const cx = 214, cy = 576, R = 80;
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
        const bx = cx + Math.cos(ang(i)) * (R + 25), by = cy + Math.sin(ang(i)) * (R + 25);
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
    text(c, '//', lx, 466, 14, C.amber, 800);
    text(c, tx(ui.discipline) + ' · ' + String(secs.length).padStart(2, '0'), lx + 26, 466, 13, C.mute, 800, 'left', 3);
    secs.forEach((sec, i) => {
        const y = 484 + i * 36, hot = p.hot('disc:' + sec.id), on = sec.id === activeSection || s.discipline === sec.id;
        const col = sectionColor(sec.id);
        regions.push({ x: lx, y, w: lw, h: 32, id: 'disc:' + sec.id, kind: 'discipline', data: sec.id, cursor: 'pointer' });
        if (hot || on) {
            rr(c, lx, y, lw, 32, 9);
            c.fillStyle = hot ? 'rgba(143,227,255,.12)' : 'rgba(255,154,60,.10)';
            c.fill();
            c.fillStyle = col;
            c.fillRect(lx, y + 6, 3.5, 20);
        }
        c.beginPath();
        c.arc(lx + 28, y + 16, 11.5, 0, Math.PI * 2);
        c.fillStyle = alpha(col, 0.16);
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 1.4;
        c.stroke();
        text(c, String(i + 1), lx + 28, y + 21, 13, col, 800, 'center');
        fit(c, tx(sec.label), lx + 54, y + 22, 230, 20, on ? C.ink : '#dfeaf2', 700);
        const bx = lx + 300, bw = 180;
        rr(c, bx, y + 12, bw, 8, 4);
        c.fillStyle = 'rgba(255,255,255,.07)';
        c.fill();
        rr(c, bx, y + 12, Math.max(8, (bw * sec.work_ids.length) / max), 8, 4);
        c.fillStyle = grad(c, bx, 0, bx + bw, 0, [[0, col], [1, mix(col, '#ffffff', 0.35)]]);
        c.fill();
        text(c, String(sec.work_ids.length).padStart(2, '0'), lx + lw - 14, y + 22, 19, C.amberHi, 800, 'right');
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
    text(c, tx(sections.get(wk.section)?.label).toUpperCase(), tx0 + 20, y + 56, 15.5, accent, 800, 'left', 3);
    if (wk.tagline)
        fit(c, tx(wk.tagline), tx0 + 20, y + 80, maxW - 20, 14, '#9ab2c4', 500, 'left', 0.2, 11);
    const idx = portfolio.home_order.indexOf(id);
    if (idx >= 0) {
        text(c, String(idx + 1).padStart(2, '0'), x + w - 46, y + 60, 34, 'rgba(255,255,255,.92)', 800, 'right', -1);
        text(c, `/ ${String(portfolio.home_order.length).padStart(2, '0')}`, x + w - 46, y + 82, 13, C.mute, 700, 'right', 2);
    }
    const proof = workProofs[id];
    const chipsY = y + h - 54;
    const headY = chipsY - 62;
    const proofY = headY - 56;
    if (wk.headline)
        wrap(c, tx(wk.headline), tx0, headY, maxW, 20, 26, '#e2eef6', 500, 2);
    if (proof) {
        const pCol = proof.tier === 'award' || proof.tier === 'impact' ? C.amberHi : C.mint;
        const pFill = proof.tier === 'award' || proof.tier === 'impact' ? 'rgba(255,154,60,.18)' : 'rgba(109,255,194,.14)';
        const pLabel = tx(proof.badge);
        let pSize = 13.5;
        while (pSize > 10.5 && measure(c, pLabel, pSize, 800, 0.7) + 46 > maxW)
            pSize -= 0.5;
        chip(c, pLabel, tx0, proofY, pSize, pCol, { fill: pFill, dot: true, h: 34, padX: 14, track: 0.7, weight: 800 });
        titleBlock(c, tx(wk.title), tx0, proofY - 22, maxW + (square ? 0 : 120));
    }
    else {
        titleBlock(c, tx(wk.title), tx0, headY - 34, maxW + (square ? 0 : 120));
    }
    let cx = tx0;
    const role = truncate(c, tx(wk.role), square ? 392 : 520, 14, 700);
    const r1 = chip(c, role, cx, chipsY, 14, C.cyan, { fill: 'rgba(8,20,32,.78)', weight: 700, track: 0.3, padX: 14, h: 32 });
    cx += r1.w + 10;
    if (!square && wk.status !== 'contest_entry') {
        const st = statuses[wk.status]?.[s.lang === 'vi' ? 0 : 1];
        if (st)
            chip(c, st, cx, chipsY, 12.5, C.mute, { fill: 'rgba(8,20,32,.72)', dot: true, h: 32, track: 0.5, weight: 700 });
    }
    c.restore();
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
    text(c, `${String(portfolio.home_order.length).padStart(2, '0')} ${tx(ui.featured)}`, lx - 26, 76, 14, C.mute, 700, 'right', 2.2);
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
    // thumbnails (6 main projects)
    const tw = 260, th = 160, gx = 16, gy = 20, ox = 944, oy = 124;
    portfolio.home_order.forEach((id, i) => {
        const wk = works.get(id);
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
        c.fillStyle = grad(c, 0, y, 0, y + th, [[0, 'rgba(3,8,14,.38)'], [0.45, 'rgba(3,8,14,.12)'], [1, 'rgba(3,8,14,.92)']]);
        c.fillRect(x, y, tw, th);
        if (!on && !hot) {
            c.fillStyle = 'rgba(3,8,14,.34)';
            c.fillRect(x, y, tw, th);
        }
        c.fillStyle = accent;
        c.fillRect(x, y + th - 4, tw * (on ? 1 : 0.28), 4);
        text(c, String(i + 1).padStart(2, '0'), x + 16, y + 30, 15, on ? C.amberHi : 'rgba(255,255,255,.8)', 800, 'left', 1.5);
        const cardProof = workProofs[id];
        if (cardProof) {
            const pCol = cardProof.tier === 'award' || cardProof.tier === 'impact' ? C.amberHi : C.mint;
            chip(c, tx(cardProof.tag), x + tw - 12, y + 12, 10.5, pCol, { align: 'right', h: 22, padX: 9, track: 0.6, weight: 800, fill: 'rgba(4,12,20,.82)' });
        }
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
    // section + status · year
    icon(c, iconPaths[wk.section], 64, 102, 26, accent, 1.8);
    text(c, tx(sections.get(wk.section)?.label).toUpperCase(), 90, 108, 15, accent, 800, 'left', 3);
    const st = statuses[wk.status]?.[s.lang === 'vi' ? 0 : 1];
    const metaChip = wk.year && st ? `${wk.year} · ${st}` : wk.year ? String(wk.year) : st;
    if (metaChip)
        chip(c, metaChip, w - 48, 88, 12.5, C.cyan, { align: 'right', dot: !!st, h: 28, padX: 12, track: 0.7, fill: 'rgba(143,227,255,.07)', weight: 700 });
    fit(c, tx(wk.title), 48, 164, w - 96, 48, '#fff', 800, 'left', -1, 26);
    if (wk.tagline)
        fit(c, tx(wk.tagline), 48, 196, w - 96, 15, '#8fa9bc', 500, 'left', 0.2, 12);
    c.fillStyle = 'rgba(150,196,224,.2)';
    c.fillRect(48, 212, w - 96, 1);
    // role + detailed contributions
    text(c, '//', 48, 240, 14, C.amber, 800);
    text(c, tx(wk.contributions?.length ? ui.contribution : ui.overview), 74, 240, 13, C.mute, 800, 'left', 3);
    rr(c, 48, 254, w - 96, 36, 9);
    c.fillStyle = 'rgba(143,227,255,.09)';
    c.fill();
    c.strokeStyle = 'rgba(143,227,255,.34)';
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = C.cyan;
    c.fillRect(48, 261, 3.5, 22);
    fit(c, tx(wk.role), 64, 278, w - 128, 17, C.cyan, 800, 'left', 0.2, 12.5);
    let cur = 318;
    const hasContrib = !!wk.contributions?.length;
    if (hasContrib) {
        for (const item of wk.contributions.slice(0, 4)) {
            c.save();
            c.translate(56, cur - 7);
            c.rotate(Math.PI / 4);
            c.fillStyle = C.amber;
            c.fillRect(-4, -4, 8, 8);
            c.restore();
            const n = wrap(c, tx(item), 78, cur, w - 126, 19, 25, '#e2edf5', 500, 2);
            cur += n * 25 + 8;
        }
        if (wk.contributions.length === 1 && wk.summary) {
            cur += 4;
            const n = wrap(c, tx(wk.summary), 48, cur, w - 96, 17.5, 24, '#b8ccd9', 500, 2);
            cur += n * 24 + 6;
        }
    }
    else {
        const n = wrap(c, tx(wk.summary), 48, cur, w - 96, 19, 26, '#e2edf5', 500, 4);
        cur += n * 26 + 8;
    }
    // detailed outcome
    if (wk.outcome) {
        const hh = 118;
        const y0 = Math.min(Math.max(cur + 6, 388), 444);
        rr(c, 48, y0, w - 96, hh, 14);
        c.fillStyle = 'rgba(255,154,60,.10)';
        c.fill();
        c.strokeStyle = 'rgba(255,154,60,.45)';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = C.amber;
        c.fillRect(48, y0 + 14, 4.5, hh - 28);
        text(c, tx(ui.outcome), 72, y0 + 28, 13, C.amber, 800, 'left', 3);
        const proof = workProofs[id];
        if (proof) {
            const pCol = proof.tier === 'award' || proof.tier === 'impact' ? C.amberHi : C.mint;
            chip(c, tx(proof.tag), w - 66, y0 + 12, 11, pCol, { align: 'right', h: 24, padX: 10, track: 0.7, weight: 800, fill: 'rgba(6,14,22,.78)' });
        }
        wrap(c, tx(wk.outcome.text), 72, y0 + 58, w - 144, 19, 25.5, '#f0f7fc', 600, 3);
        cur = y0 + hh;
    }
    // links (real destinations)
    const links = wk.links ?? [];
    if (links.length) {
        let lx = 48;
        text(c, tx(ui.source), 48, Math.min(cur + 24, 582), 11.5, C.dim, 800, 'left', 2.4);
        const ly = Math.min(cur + 36, 594);
        links.slice(0, 3).forEach((l, i) => {
            const label = truncate(c, l.label, 250, 16.5, 800);
            const bw = measure(c, label, 16.5, 800, 0.3) + 64;
            if (lx + bw > w - 48)
                return;
            const hot = p.hot('lnk:' + i);
            regions.push({ x: lx, y: ly + dy, w: bw, h: 44, id: 'lnk:' + i, kind: 'link', data: l.url, cursor: 'pointer' });
            rr(c, lx, ly, bw, 44, 12);
            c.fillStyle = hot ? C.amber : 'rgba(255,154,60,.11)';
            c.fill();
            c.strokeStyle = C.amber;
            c.lineWidth = 1.8;
            c.stroke();
            text(c, label, lx + 20, ly + 28, 16.5, hot ? '#1b0f03' : C.amberHi, 800, 'left', 0.3);
            arrow(c, lx + bw - 27, ly + 22, 17, hot ? '#1b0f03' : C.amber);
            lx += bw + 12;
        });
    }
    // featured-project quick switchers (same discipline first, then remaining main projects)
    const secIds = new Set(sections.get(wk.section)?.work_ids ?? []);
    const featuredOthers = portfolio.home_order.filter((wid) => wid !== id);
    const orderedOthers = [
        ...featuredOthers.filter((wid) => secIds.has(wid)),
        ...featuredOthers.filter((wid) => !secIds.has(wid)),
    ];
    const ry = 656;
    let rx = 48;
    text(c, tx(ui.related), rx, ry + 20, 11.5, C.dim, 800, 'left', 2.4);
    rx += measure(c, tx(ui.related), 11.5, 800, 2.4) + 18;
    for (const wid of orderedOthers) {
        const t = truncate(c, tx(works.get(wid)?.title), 160, 14, 700);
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
function prepareIslandLabel(language) {
    const touch = window.matchMedia?.('(pointer: coarse)').matches === true;
    return language === 'en'
        ? (touch ? 'TAP TO PREPARE THE ISLAND' : 'PRESS J TO PREPARE THE ISLAND')
        : (touch ? 'CHẠM ĐỂ CHUẨN BỊ ĐẢO' : 'NHẤN J ĐỂ CHUẨN BỊ ĐẢO');
}
/**
 * One triad for the whole experience. Every display is a single static
 * canvas texture that is repainted only when its state changes; interaction is
 * resolved from the ray-cast UV, so there is no DOM projection or layout work.
 */
class TriadSurfaces {
    state = {
        lang: recruiter?deckLanguage():'vi',
        selected: recruiter ? defaultProject : portfolio.home_order[0],
        prev: recruiter ? defaultProject : portfolio.home_order[0],
        transition: 1,
        discipline: null,
        hover: null,
        focused: 'dock',
        embedded: IS_EMBEDDED,
        islandReady: !IS_EMBEDDED,
        islandRequested: !IS_EMBEDDED,
        islandProgress: IS_EMBEDDED ? 0 : 100,
        destination: false,
        destinationAt: 0,
    };
    onChange;
    onLaunch;
    onDeck;
    deckPainter = createDeckPainter(()=>this.mark(0,2,3));
    surfaces = new Map();
    images = new Map();
    soft = new Map();
    lastInput = performance.now() / 1000;
    lastAuto = 0;
    fontsReady = false;
    forcePaint = false;
    lite = null;
    liteLastPaint = 0;
    constructor() {
        for (const [id, m] of Object.entries(spatialRecruiter ? {} : media)) {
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
        triadRefs.delete(this);
        this.lite?.dispose();
        this.lite = null;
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
        if (spatialRecruiter && TRIAD_ORDER.includes(index)) {
            // Only a one-pixel WebGL glass backing is needed during fabrication.
            // Content is native HTML/video projected after the actual ship docks.
            const texture = new THREE.DataTexture(new Uint8Array([9,24,32,255]),1,1,THREE.RGBAFormat);
            texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.needsUpdate=true;
            const material=mesh.material;material.map=texture;material.color.setRGB(1,1,1);material.toneMapped=false;
            material.polygonOffset=true;material.polygonOffsetFactor=-4;material.polygonOffsetUnits=-4;
            material.emissive?.setRGB(0,0,0);
            const fx=patchScreenMaterial(material,(index*.173)%1,index);
            this.surfaces.set(index,{index,w,h,texture,regions:[],dirty:false,dom:true,fx});
            return fx;
        }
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
        if (index === 0 && !recruiter) {
            this.lite = createPortfolioSurface(canvas, { reduced: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true, invalidate: () => this.mark(0) });
            this.lite.focus(!document.hidden);
            const surface = this.surfaces.get(0);
            surface.paint = () => this.lite?.paint(performance.now());
            // Font loading can complete after the first texture upload.
            void Promise.all([
                document.fonts.load('800 100px "Bricolage Grotesque Variable"'),
                document.fonts.load('italic 48px "Fraunces Variable"'),
                document.fonts.load('400 11px "JetBrains Mono Variable"'),
            ]).then(() => { this.lite?.fontsReady(); this.mark(0); }).catch(() => {});
        }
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
    tx = (l) => (l === ui.navPrep && !this.state.islandRequested
        ? prepareIslandLabel(this.state.lang) : l ? l[this.state.lang] : '');
    flush() {
        if (!this.fontsReady && !this.forcePaint)
            return;
        for (const s of this.surfaces.values()) {
            if (!s.dirty || s.dom)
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
            const takeover = s.index !== 0 && st.destination && DESTINATION_SCREENS.has(s.index) && st.embedded;
            const fade = s.from && s.fadeAt ? Math.min(1, (performance.now() - s.fadeAt) / FADE_MS) : 1;
            p.appear = fade;
            s.c.save();
            if (s.scale !== 1)
                s.c.scale(s.scale, s.scale);
            if(recruiter && TRIAD_ORDER.includes(s.index)) {
                const active=workById(st.selected)??deckCatalog[0];
                this.deckPainter(p,active,deckCatalog.indexOf(active),deckCatalog.length);
            }else (takeover ? paintDestination : s.paint)(p);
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
        if (index === 0 && this.lite) { if (focused) this.lite.pointer('move', u, v); return { cursor: 'pointer' }; }
        const r = this.regionAt(index, u, v);
        this.setHover(r ? `${index}:${r.id}` : null);
        return { cursor: r?.cursor === 'pointer' || (!focused && !r) ? 'pointer' : 'default' };
    }
    leave() { this.setHover(null); }
    select(id, quiet = false) {
        if (!(recruiter ? workById(id) : works.has(id)) || id === this.state.selected)
            return;
        if(recruiter&&!spatialRecruiter){
            this.deckPainter.stop();
            if(!matchMedia('(prefers-reduced-motion: reduce)').matches) for(const i of TRIAD_ORDER)this.snapshot(i);
        }
        this.state.prev = this.state.selected;
        this.state.selected = id;
        this.state.transition = 0;
        if (!quiet)
            this.touch();
        this.mark(0, 2, 3);
        this.onChange?.();
    }
    click(index, u, v, focused) {
        this.touch();
        if (index === 0 && this.lite) return focused ? 'consumed' : 'focus';
        // Never activate hit regions from a previously selected work.
        this.flush();
        const r = this.regionAt(index, u, v);
        if (!r)
            return focused ? 'none' : 'focus';
        // During the original crossfade the old dossier may still be visible.
        // Never open its links while the new selection is taking over.
        if (this.state.transition < 1 && (r.kind === 'link' || r.kind === 'channel')) return 'none';
        switch (r.kind) {
            case 'deck':
                this.onDeck?.(r.data);
                return 'consumed';
            case 'work':
                this.select(r.data);
                return 'consumed';
            case 'lang':
                this.state.lang = this.state.lang === 'vi' ? 'en' : 'vi';
                this.dirtyAll();
                this.onChange?.();
                return 'consumed';
            case 'discipline':
                this.applyDiscipline(r.data);
                return 'consumed';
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
    applyDiscipline(id) {
        if (!sections.has(id)) return;
        this.touch();
        this.state.discipline = this.state.discipline === id ? null : id;
        const first = sections.get(id)?.work_ids.find(w => portfolio.home_order.includes(w)) ?? sections.get(id)?.work_ids[0];
        if (this.state.discipline && first) this.select(first);
        this.mark(2, 3);
        this.onChange?.();
    }
    setIslandGate(ready, progress, status) {
        const pct = ready ? 100 : Math.max(0, Math.min(99, Math.round(progress)));
        const requested = ready || (status !== 'awaiting-request' && status !== 'rendering-space');
        if (this.state.islandReady === ready && this.state.islandProgress === pct && this.state.islandRequested === requested)
            return;
        const arriving = ready && !this.state.islandReady;
        this.state.islandReady = ready;
        this.state.islandRequested = requested;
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
        const order = portfolio.home_order;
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
            if(recruiter){setLocale(this.state.lang==='vi'?'en':'vi');return true;}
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
        if (this.lite) {
            const now = performance.now();
            const scrolling = this.lite.tick(now);
            const interval = st.focused === 0 ? (scrolling ? 16 : 33) : 125;
            if (now - this.liteLastPaint >= interval) { this.liteLastPaint = now; this.mark(0); }
        }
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
        if(recruiter)return;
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
  let spatial=null;
  const deck = recruiter && !spatialRecruiter ? createDeckUI(deckCatalog,()=>workById(triad.state.selected),id=>triad.select(id),()=>window.dispatchEvent(new Event("orbita-hx9-enter")),()=>{triad.deckPainter.pause();spatial?.suspend();},spatialRecruiter?{focus:()=>window.dispatchEvent(new CustomEvent("orbita-screen-focus-request",{detail:mode===0?"all":0}))}:null) : null;
  if(spatialRecruiter)spatial=createSpatialDeck({catalog:deckCatalog,getWork:()=>workById(triad.state.selected),choose:id=>triad.select(id),canvas,person:portfolio.person,launch:()=>window.dispatchEvent(new Event('orbita-hx9-enter')),focus:index=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:index}))});
  triad.onDeck = action=>{
    const w=workById(triad.state.selected);
    if(action==="show"&&w?.kind==="video")return triad.deckPainter.toggle(w,()=>deck?.open("show"));
    if(action==="editing-alt"&&w?.editing){triad.select(w.editing.other);return;}
    if(action==="read-up"||action==="read-down"){triad.deckPainter.scrollRead(action==="read-up"?-390:390);return;}
    if(action==="sound"){triad.deckPainter.toggleSound();return;}
    if(action==="expand"){triad.deckPainter.stop();deck?.open("show");return;}
    deck?.open(action);
  };
  deck?.update();
  if(recruiter){document.body.classList.add('editorial-review');document.documentElement.lang=deckLanguage();}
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
  // An ephemeral hologram in cabin space, never parented to or painted over a
  // project display. The DOM is only the accessible live announcement.
  const hand = document.createElement('div');
  hand.className = 'ex-hand';
  hand.setAttribute('role', 'status');
  hand.setAttribute('aria-live', 'polite');
  host.append(hand);
  let handTimer = 0;
  let handAnchor = null;
  let handGuide = null;
  let handGuideText = null;
  let handGuideHeading = null;
  let handGuideKey = null;
  let handGuideSub = null;
  let guideOpacity = 0, guideTarget = 0;
  const guideMaterials = [];
  function setHologramAnchor(anchor) { handAnchor = anchor; }
  function ensureHandGuide() {
    if (handGuide) return true;
    if (!handAnchor) return false;
    const group = new THREE.Group();
    group.name = 'hx9-spatial-instruction';
    // Real geometry parented to the cabin; frameGuide keeps it inside the
    // active asymmetric camera frustum before each render.
    group.position.set(-.15, .10, -.20);
    const glow = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec2 vUv; uniform float uOpacity; uniform float uTime;
        void main(){
          vec2 p=(vUv-.5)*2.0;
          float aura=pow(max(0.0,1.0-dot(p*vec2(.82,1.5),p*vec2(.82,1.5))),2.2);
          float scan=.82+.18*sin(vUv.y*210.0+uTime*2.0);
          gl_FragColor=vec4(.10,.55,.78,aura*scan*.24*uOpacity);
        }`,
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false,
    });
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(.37,.085),glow);
    haze.position.z=-.003;
    group.add(haze);
    const backing=new THREE.Mesh(new THREE.PlaneGeometry(.37,.085),new THREE.MeshBasicMaterial({color:0x03121e,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));
    backing.position.z=-.002;group.add(backing);guideMaterials.push([backing.material,.97]);
    const strokes = new THREE.BufferGeometry();
    strokes.setAttribute('position',new THREE.Float32BufferAttribute([
      -.172,.035,0, -.101,.035,0, -.172,.035,0, -.172,.023,0,
      .172,.035,0, .139,.035,0, .172,.035,0, .172,.023,0,
      -.172,-.035,0, -.143,-.035,0, .172,-.035,0, .078,-.035,0,
      -.115,-.034,0, .05,-.034,0,
    ],3));
    const lineMat = new THREE.LineBasicMaterial({color:0x61ddff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const lines = new THREE.LineSegments(strokes,lineMat);
    group.add(lines); guideMaterials.push([lineMat,.65]);
    const rimMat = new THREE.MeshBasicMaterial({color:0x8cecff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide});
    const rim = new THREE.Mesh(new THREE.RingGeometry(.019,.0198,48),rimMat);
    rim.position.set(-.133,0,.001);group.add(rim);guideMaterials.push([rimMat,.75]);
    const makeText = (size,color,x,y,width) => {
      const text = new SpatialText();
      text.font = new URL('fonts/MenniSpatial-Regular.ttf', document.baseURI).href;
      text.fontSize=size; text.maxWidth=width; text.anchorX='left';text.anchorY='middle';
      text.color=color; text.position.set(x,y,.003);
      text.material.transparent=true; text.material.opacity=0; text.material.depthWrite=false;
      text.material.toneMapped=false; text.material.blending=THREE.NormalBlending;
      guideMaterials.push([text.material,1]);group.add(text);return text;
    };
    const key = makeText(.017,0xa4f0ff,-.133,0,.030);
    key.anchorX='center';
    const heading=makeText(.0075,0x70cce9,-.100,.025,.25);
    heading.text='HX-9  /  HƯỚNG DẪN'; heading.sync();
    const text=makeText(.0135,0xe4faff,-.100,.006,.255);
    const sub=makeText(.009,0x9ed6e7,-.100,-.015,.255);
    group.traverse(object=>object.layers.set(1));
    group.visible=false;
    handAnchor.add(group);
    handGuide=group; handGuideText=text; handGuideHeading=heading; handGuideKey=key; handGuideSub=sub;
    return true;
  }
  function hideHand(immediate=false) {
    guideTarget=0;window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:[]}));
    if (immediate && handGuide) { guideOpacity=0; handGuide.visible=false; }
    clearTimeout(handTimer);
    hand.textContent='';
  }
  function showHand(kind) {
    if (disposed || parked || !introCompleted) return;
    const touch=window.matchMedia?.('(pointer: coarse)').matches === true;
    const en=lang()==='en';
    if(spatialRecruiter){
      if(!ensureHandGuide())return;
      const pages=en?[
       ['HI','WELCOME ABOARD','Explore my work here. The island is optional.'],
       ['01','THE LIT KEYS CHOOSE A SCREEN','01 mint: Profile · 02 blue: Work · 03 violet: Dossier.'],
       ['‹ ›','WHITE ARROW KEYS: CHANGE PROJECT','The pulsing ‹ and › keys work below every screen. H: help.'],
       ['%','THE ISLAND WARMS UP HERE','The yellow strip shows real readiness. H: replay guide.']
      ]:[
       ['CHÀO','MỪNG BẠN GHÉ THĂM','Xem hồ sơ ngay tại đây. Đảo là chuyến khám phá thêm.'],
       ['01','NÚT SÁNG ĐỂ CHỌN MÀN HÌNH','01 xanh ngọc: Cá nhân · 02 xanh dương: Tác phẩm · 03 tím: Hồ sơ.'],
       ['‹ ›','NÚT MŨI TÊN TRẮNG: ĐỔI DỰ ÁN','Nút ‹ và › dưới mỗi màn đang nhấp sáng. H: xem lại.'],
       ['%','ĐẢO ĐANG CHUẨN BỊ ÊM PHÍA SAU','Thanh vàng báo tiến độ thật. Nhấn H xem lại hướng dẫn.']
      ];
      let page=0;
      const advance=()=>{if(disposed||parked)return;const [key,title,sub]=pages[page];window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:[[],[2,0,3],['previous','next'],['island']][page]}));
       handGuideKey.text=key;handGuideKey.fontSize=key.length>3?.007:.012;
       handGuideHeading.text=en?'MENNIVERSE / QUICK START':'MENNIVERSE / LÀM QUEN';
       handGuideText.fontSize=.0105;handGuideText.text=title;handGuideSub.fontSize=.009;handGuideSub.text=sub;
       for(const t of [handGuideKey,handGuideHeading,handGuideText,handGuideSub])t.sync();
       hand.textContent=title+'. '+sub;handGuide.visible=true;guideTarget=1;guideOpacity=1;for(const [material,alpha] of guideMaterials)material.opacity=alpha;
       clearTimeout(handTimer);handTimer=window.setTimeout(()=>{if(++page<pages.length)advance();else{try{sessionStorage.setItem('menniverse-cabin-guide-v2','seen');}catch{}hideHand();}},7500);
      };advance();return;
    }
    hand.textContent=touch
      ? (en ? 'Tap a display to read it.' : 'Chạm vào màn hình để xem.')
      : tx(kind === 'dock' ? ui.handDock : ui.handReading);
    if (ensureHandGuide()) {
      handGuideKey.text=touch ? 'TAP' : kind==='dock' ? 'E' : 'RÊ';
      handGuideKey.fontSize=touch ? .009 : .017;
      if(en && !touch && kind!=='dock') handGuideKey.text='UP';
      handGuideHeading.text=en ? 'HX-9  /  GUIDE' : 'HX-9  /  HƯỚNG DẪN';
      handGuideText.text=touch ? (en?'TAP A DISPLAY':'CHẠM VÀO MÀN HÌNH')
        : kind==='dock' ? (en?'PRESS E OR CHOOSE A DISPLAY':'NHẤN E HOẶC CHỌN MÀN')
        : (en?'MOVE TO A DISPLAY':'RÊ CHUỘT ĐỂ CHỌN MÀN');
      handGuideSub.text=touch ? (kind==='dock' ? (en?'TO EXPLORE':'ĐỂ XEM NỘI DUNG') : (en?'TAP OUTSIDE TO GO BACK':'CHẠM RA NGOÀI ĐỂ QUAY LẠI'))
        : kind==='dock' ? (en?'CENTRE: WORK · SCROLL TO READ':'MÀN GIỮA: DỰ ÁN · CUỘN ĐỂ XEM')
        : (en?'MOVE UP TO LEAVE':'RÊ LÊN TRÊN ĐỂ RỜI MÀN');
      if(recruiter&&en&&kind==='dock'&&!touch)handGuideText.text='PRESS E OR PICK A PANEL';
      if(recruiter&&kind==='dock')handGuideSub.text=en?'RIGHT SCREEN: SCROLL README':'MÀN PHẢI: CUỘN README';
      handGuideText.sync();handGuideHeading.sync();handGuideKey.sync();handGuideSub.sync();
      handGuide.visible=true;guideTarget=1;
    }
    clearTimeout(handTimer);
    if (kind !== 'dock') handTimer=window.setTimeout(hideHand,12000);
  }
  const replayGuide=e=>{if(e.code==='KeyH'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.target?.closest?.('input,textarea,select,iframe,video,[contenteditable=true]'))showHand('dock');};
  window.addEventListener('keydown',replayGuide);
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
  let gate = { ready: triad.state.islandReady, progress: triad.state.islandProgress, status: IS_EMBEDDED ? 'rendering-space' : 'ready' };
  spatial?.setGate(gate.ready,gate.progress,gate.status);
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
  const tx = value => value === ui.navPrep && !triad.state.islandRequested
    ? prepareIslandLabel(lang()) : (value ? value[lang()] ?? value.vi : '');
  function syncA11y() {
    if (disposed) return;
    const person = portfolio.person;
    if(spatialRecruiter){for(const panel of panels.values())panel.hidden=true;spatial?.render();return;}
    if(recruiter){
       const w=workById(triad.state.selected)??deckCatalog[0];
       for(const [i,n] of [[2,say('Hồ sơ người làm','Creator profile')],[0,say('Trình chiếu dự án','Project media')],[3,say('Đọc README dự án','Project README reader')]])panels.get(i).setAttribute('aria-label',n);
       panels.get(2).innerHTML="<h2>Lê Quốc Khánh</h2><p>"+esc(say('Thiết kế trải nghiệm · Sản xuất sáng tạo','Experience design · Creative production'))+"</p><p>"+esc(authorRoles(w).join(' · '))+"</p>";
       panels.get(0).innerHTML="<h2>"+esc(w.name)+"</h2><button data-deck=\"show\" type=\"button\">"+esc(w.kind==="play"?say('Chơi thử','Play demo'):say('Xem tác phẩm','Open project'))+"</button><button data-deck=\"archive\" type=\"button\">"+esc(say('Tất cả dự án','All projects'))+"</button>";
       panels.get(3).innerHTML="<h2>"+esc(say('Tài liệu dự án','Project document'))+"</h2><p>"+esc(say('Cuộn trực tiếp trên màn hoặc mở lớn.','Scroll directly on the display, or expand the document.'))+"</p><button data-deck=\"read\" type=\"button\">"+esc(say('Mở rộng README','Expand README'))+"</button>";
       return;
    }
    const identity = panels.get(2);
    if (identity) {
      identity.innerHTML = [
        `<h2>${esc(tx(person.name))}</h2>`,
        `<p class="ex-role-line">${esc(tx(person.role))}</p>`,
        `<p>${esc(tx(person.lead))}</p>`,
        `<p class="ex-education">${esc(tx(person.location))} · ${esc(tx(person.phone))}</p>`,
        `<p class="ex-education">${esc(tx(person.experience))}</p>`,
        `<p class="ex-education">${esc(tx(person.education))}</p>`,
        `<ul>${portfolio.sections.map(section =>
          `<li><button type="button" data-discipline="${esc(section.id)}" aria-pressed="${triad.state.discipline === section.id}">${esc(tx(section.label))} · ${section.work_ids.length}</button></li>`).join('')}</ul>`,
        `<p class="ex-keys">${esc(tx(ui.keysSelect))} · ${esc(tx(ui.keysSwipe))} · ${esc(tx(ui.keysAll))} · ${esc(tx(ui.keysBack))}</p>`,
      ].join('');
    }
    const worksPanel = panels.get(0);
    if (worksPanel && !worksPanel.dataset.liteReady) {
      worksPanel.dataset.liteReady = 'true';
      worksPanel.setAttribute('aria-label', 'HX—9 / 02 · Portfolio 2D');
      worksPanel.innerHTML = `<h2>Lê Quốc Khánh · Một người, bốn tần số</h2>` +
        `<p>Portfolio trên màn hình giữa. Cuộn chuột hoặc vuốt để đọc; phím lên xuống để cuộn. Heroes Assemble có video gameplay từ bản demo cũ.</p>` +
        `<ul>${[['hero','Mở đầu'],['selected-work','Dự án tiêu biểu'],['music','Âm nhạc'],['events','Sự kiện'],['games','Trò chơi'],['video','Video'],['patchbay','Patchbay'],['contact','Liên hệ']].map(([id,label]) => `<li><button type="button" data-lite-nav="${id}">${label}</button></li>`).join('')}</ul>` +
        `<p>Nhân sự theo dự án tại Sen Việt. Đã tốt nghiệp UEH, ngành Quản trị dịch vụ sự kiện và giải trí.</p>` +
        `<h3>Dự án tiêu biểu</h3><p>Chọn dự án hiển thị trên màn hình giữa:</p><div class="ex-lite-projects">${[["music","Nếu Ngày Mai"],["event","Một Chút Yêu Thương 3"],["apex","APEX CHAOS"],["mathpath","MathPath"],["prompt","Prompt To Play"],["eventflow","EventFlow"],["que","Que Quá Quao"],["china","China Town"]].map(([id,name]) => `<button type="button" data-lite-project="${id}">${name}</button>`).join(" ")}</div><p><button type="button" data-lite-project-detail>Đổi giữa tổng quan và chi tiết dự án</button></p><ul><li>Que Quá Quao · kịch bản, dựng, lồng tiếng và vận hành · <a href="https://www.tiktok.com/@quequaquao" target="_blank" rel="noopener noreferrer">Xem kênh</a></li><li>Một Chút Yêu Thương 3 · điều phối cánh sân khấu và cue · bài báo bên dưới là bối cảnh chương trình</li><li>APEX CHAOS · định hướng và thiết kế trải nghiệm · <a href="https://apex-chaos.pages.dev/" target="_blank" rel="noopener noreferrer">Chơi game</a></li><li>MathPath · thiết kế học tập và phát triển web · <a href="https://mathpath.mencan308.workers.dev/" target="_blank" rel="noopener noreferrer">Mở MathPath</a></li><li>Nếu Ngày Mai · giọng hát</li><li>China Town · trưởng nhóm, voice-over, diễn xuất · <a href="https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view" target="_blank" rel="noopener noreferrer">Xem video gốc</a></li><li>Prompt To Play · thiết kế màn chơi, âm thanh, trình bày · <a href="https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy" target="_blank" rel="noopener noreferrer">Tư liệu dự thi</a></li><li>EventFlow · ý tưởng và thiết kế quy trình · chưa có liên kết công khai</li></ul>` +
        `<p>Fader chữ</p>${['Sóng','Lệch màu','Glitch','Bóng mờ'].map((label,i)=>`<label>${label} <input data-lite-fader="${i}" type="range" min="0" max="100" value="${[35,30,12,25][i]}"></label> `).join('')}` +
        `<p>Liên kết gốc</p><ul>` +
        `<li><a href="https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12" target="_blank" rel="noopener noreferrer">Nếu Ngày Mai · Spotify ↗</a> · <a href="https://www.youtube.com/watch?v=179btG24VE8" target="_blank" rel="noopener noreferrer">Lyric video ↗</a></li>` +
        `<li><a href="https://www.facebook.com/reel/848691413758411" target="_blank" rel="noopener noreferrer">Mùa Hạ Thứ 18 · reel gốc ↗</a></li>` +
        `<li><a href="https://plo.vn/mot-chut-yeu-thuong-lan-3-thap-sang-niem-tin-cho-nan-nhan-tai-nan-giao-thong-post890553.html" target="_blank" rel="noopener noreferrer">Một Chút Yêu Thương 3 · Báo Pháp Luật TP.HCM ↗</a> · <a href="https://www.sggp.org.vn/mot-chut-yeu-thuong-xoa-diu-noi-dau-tai-nan-giao-thong-post832615.html" target="_blank" rel="noopener noreferrer">Báo SGGP ↗</a></li>` +
        `<li><a href="https://youth.ueh.edu.vn/tin-tuc/clb-giai-dieu-tre-live-concert-get-downtown-2023-sin/" target="_blank" rel="noopener noreferrer">GET DOWNTOWN · UEH Youth ↗</a></li>` +
        `<li><a href="https://nld.com.vn/ldld-tphcm-chinh-thuc-khai-mac-thang-cong-nhan-2026-196260428195216262.htm" target="_blank" rel="noopener noreferrer">Bản Giao Hưởng Xanh · Báo Người Lao Động ↗</a></li></ul>` +
        `<p>Phát bản thu gốc và chọn đoạn muốn nghe.</p>` +
        `<button type="button" data-lite-track="0">Nếu Ngày Mai · phát bản thu</button> <button type="button" data-lite-track="1">Mùa Hạ Thứ 18 · phát bản thu</button> <button type="button" data-lite-audio>Phát / tạm dừng bản thu</button> <label>Tua bài <input type="range" min="0" max="63" value="0" data-lite-seek></label>` +
        `<p>Heroes Assemble: video gameplay 1v1 từ bản demo trước, không có âm thanh và không phải toàn bộ game. Khánh lên ý tưởng, chia hệ thống, thiết kế và chơi thử; AI hỗ trợ tạo sản phẩm.</p><button type="button" data-lite-heroes-video>Phát / tạm dừng video Heroes Assemble</button>` +
        `<p>Timeline video là mô phỏng bằng ảnh.</p><label>Tua timeline <input type="range" min="0" max="100" value="0" data-lite-video="time"></label> <label>So sánh màu <input type="range" min="2" max="98" value="50" data-lite-video="split"></label>` +
        `<p><a href="./lite/index.html" target="_blank" rel="noopener noreferrer">Mở bản 2D đầy đủ để dùng bằng bàn phím hoặc công nghệ hỗ trợ ↗</a></p>` +
        `<p><a href="mailto:mencan308@gmail.com">mencan308@gmail.com</a></p>`;
    }
    const evidence = panels.get(3);
    if (evidence) {
      const work = works.get(triad.state.selected);
      const state = work ? statuses[work.status]?.[lang() === 'vi' ? 0 : 1] : '';
      const ready = triad.state.islandReady;
      evidence.innerHTML = `<h2>${esc(tx(ui.d3))}</h2>` +
        `<p class="ex-evidence-title">${esc(tx(work?.title))}</p>` +
        (state ? `<p class="ex-evidence-state">${esc(state)}</p>` : '') +
        `<p class="ex-contribution">${esc(tx(ui.contribution))}: ${esc(tx(work?.role))}</p>` +
        `<ul>${(work?.contributions ?? []).map(item => `<li>${esc(tx(item))}</li>`).join('')}</ul>` +
        (work?.summary ? `<p>${esc(tx(work.summary))}</p>` : '') +
        `<ul>${(work?.links ?? []).map(link => `<li><a href="${esc(link.url)}" rel="noopener noreferrer" target="_blank">${esc(link.label)}</a></li>`).join('')}</ul>` +
        (work?.outcome?.text ? `<p>${esc(tx(ui.outcome))}: ${esc(tx(work.outcome.text))}</p>` : '') +
        `<ul class="ex-channels">${social.map(channel =>
          `<li><a href="${esc(channel.url)}" rel="noopener noreferrer" target="_blank">${esc(channel.label)}</a></li>`).join('')}</ul>` +
        `<button type="button" class="ex-launch" data-launch="true">` +
        `${esc(ready ? tx(ui.a11yEnter) : (lang() === 'en' ? 'Prepare island' : 'Chuẩn bị đảo'))}</button>` +
        `<p class="ex-keys">${esc(tx(ready ? ui.navReady : ui.navPrep))}</p>`;
    }
  }
  triad.onChange = () => {
    deck?.update();
    if (triad.state.selected !== selected) {
      selected = triad.state.selected;
      const work = works.get(selected);
      if(spatialRecruiter){const item=workById(selected);if(item)window.dispatchEvent(new CustomEvent('orbita-exhibition-selection',{detail:{id:item.id,title:item.name}}));}
      else if (work) window.dispatchEvent(new CustomEvent('orbita-exhibition-selection', { detail: { id: work.id, title: tx(work.title) } }));
    }
    syncA11y();
  };
  triad.onLaunch = () => {
    if (!triad.state.islandReady) return;
    window.dispatchEvent(new Event('orbita-hx9-enter'));
  };

  const unbindLocale=recruiter?observeLocale(locale=>{
    document.documentElement.lang=locale;triad.state.lang=locale;triad.dirtyAll();triad.onChange?.();
    const chip=document.querySelector('.ex-read-exit');
    if(chip){chip.firstChild.textContent=say('ĐÓNG ×','CLOSE ×');chip.setAttribute('aria-label',say('Đóng màn hình đọc, quay lại buồng lái (Esc)','Close reading view and return to cockpit (Esc)'));}
    if(!spatialRecruiter&&introCompleted&&(mode==='dock'||mode==='all'))showHand(mode==='dock'?'dock':'reading');
  }):null;
  host.addEventListener('click', event => {
    const action=event.target?.closest?.('[data-deck]');
    if(action){deck?.open(action.dataset.deck);return;}
    const liteNav = event.target?.closest?.('[data-lite-nav]');
    if (liteNav && triad.lite) { triad.lite.go(liteNav.dataset.liteNav); triad.mark(0); focusScreen(0); return; }
    if (event.target?.closest?.('[data-lite-project-detail]')) { triad.lite?.command('project-detail'); triad.mark(0); focusScreen(0); return; }
    const liteProject = event.target?.closest?.('[data-lite-project]');
    if (liteProject && triad.lite) { focusScreen(0); triad.lite.command('project', liteProject.dataset.liteProject); triad.mark(0); return; }
    const liteTrack = event.target?.closest?.('[data-lite-track]');
    if (liteTrack && triad.lite) { focusScreen(0); triad.lite.go('music'); triad.lite.command('track', liteTrack.dataset.liteTrack); triad.mark(0); return; }
    if (event.target?.closest?.('[data-lite-audio]')) { triad.lite?.command('toggle-audio'); triad.mark(0); return; }
    if (event.target?.closest?.('[data-lite-heroes-video]')) { focusScreen(0); triad.lite?.command('heroes-video'); triad.mark(0); return; }
    const workButton = event.target?.closest?.('[data-work]');
    if (workButton) { triad.select(workButton.dataset.work); return; }
    const discipline = event.target?.closest?.('[data-discipline]');
    if (discipline) { triad.applyDiscipline(discipline.dataset.discipline); return; }
    if (event.target?.closest?.('[data-language]')) { triad.key('KeyL'); return; }
    if (event.target?.closest?.('[data-launch]')) {
      event.preventDefault();
      if (!triad.state.islandReady) window.dispatchEvent(new Event('orbita-hx9-enter'));
      else triad.click(5, 0.5, 0.5, true);
    }
  });

  /* ── picking ──────────────────────────────────────────────────────────── */
  host.addEventListener('input', event => {
    const el = event.target;
    if (el?.dataset?.liteFader !== undefined) triad.lite?.command('fader', `${el.dataset.liteFader}:${Number(el.value)/100}`);
    if (el?.dataset?.liteSeek !== undefined) triad.lite?.command('seek', Number(el.value));
    if (el?.dataset?.liteVideo) triad.lite?.command(el.dataset.liteVideo === 'time' ? 'video-time' : 'video-split', Number(el.value)/100);
  });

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
    if(spatialRecruiter)return;
    if (parked || disposed || !introCompleted) { triad.leave(); return; }
    // Cockpit view: the pointer is not a tool here, so it is not shown and it
    // does not move the eye. E is what opens the displays.
    if (mode === 'dock') {
      if (recruiter) {
        const hit = pointer.inside && pick(pointer.x, pointer.y);
        const result = hit ? triad.pointer(hit.index, hit.u, hit.v, false) : null;
        if (!hit) triad.leave();
        if (canvas) canvas.style.cursor = result?.cursor ?? 'default';
        return;
      }
      if (canvas) canvas.style.cursor = 'none';
      triad.leave();
      return;
    }
    if (!pointer.inside) return;
    // Hold the current optical alignment on the short approach from glass to its key.
    // The key stays usable from the general view; hovering it never demands a change of camera.
    const key=bezelPoints.get(mode);
    const dx=key?pointer.x-key.x:0;
    if(key&&dx>=(key.flip?-112:-30)&&dx<=(key.flip?30:112)&&pointer.y>=key.y-25&&pointer.y<=key.y+108){
      triad.leave();canvas.style.cursor='default';return;
    }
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
  let litePointerId = null, suppressLiteClickUntil = 0, readTouch=null;
  const onPointerMove = event => { if(spatialRecruiter)return; if(readTouch?.id===event.pointerId){triad.deckPainter.scrollRead((readTouch.y-event.clientY)*2.8);readTouch.y=event.clientY;return;} pointer.x = event.clientX; pointer.y = event.clientY; pointer.inside = true; pointer.dirty = true; pointer.armed = true;
    if (litePointerId === event.pointerId && triad.lite) {
      pointer.armed = false;
      const hit = pick(event.clientX, event.clientY);
      if (hit?.index === 0) triad.lite.pointer('move', hit.u, hit.v);
      else triad.lite.pointer('cancel', 0, 0);
      triad.mark(0);
    }
  };
  const onPointerDown = event => {
    if(spatialRecruiter)return;
    if(recruiter&&introCompleted&&event.pointerType==="touch"&&pick(event.clientX,event.clientY)?.index===3&&triad.deckPainter.scrollRead(0)){readTouch={id:event.pointerId,y:event.clientY};return;}
    if (parked || disposed || !introCompleted || mode !== 0 || event.button !== 0 || !triad.lite) return;
    const hit = pick(event.clientX, event.clientY); if (hit?.index !== 0) return;
    litePointerId = event.pointerId; pointer.armed = false;
    try { canvas?.setPointerCapture(event.pointerId); } catch (_) { /* optional on synthetic input */ }
    triad.lite.pointer('down', hit.u, hit.v); triad.mark(0);
    event.preventDefault();
  };
  const onPointerUp = event => {
    if(readTouch?.id===event.pointerId){readTouch=null;return;}
    if (litePointerId !== event.pointerId || !triad.lite) return;
    const hit = pick(event.clientX, event.clientY);
    if (hit?.index === 0 && event.type !== 'pointercancel') triad.lite.pointer('up', hit.u, hit.v);
    else triad.lite.pointer('cancel', 0, 0);
    litePointerId = null; suppressLiteClickUntil = performance.now() + 500; triad.mark(0);
    try { canvas?.releasePointerCapture(event.pointerId); } catch (_) { /* already released */ }
  };
  const onWheel = event => {
    if(spatialRecruiter)return;
    if(recruiter&&!parked&&!disposed&&introCompleted&&pick(event.clientX,event.clientY)?.index===3){
      const unit=event.deltaMode===1?32:event.deltaMode===2?440:1.6;
      if(triad.deckPainter.scrollRead(event.deltaY*unit)){event.preventDefault();return;}
    }
    if (parked || disposed || !introCompleted || mode !== 0 || !triad.lite) return;
    const hit = pick(event.clientX, event.clientY); if (hit?.index !== 0) return;
    const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 730 : 1;
    triad.lite.wheel(event.deltaY * factor); triad.mark(0); event.preventDefault();
  };
  const onPointerLeave = event => {
    if(spatialRecruiter)return;
    // The visible physical bezel key is a sibling of the renderer. Reaching
    // it is still an interaction with this panel, not an exit gesture.
    if (event.relatedTarget?.closest?.('.mrd-bezel-switch')) {
      pointer.inside=false;pointer.dirty=false;pointer.armed=false;
      triad.leave();
      return;
    }
    pointer.inside = false; pointer.dirty = true;
    if (litePointerId !== null) { triad.lite?.pointer('cancel', 0, 0); litePointerId = null; }
    pairKey = '';
    // Leaving the canvas is one of the two ways out of a display.
    if (introCompleted && mode !== 'dock') liftOut();
    if (canvas) canvas.style.cursor = mode === 'dock' && !recruiter ? 'none' : 'default';
  };
  const onClick = event => {
    if (parked || disposed || !introCompleted || event.button !== 0) return;
    const hit = pick(event.clientX, event.clientY);
    if(spatialRecruiter){if(hit&&[0,2,3].includes(hit.index))focusScreen(0);return;}
    if (hit?.index === 0 && performance.now() < suppressLiteClickUntil) return;
    // Cockpit view: the pointer is hidden here, so a tap on a display opens the
    // reading view (phones have no E) and any other tap is the launch prompt the
    // canopy is already showing. Enter and J launch too.
    if (mode === 'dock') {
      if (hit && [0, 2, 3].includes(hit.index)) {
        if (recruiter) {
          // Printed controls are real from the seat; only plain glass reframes.
          triad.flush();
          const region = triad.regionAt(hit.index, hit.u, hit.v);
          if (region?.kind === 'deck') { activate(hit); return; }
        }
        focusScreen(hit.index);
        return;
      }
      if (!recruiter && gate.ready) window.dispatchEvent(new Event('orbita-hx9-enter'));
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
    if(spatialRecruiter){
      if(parked||disposed||!introCompleted||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]')||event.target?.isContentEditable||event.target?.closest?.('input,textarea,select,button,a,video,iframe,[role="button"],.hx9-spatial-panel'))return;
      if(event.code==='ArrowLeft'||event.code==='ArrowRight'){event.preventDefault();spatial?.relative(event.code==='ArrowLeft'?-1:1);}
      else if(event.code==='KeyL'){event.preventDefault();setLocale(triad.state.lang==='vi'?'en':'vi');}
      return;
    }
    if(recruiter&&!parked&&!disposed&&introCompleted&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!document.querySelector('dialog[open]')&&!event.target?.closest?.('input,textarea,select,[contenteditable=true]')&&(mode===3||(pointer.inside&&pick(pointer.x,pointer.y)?.index===3))){
      const steps={PageUp:-440,PageDown:440,ArrowUp:-92,ArrowDown:92,Home:-1e8,End:1e8};if(steps[event.code]&&triad.deckPainter.scrollRead(steps[event.code])){event.preventDefault();return;}
    }
    if (parked || disposed || !introCompleted || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const target = event.target;
    if (target?.isContentEditable || target?.closest?.('input,textarea,select,button,a,[role="button"]')) return;
    // Enter / E / Escape belong to the ship entry and the reading-view camera.
    if (event.code === 'Enter' || event.code === 'KeyE' || event.code === 'Escape') return;
    if (mode === 0 && triad.lite?.key(event.code, true)) { event.preventDefault(); triad.mark(0); return; }
    if (triad.key(event.code)) event.preventDefault();
  };
  const onKeyUp = event => { if (mode === 0 && triad.lite?.key(event.code, false)) { event.preventDefault(); triad.mark(0); } };
  const onVisibility = () => { if (!parked && !disposed){triad.lite?.focus(!document.hidden);if(document.hidden)spatial?.suspend();} };
  const onCameraMode = event => {
    mode = event.detail ?? 'dock';
    deck?.setView?.(mode);
    spatial?.changeView(mode);
    triad.lite?.setFocused(mode === 0);
    if (mode !== 0) litePointerId = null;
    pairKey = '';
    pointer.dirty = true;
    pointer.armed = false;
    pointer.anchorY = pointer.y;
    if (canvas) canvas.style.cursor = mode === 'dock' && !recruiter ? 'none' : 'default';
    if (!spatialRecruiter&&(mode === 'dock' || mode === 'all')) showHand(mode === 'dock' ? 'dock' : 'reading');
    else if(!spatialRecruiter)hideHand(true);
  };
  canvas?.addEventListener('pointermove', onPointerMove);
  canvas?.addEventListener('pointerdown', onPointerDown);
  canvas?.addEventListener('pointerup', onPointerUp);
  canvas?.addEventListener('pointercancel', onPointerUp);
  canvas?.addEventListener('wheel', onWheel, { passive: false });
  canvas?.addEventListener('pointerleave', onPointerLeave);
  canvas?.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('orbita-camera-mode', onCameraMode);

  /* ── lifecycle ────────────────────────────────────────────────────────── */
  function setIslandGate(ready, progress, status) {
    const next = { ready: ready === true, progress: Math.max(0, Math.min(100, Number(progress) || 0)), status };
    if (next.ready === gate.ready && next.progress === gate.progress && next.status === gate.status) return;
    gate = next;
    triad.setIslandGate(next.ready, next.progress, next.status);
    spatial?.setGate(next.ready,next.progress,next.status);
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
  function update(now, introDone, warp) {
    if (disposed || parked) return;
    const wasComplete = introCompleted;
    introCompleted = introDone === true;
    if(!wasComplete&&introCompleted){let seen=false;try{seen=sessionStorage.getItem('menniverse-cabin-guide-v2')==='seen';}catch{}if(!spatialRecruiter||!seen)showHand(mode==='dock'?'dock':'reading');}
    const time = now / 1000;
    const dt = lastNow ? Math.min(0.05, Math.max(0, (now - lastNow) / 1000)) : 1 / 60;
    lastNow = now;
    const still = reducedQuery?.matches === true;
    if (handGuide?.visible) {
      guideOpacity=still ? guideTarget : THREE.MathUtils.damp(guideOpacity,guideTarget,8,dt);
      if (guideTarget===0 && guideOpacity<.01) { guideOpacity=0;handGuide.visible=false; }
      const glow=handGuide.children[0].material;
      glow.uniforms.uOpacity.value=guideOpacity;
      glow.uniforms.uTime.value=still ? 0 : time;
      for (const [material,alpha] of guideMaterials) material.opacity=guideOpacity*alpha;
    }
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
    deck?.visible(introCompleted && !parked && !(spatialRecruiter&&warp));
    spatial?.setVisible((introCompleted||lit>.12)&&!parked&&!warp,introCompleted);
    if (!lit && !introCompleted) return;
    // The ZIP's idle autoplay belongs to a settled dock, never to the build
    // cinematic: keep the featured work stable until the cockpit is ready.
    const gate = introCompleted ? (mode === 'pair' ? 'all' : mode) : 'paused';
    if (triad.state.focused !== gate) triad.state.focused = gate;
    triad.tick(time, dt);
    const seekControl = host.querySelector('[data-lite-seek]');
    const liteState = triad.lite?.state();
    if (seekControl && liteState) {
      seekControl.disabled = liteState.selected === 2;
      const duration = liteState.recordingDuration;
      const seconds = liteState.recordingTime;
      seekControl.value = String(duration ? Math.min(63, Math.floor(seconds / duration * 64)) : 0);
      const clock = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
      seekControl.setAttribute('aria-valuetext', duration ? `${clock(seconds)} trên ${clock(duration)}` : 'Chưa có thời lượng');
    }
    triad.flush();
  }
  const guideCameraPoint = new THREE.Vector3(), guideViewSize = new THREE.Vector2(), guideMin=new THREE.Vector2(),guideMax=new THREE.Vector2(),guideRotation=new THREE.Quaternion();
  // Real upper-right keys from dashboard.glb (nodes 132, 42, 168).
  // These coordinates are in their sibling screen's local space, including
  // its -0.001 m inset. They remain attached as the viewer leans in or out.
  const bezelKeys=new Map([[2,[.069,.094,.021]],[0,[.18,.134,.0245]],[3,[.069,.094,.021]]]);
  const bezelAnchor=new THREE.Vector3(), bezelTangent=new THREE.Vector3(), bezelEye=new THREE.Vector3();
  const bezelPoints=new Map();
  function projectBezel(camera,width,height) {
    if(!deck||!canvas)return;
    bezelPoints.clear();
    if(width<290||height<240){deck.displaySwitches(null);return;}
    const clip=canvas.getBoundingClientRect(), vw=clip.width, vh=clip.height;
    if(!vw||!vh){deck.displaySwitches(null);return;}
    for(const [index,a] of bezelKeys){
      const mesh=surfaces.get(index)?.mesh;
      if(!mesh?.visible)continue;
      bezelAnchor.fromArray(a).applyMatrix4(mesh.matrixWorld);
      if(bezelEye.copy(bezelAnchor).applyMatrix4(camera.matrixWorldInverse).z>=-.05)continue;
      bezelAnchor.project(camera);
      bezelTangent.set(a[0]+.028,a[1],a[2]).applyMatrix4(mesh.matrixWorld).project(camera);
      const x=clip.left+(bezelAnchor.x+1)*vw*.5,y=clip.top+(1-bezelAnchor.y)*vh*.5;
      if(bezelAnchor.z< -1||bezelAnchor.z>1||x<clip.left+11||x>clip.right-11||y<clip.top+11||y>clip.bottom-11)continue;
      const dx=(bezelTangent.x-bezelAnchor.x)*vw,dy=(bezelAnchor.y-bezelTangent.y)*vh;
      if(dx<.5)continue;
      const angle=THREE.MathUtils.clamp(Math.atan2(dy,dx)*180/Math.PI,-11,11);
      bezelPoints.set(index,{x,y,angle,flip:x>clip.right-113});
    }
    deck.displaySwitches(bezelPoints);
  }
  let spatialFramed=false;
  function frameGuide(camera,width,height){
    if(disposed||parked)return;
    if (handGuide?.visible) {
      // Real geometry, placed inside the current frustum rather than at a
      // fixed cabin corner that can be clipped by a reading-camera move.
      const platePixels=Math.min(width*.78,height*2.15,980),plateHeight=platePixels*.085/.37;
      const top=24,centerY=top+plateHeight/2;
      const depth=.65;
      camera.getViewBounds(depth,guideMin,guideMax);guideViewSize.subVectors(guideMax,guideMin);
      guideCameraPoint.set((guideMin.x+guideMax.x)/2,THREE.MathUtils.lerp(guideMin.y,guideMax.y,1-centerY/height),-depth).applyMatrix4(camera.matrixWorld);
      handAnchor.worldToLocal(guideCameraPoint);handGuide.position.copy(guideCameraPoint);
      handAnchor.getWorldQuaternion(guideRotation).invert();camera.getWorldQuaternion(handGuide.quaternion);handGuide.quaternion.premultiply(guideRotation);
      handGuide.scale.setScalar(guideViewSize.x*(platePixels/width)/.37);
      if(window.__orbitaProbe){handGuide.updateWorldMatrix(true,true);window.__orbitaGuideBounds=[[-.185,-.0425],[.185,.0425]].map(([x,y])=>{const v=new THREE.Vector3(x,y,0).applyMatrix4(handGuide.matrixWorld).project(camera);return {x:v.x,y:v.y};});}
    }
  }
  function project(camera, width, height, _introDone, warp) {
    if (disposed) return;
    cameraRef = camera;
    if (parked || (!introCompleted&&!spatialRecruiter)) return;
    if(spatialRecruiter){
      if(warp){spatial?.setVisible(false);return;}
      spatial?.project(camera,surfaces,width,height);
      if(introCompleted&&!spatialFramed&&surfaces.has(0)&&surfaces.has(2)&&surfaces.has(3)){
        spatialFramed=true;
        // First impression is the readable exhibition, without a required E press.
        // Retain the original optical pose and damping; small screens lead with 02.
        window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:width<900||width/Math.max(1,height)<1.12?0:'all'}));
      }
      if(window.__orbitaProbe)measure();
    }else projectBezel(camera,width,height);
    // The projected quads only change when the camera does, so they are taken
    // once per frame that also needs them, never per pointer event.
    if (!spatialRecruiter&&pointer.dirty) { pointer.dirty = false; measure(); if (pointer.armed) hover(); }
    // Written after hover(), so the run sees the cursor the visitor would see.
    if (window.__orbitaProbe) {
      window.__orbitaProbeState = { mode, parked, introCompleted, inside: pointer.inside, armed: pointer.armed, cursor: canvas?.style.cursor ?? null };
      window.__orbitaProbeLiteState = triad.lite?.state() ?? null;
      window.__orbitaProbeLiteRegions = triad.lite?.regions() ?? [];
      window.__orbitaProbeLiteTexture = triad.surfaces.get(0)?.texture ?? null;
      window.__orbitaProbeLiteOnGlass = surfaces.get(0)?.mesh?.material?.map === triad.surfaces.get(0)?.texture;
    }
  }
  function park() {
    parked = true;
    deck?.visible(false);
    spatial?.setVisible(false);
    if(recruiter&&!spatialRecruiter)triad.deckPainter.stop();
    hideHand(true);
    triad.leave();
    triad.lite?.focus(false);
    litePointerId = null;
    if (canvas) {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.style.cursor = 'default';
    }
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibility);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    park();
    window.removeEventListener('orbita-camera-mode', onCameraMode);
    if (handGuide) {
      handGuide.parent?.remove(handGuide);
      handGuide.traverse(object => {
        if (object instanceof SpatialText) object.dispose();
        else { object.geometry?.dispose?.(); object.material?.dispose?.(); }
      });
      guideMaterials.length=0;
      window.removeEventListener('keydown',replayGuide);
      handGuide = null; handGuideText = null; handGuideHeading = null; handGuideKey = null; handGuideSub = null;
    }
    unbindLocale?.();spatial?.dispose();deck?.dispose();
    triad.dispose();
    if (window.__orbitaProbe) { delete window.__orbitaProbeLiteState; delete window.__orbitaProbeLiteRegions; delete window.__orbitaProbeLiteTexture; delete window.__orbitaProbeLiteOnGlass; }
    surfaces.clear();
    interactive.length = 0;
    host.remove();
    panels.clear();
  }
  return { prepare, attach, update, project, park, dispose, setIslandGate, setHologramAnchor, frameGuide };
}


export { portfolio, works, sections, social, media, statuses, ui, ensureFonts, TriadSurfaces };
