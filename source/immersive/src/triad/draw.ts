// Small canvas-2D toolkit shared by every display in the triad.
export const C = {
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

export const FONT = 'Manrope, "Segoe UI", system-ui, sans-serif';
export const font = (size: number, weight = 600) => `${weight} ${size}px ${FONT}`;

export interface Region {
  x: number; y: number; w: number; h: number;
  id: string;
  kind: 'work' | 'link' | 'discipline' | 'lang' | 'channel' | 'chip' | 'launch';
  data?: string;
  cursor?: 'pointer';
}

export function spacing(c: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in c) (c as any).letterSpacing = px + 'px';
}

export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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
export function chamfer(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cut: number, cut2 = cut) {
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

export function text(
  c: CanvasRenderingContext2D, value: string, x: number, y: number, size: number,
  color: string = C.ink, weight = 600, align: CanvasTextAlign = 'left', track = 0
) {
  c.font = font(size, weight);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  spacing(c, track);
  c.fillText(value, x, y);
  spacing(c, 0);
}

export function measure(c: CanvasRenderingContext2D, value: string, size: number, weight = 600, track = 0) {
  c.font = font(size, weight);
  spacing(c, track);
  const w = c.measureText(value).width;
  spacing(c, 0);
  return w;
}

/** Shrink-to-fit single line. Returns the final font size. */
export function fit(
  c: CanvasRenderingContext2D, value: string, x: number, y: number, maxW: number, size: number,
  color: string = C.ink, weight = 700, align: CanvasTextAlign = 'left', track = 0, min = 10
) {
  let px = size;
  while (px > min && measure(c, value, px, weight, track) > maxW) px -= 1;
  text(c, value, x, y, px, color, weight, align, track);
  return px;
}

/** Greedy wrap with ellipsis. Returns drawn line count. */
export function wrap(
  c: CanvasRenderingContext2D, value: string, x: number, y: number, maxW: number, size: number,
  lh: number, color: string = C.mute, weight = 500, maxLines = 3
) {
  c.font = font(size, weight);
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? line + ' ' + words[i] : words[i];
    if (line && c.measureText(next).width > maxW) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines) { line = ''; break; }
    } else line = next;
  }
  if (line && lines.length < maxLines) lines.push(line);
  const consumed = lines.join(' ').split(/\s+/).length;
  if (consumed < words.length && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && c.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    lines[lines.length - 1] = last.replace(/[\s,.;:·-]+$/, '') + '…';
  }
  lines.forEach((l, i) => text(c, l, x, y + i * lh, size, color, weight));
  return lines.length;
}

export function truncate(c: CanvasRenderingContext2D, value: string, maxW: number, size: number, weight = 600) {
  c.font = font(size, weight);
  if (c.measureText(value).width <= maxW) return value;
  let v = value;
  while (v.length > 1 && c.measureText(v + '…').width > maxW) v = v.slice(0, -1);
  return v.trimEnd() + '…';
}

export function icon(
  c: CanvasRenderingContext2D, path: string, cx: number, cy: number, size: number,
  color: string, lw = 1.7
) {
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

export function chip(
  c: CanvasRenderingContext2D, label: string, x: number, y: number, size: number,
  color: string, opts: { fill?: string; align?: 'left' | 'right'; weight?: number; track?: number; padX?: number; h?: number; dot?: boolean } = {}
) {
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
    c.beginPath(); c.arc(tx + 4, y + h / 2, 3.5, 0, Math.PI * 2); c.fillStyle = color; c.fill();
    tx += 16;
  }
  text(c, label, tx, y + h / 2 + size * 0.36, size, color, weight, 'left', track);
  return { x: x0, y, w, h };
}

export function brackets(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, len: number, color: string, lw = 2.5) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'square';
  c.beginPath();
  c.moveTo(x, y + len); c.lineTo(x, y); c.lineTo(x + len, y);
  c.moveTo(x + w - len, y); c.lineTo(x + w, y); c.lineTo(x + w, y + len);
  c.moveTo(x + w, y + h - len); c.lineTo(x + w, y + h); c.lineTo(x + w - len, y + h);
  c.moveTo(x + len, y + h); c.lineTo(x, y + h); c.lineTo(x, y + h - len);
  c.stroke();
  c.restore();
}

export function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function alpha(hex: string, a: number) {
  const p = parseInt(hex.slice(1), 16);
  return `rgba(${(p >> 16) & 255},${(p >> 8) & 255},${p & 255},${a})`;
}

export const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
export const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Draw an image with object-fit: cover and a focal point. */
export function cover(
  c: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number },
  x: number, y: number, w: number, h: number, focus: [number, number] = [0.5, 0.5], zoom = 1
) {
  const iw = img.width, ih = img.height;
  const s = Math.max(w / iw, h / ih) * zoom;
  const sw = w / s, sh = h / s;
  const sx = Math.min(iw - sw, Math.max(0, iw * focus[0] - sw / 2));
  const sy = Math.min(ih - sh, Math.max(0, ih * focus[1] - sh / 2));
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export function contain(
  c: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number },
  x: number, y: number, w: number, h: number
) {
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Cheap blur: shrink then enlarge with smoothing. Cached by caller. */
export function blurred(img: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const tiny = document.createElement('canvas');
  const tw = 28, th = Math.max(8, Math.round((28 * h) / w));
  tiny.width = tw; tiny.height = th;
  const tc = tiny.getContext('2d')!;
  cover(tc, img, 0, 0, tw, th);
  const out = document.createElement('canvas');
  out.width = Math.round(w / 3); out.height = Math.round(h / 3);
  const oc = out.getContext('2d')!;
  oc.imageSmoothingQuality = 'high';
  oc.drawImage(tiny, 0, 0, out.width, out.height);
  return out;
}

/** Static glass-cockpit backdrop: gradient, glows, dot-grid, frame. Cached per surface. */
export function makeBackdrop(w: number, h: number, accent: string, glowSide: 'left' | 'right' | 'center') {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#0a1622'); g.addColorStop(0.55, '#060d16'); g.addColorStop(1, '#0a1520');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const gx = glowSide === 'left' ? w * 0.08 : glowSide === 'right' ? w * 0.95 : w * 0.5;
  const r1 = c.createRadialGradient(gx, -h * 0.1, 10, gx, -h * 0.1, h * 0.95);
  r1.addColorStop(0, alpha(accent, 0.2)); r1.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = r1; c.fillRect(0, 0, w, h);
  const r2 = c.createRadialGradient(w * (1 - (glowSide === 'left' ? 0.1 : 0.9)), h * 1.05, 10, w * (glowSide === 'left' ? 0.9 : 0.1), h * 1.05, h * 0.9);
  r2.addColorStop(0, 'rgba(70,170,230,.16)'); r2.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = r2; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(165,215,240,.07)';
  for (let y = 26; y < h; y += 26) for (let x = 26; x < w; x += 26) c.fillRect(x, y, 1.6, 1.6);
  // hairline telemetry ticks along the top and bottom rails
  c.fillStyle = 'rgba(160,205,230,.22)';
  for (let x = 40; x < w - 40; x += 16) c.fillRect(x, 5, 1, x % 80 === 40 ? 8 : 4);
  for (let x = 40; x < w - 40; x += 16) c.fillRect(x, h - 9, 1, x % 80 === 40 ? 8 : 4);
  c.strokeStyle = 'rgba(160,205,232,.28)'; c.lineWidth = 1.5;
  rr(c, 10, 10, w - 20, h - 20, 18); c.stroke();
  brackets(c, 16, 16, w - 32, h - 32, 34, alpha(accent, 0.95), 3);
  // vignette
  const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)');
  c.fillStyle = v; c.fillRect(0, 0, w, h);
  return cv;
}
