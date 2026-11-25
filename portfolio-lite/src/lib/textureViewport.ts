/** A scrollable canvas viewport. It owns no events, timers, DOM or textures;
 * its host feeds pointer/wheel/keyboard input and drives tick/paint. Each
 * section paints in document coordinates, clipped to the physical viewport. */
export type TextureSection = {
  id: string;
  height: number;
  paint: (ctx: CanvasRenderingContext2D, localTop: number, viewHeight: number) => void;
  pointer?: (type: 'move' | 'down' | 'up' | 'cancel', x: number, y: number) => boolean | void;
  visibility?: (visible: boolean) => void;
};
type LayoutEntry = { section: TextureSection; top: number; bottom: number };
export function createTextureViewport(canvas: HTMLCanvasElement, sections: TextureSection[], reducedMotion = false) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Texture viewport needs a 2D canvas');
  const ctx: CanvasRenderingContext2D = context;
  let w = canvas.width, h = canvas.height, scroll = 0, target = 0, disposed = false, layout: LayoutEntry[] = [];
  let pressed: { entry: LayoutEntry; x: number; y: number; lastY: number; captured: boolean; moved: boolean } | null = null;
  const visible = new Set<TextureSection>();
  let total = 0;
  function relayout() {
    let y = 0; layout = sections.map(section => {
      if (!Number.isFinite(section.height) || section.height <= 0) throw new Error('Invalid section height: ' + section.id);
      const entry = { section, top: y, bottom: y + section.height }; y = entry.bottom; return entry;
    });
    total = y; target = bound(target); scroll = bound(scroll);
  }
  function bound(n: number) { return Math.max(0, Math.min(Math.max(0, total - h), n)); }
  function resize(width: number, height: number) {
    if (disposed) return;
    if (!(width > 0 && height > 0)) throw new Error('Invalid viewport dimensions');
    w = canvas.width = Math.round(width); h = canvas.height = Math.round(height);
    relayout();
  }
  function wheel(delta: number) { if (disposed || !Number.isFinite(delta)) return; target = bound(target + delta); if (reducedMotion) scroll = target; }
  function go(id: string, offset = 0, immediate = false) {
    if (disposed) return false;
    const entry = layout.find(e => e.section.id === id); if (!entry) return false;
    target = bound(entry.top + Math.max(0, Math.min(offset, Math.max(0, entry.section.height - h)))); if (reducedMotion || immediate) scroll = target; return true;
  }
  function tick(dt: number) {
    if (disposed) return false;
    if (!Number.isFinite(dt)) return false;
    const previous = scroll;
    // Exponential convergence keeps the motion independent of frame rate.
    scroll += (target - scroll) * (reducedMotion ? 1 : 1 - Math.exp(-10 * Math.max(0, Math.min(dt, .1))));
    if (Math.abs(target - scroll) < .1) scroll = target;
    return scroll !== previous;
  }
  function paint() {
    if (disposed) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);ctx.clearRect(0, 0, w, h);
    const nowVisible = new Set<TextureSection>();
    for (const entry of layout) {
      if (entry.bottom <= scroll || entry.top >= scroll + h) continue;
      nowVisible.add(entry.section);
      ctx.save();ctx.beginPath();ctx.rect(0, 0, w, h);ctx.clip();ctx.translate(0, entry.top - scroll);
      entry.section.paint(ctx, Math.max(0, scroll - entry.top), h);
      ctx.restore();
    }
    ctx.restore();
    for (const section of visible) if (!nowVisible.has(section)) section.visibility?.(false);
    for (const section of nowVisible) if (!visible.has(section)) section.visibility?.(true);
    visible.clear(); for (const section of nowVisible) visible.add(section);
  }
  function entryAt(x: number, y: number) {
    if (x < 0 || x > w || y < 0 || y > h) return undefined;
    return layout.find(e => y + scroll >= e.top && y + scroll < e.bottom);
  }
  function local(entry: LayoutEntry, y: number) { return y + scroll - entry.top; }
  function down(x: number, y: number) {
    if (disposed) return false;
    cancel(); const entry = entryAt(x,y); if (!entry) return false;
    const captured = entry.section.pointer?.('down', x, local(entry,y)) === true;
    pressed = {entry, x, y, lastY:y, captured, moved:false}; return captured;
  }
  function move(x: number, y: number) {
    if (disposed) return;
    if (pressed) {
      if (pressed.captured) pressed.entry.section.pointer?.('move',x,local(pressed.entry,y));
      else {
        if (Math.hypot(x - pressed.x,y - pressed.y) > 7) pressed.moved = true;
        if (pressed.moved) { target = bound(target + pressed.lastY - y); scroll = target; }
      }
      pressed.lastY = y; return;
    }
    const entry = entryAt(x,y); entry?.section.pointer?.('move',x,local(entry,y));
  }
  function up(x: number, y: number) {
    if (disposed || !pressed) return;
    const p = pressed; pressed = null;
    if (p.moved && !p.captured) p.entry.section.pointer?.('cancel',x,local(p.entry,y));
    else p.entry.section.pointer?.('up',x,local(p.entry,y));
  }
  function cancel() { if (pressed) {const p = pressed;pressed = null;p.entry.section.pointer?.('cancel',p.x,local(p.entry,p.y));} }
  function dispose() { if(disposed)return;cancel();disposed=true;for(const section of visible)section.visibility?.(false);visible.clear();layout=[]; }
  relayout();
  return { resize, wheel, go, tick, paint, down, move, up, cancel, dispose, getState: () => ({scroll,target,total,width:w,height:h}) };
}
