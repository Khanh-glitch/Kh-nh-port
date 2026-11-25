/** Independent chapter progress, with a fallback when browser storage is unavailable. */
export function chapterProgress(key: string, count: number) {
  let session = 1;
  const clamp = (n: number, max = count) => Number.isInteger(n) ? Math.max(1, Math.min(max, n)) : 1;
  const read = () => {
    try { return Math.max(session, clamp(Number(localStorage.getItem(key) ?? 1))); }
    catch { return session; }
  };
  return {
    read,
    playable: (chapter: number) => clamp(chapter, read()),
    unlock: (chapter: number) => {
      session = Math.max(read(), clamp(chapter));
      try { localStorage.setItem(key, String(session)); } catch { /* session only */ }
    },
  };
}
