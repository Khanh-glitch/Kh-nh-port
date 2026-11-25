import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/jetbrains-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { engine, recordingPlayer } from "./lib/audio";

// Keep the default overview animated, but cheaper than a close-up, while the
// spacecraft is also rendering. Standalone use runs at the original cadence.
document.documentElement.dataset.hx9Focus = window.parent === window ? "focus" : "overview";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// The iframe owns its keyboard focus; forward cockpit navigation without
// stealing typing, modifiers, repeats, or the game's Space/arrow controls.
window.addEventListener("keydown", (event) => {
  if (window.parent === window || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  const target = event.target as HTMLElement | null;
  if (target?.isContentEditable || target?.closest("input,textarea,select")) return;
  const type = event.code === "Escape" ? "HX9_LITE_CLOSE" : event.code === "KeyE" ? "HX9_LITE_READ_TOGGLE" : event.code === "KeyJ" ? "HX9_LITE_ENTER" : "";
  if (type) { event.preventDefault(); window.parent.postMessage({type}, location.origin); }
});

// Do not keep scheduling audio while this embedded page is backgrounded.
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (engine.playing) engine.stop(); recordingPlayer.pause(); } });

// Stop the sequencer when the visitor looks away from the centre glass.
window.addEventListener("message", (event) => {
  if (event.source !== window.parent || event.origin !== location.origin) return;
  if (event.data?.type === "HX9_LITE_FOCUS") document.documentElement.dataset.hx9Focus = event.data.active ? "focus" : "overview";
  if (event.data?.type === "HX9_LITE_PAUSE") { if (engine.playing) engine.stop(); recordingPlayer.pause(); }
});
