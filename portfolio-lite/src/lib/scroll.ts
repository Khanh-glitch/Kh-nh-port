import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const reduced =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollState = { velocity: 0, y: 0 };
let lenis: Lenis | null = null;

export function initScroll() {
  if (lenis) return lenis;
  lenis = new Lenis({ lerp: reduced ? 1 : 0.09, smoothWheel: !reduced });
  lenis.on("scroll", (l: Lenis) => {
    scrollState.velocity = l.velocity;
    scrollState.y = l.scroll;
    ScrollTrigger.update();
  });
  gsap.ticker.add((time) => lenis!.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else el.scrollIntoView({ behavior: "smooth" });
}

// Keep Lenis' internal position in sync when an interactive pinned section
// jumps to a particular item. Direct window.scrollTo would be overwritten.
export function scrollToPosition(y: number) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
  ScrollTrigger.update();
}

export function stopScroll(stop: boolean) {
  if (!lenis) return;
  stop ? lenis.stop() : lenis.start();
}

export { gsap, ScrollTrigger };
