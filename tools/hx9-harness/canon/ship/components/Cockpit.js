import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
import { profile, ui } from 'ship/data/profile';
import { clamp, useFrame } from 'ship/lib/flight';
import { LangToggle } from 'ship/components/Panels';
const d = (ms = 0) => ({ '--d': `${ms}ms` });
/* ────────────────────────────────────────────────────────────────────────────
   Canopy frame + dashboard silhouette. Drawn in design units (16 = 1rem) for the
   exact stage size, so nothing is ever stretched whatever the aspect ratio.
   ──────────────────────────────────────────────────────────────────────────── */
export function CockpitFrame({ W, H }) {
    const cx = W / 2;
    const top = 40;
    const ax = 130;
    const wall = 24;
    const chamferY = 180;
    const shelfY = H - 208;
    const humpY = H - 236;
    const edgeY = H - 262;
    const shelfX = 150;
    const hx0 = cx - 232;
    const hx1 = cx - 208;
    const nIn = 152;
    const nOut = 170;
    const notchY = 60;
    const win = `M${ax} ${top}L${cx - nOut} ${top}L${cx - nIn} ${notchY}L${cx + nIn} ${notchY}L${cx + nOut} ${top}` +
        `L${W - ax} ${top}L${W - wall} ${chamferY}L${W - wall} ${H}L${wall} ${H}L${wall} ${chamferY}Z`;
    const dashTop = `M0 ${edgeY}L${shelfX} ${shelfY}L${hx0} ${shelfY}L${hx1} ${humpY}L${W - hx1} ${humpY}` +
        `L${W - hx0} ${shelfY}L${W - shelfX} ${shelfY}L${W} ${edgeY}`;
    const sTop = cx - 242;
    const sBot = cx - 280;
    const strut = (m) => `M${m(sTop - 5)} ${top - 1}L${m(sTop + 6)} ${top - 1}L${m(sBot + 9)} ${shelfY + 3}L${m(sBot - 8)} ${shelfY + 3}Z`;
    const inner = (m) => `M${m(sTop + 6)} ${top}L${m(sBot + 9)} ${shelfY}`;
    const outer = (m) => `M${m(sTop - 5)} ${top}L${m(sBot - 8)} ${shelfY}`;
    const left = (x) => x;
    const right = (x) => W - x;
    const leds = ['#56e6b9', '#8dc6f2', '#8dc6f2', '#ffb048', '#8dc6f2', '#8dc6f2', '#56e6b9'];
    return (_jsxs("svg", { className: "frame", viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true", children: [_jsxs("defs", { children: [_jsxs("linearGradient", { id: "hull", x1: "0", y1: "0", x2: "0", y2: "1", children: [_jsx("stop", { offset: "0", stopColor: "#0d1727" }), _jsx("stop", { offset: "0.28", stopColor: "#080d17" }), _jsx("stop", { offset: "1", stopColor: "#04070c" })] }), _jsxs("linearGradient", { id: "dash", x1: "0", y1: "0", x2: "0", y2: "1", children: [_jsx("stop", { offset: "0", stopColor: "#111c2e" }), _jsx("stop", { offset: "0.22", stopColor: "#0a111d" }), _jsx("stop", { offset: "1", stopColor: "#04060b" })] }), _jsxs("linearGradient", { id: "strutL", x1: "0", y1: "0", x2: "1", y2: "0", children: [_jsx("stop", { offset: "0", stopColor: "#04070d" }), _jsx("stop", { offset: "0.6", stopColor: "#172337" }), _jsx("stop", { offset: "1", stopColor: "#0a111d" })] }), _jsxs("linearGradient", { id: "strutR", x1: "1", y1: "0", x2: "0", y2: "0", children: [_jsx("stop", { offset: "0", stopColor: "#04070d" }), _jsx("stop", { offset: "0.6", stopColor: "#172337" }), _jsx("stop", { offset: "1", stopColor: "#0a111d" })] }), _jsxs("linearGradient", { id: "sheen", x1: "0", y1: "0", x2: "0", y2: "1", children: [_jsx("stop", { offset: "0", stopColor: "#fff", stopOpacity: "0.06" }), _jsx("stop", { offset: "1", stopColor: "#fff", stopOpacity: "0" })] }), _jsxs("radialGradient", { id: "underglow", cx: "0.5", cy: "1", r: "0.75", children: [_jsx("stop", { offset: "0", stopColor: "#ffb048", stopOpacity: "0.1" }), _jsx("stop", { offset: "1", stopColor: "#ffb048", stopOpacity: "0" })] }), _jsx("filter", { id: "soft", x: "-5%", y: "-40%", width: "110%", height: "180%", children: _jsx("feGaussianBlur", { stdDeviation: "5" }) })] }), _jsx("path", { d: `M${ax + 46} ${top}L${ax + 150} ${top}L${wall + 24} ${top + 400}L${wall} ${top + 300}Z`, fill: "url(#sheen)" }), _jsx("path", { d: `M${W - ax - 150} ${top}L${W - ax - 96} ${top}L${W - wall - 96} ${top + 430}L${W - wall - 130} ${top + 430}Z`, fill: "url(#sheen)", opacity: "0.6" }), _jsx("path", { d: strut(left), fill: "url(#strutL)" }), _jsx("path", { d: strut(right), fill: "url(#strutR)" }), _jsx("path", { d: inner(left), stroke: "rgb(170 215 255)", strokeOpacity: "0.34", strokeWidth: "1", fill: "none" }), _jsx("path", { d: inner(right), stroke: "rgb(170 215 255)", strokeOpacity: "0.34", strokeWidth: "1", fill: "none" }), _jsx("path", { d: outer(left), stroke: "rgb(170 215 255)", strokeOpacity: "0.1", strokeWidth: "1", fill: "none" }), _jsx("path", { d: outer(right), stroke: "rgb(170 215 255)", strokeOpacity: "0.1", strokeWidth: "1", fill: "none" }), _jsx("path", { d: `M0 0H${W}V${H}H0Z ${win}`, fill: "url(#hull)", fillRule: "evenodd" }), _jsx("path", { d: win, fill: "none", stroke: "rgb(120 190 255)", strokeOpacity: "0.2", strokeWidth: "6", filter: "url(#soft)" }), _jsx("path", { d: win, fill: "none", stroke: "rgb(170 215 255)", strokeOpacity: "0.3", strokeWidth: "1" }), _jsx("rect", { x: cx - 146, y: 3.5, width: 292, height: 52, rx: 2, fill: "#04080f", stroke: "rgb(141 198 242)", strokeOpacity: "0.2" }), [-1, 1].map((s) => (_jsxs("g", { opacity: "0.9", children: [_jsx("circle", { cx: cx + s * 196, cy: 20, r: 2, fill: "#56e6b9" }), _jsx("circle", { cx: cx + s * 208, cy: 20, r: 2, fill: "#22324c" }), _jsx("circle", { cx: cx + s * 220, cy: 20, r: 2, fill: "#ffb048" })] }, s))), _jsx("path", { d: `${dashTop}V${H}H0Z`, fill: "url(#dash)" }), _jsx("rect", { x: cx - 420, y: humpY, width: 840, height: 236, fill: "url(#underglow)" }), _jsx("path", { d: dashTop, transform: "translate(0 8)", fill: "none", stroke: "#000", strokeOpacity: "0.6", strokeWidth: "1" }), _jsx("path", { d: dashTop, transform: "translate(0 9)", fill: "none", stroke: "rgb(170 215 255)", strokeOpacity: "0.09", strokeWidth: "1" }), _jsx("path", { d: dashTop, fill: "none", stroke: "rgb(110 185 255)", strokeOpacity: "0.5", strokeWidth: "6", filter: "url(#soft)" }), _jsx("path", { d: dashTop, fill: "none", stroke: "rgb(200 230 255)", strokeOpacity: "0.8", strokeWidth: "1.25", strokeLinejoin: "round" }), [hx0 - 10, W - hx0 + 10, shelfX - 8, W - shelfX + 8].map((x) => (_jsxs("g", { children: [_jsx("line", { x1: x, y1: shelfY + 12, x2: x, y2: H, stroke: "#000", strokeOpacity: "0.55" }), _jsx("line", { x1: x + 1, y1: shelfY + 12, x2: x + 1, y2: H, stroke: "rgb(170 215 255)", strokeOpacity: "0.07" })] }, x))), leds.map((c, i) => (_jsx("rect", { x: cx - 87 + i * 26, y: humpY + 4.5, width: 18, height: 2.5, rx: 1, fill: c, opacity: i === 3 ? 1 : 0.75 }, i)))] }));
}
/* ── parallax layer: holograms drift against the hull as the ship turns ───── */
export function Plx({ depth, className, children }) {
    const ref = useRef(null);
    const last = useRef('');
    useFrame((f) => {
        const el = ref.current;
        if (!el)
            return;
        const dpr = window.devicePixelRatio || 1;
        // snap to device pixels so text stays razor sharp at rest
        const x = Math.round(-f.lookX * depth * f.rem * dpr) / dpr;
        const y = Math.round(-f.lookY * depth * 0.6 * f.rem * dpr) / dpr;
        const ry = clamp(f.lookVX * 1.3, -2.6, 2.6);
        const rx = clamp(-f.lookVY * 1.0, -1.8, 1.8);
        const moving = Math.abs(ry) > 0.05 || Math.abs(rx) > 0.05;
        const tf = moving
            ? `translate3d(${x}px,${y}px,0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`
            : `translate3d(${x}px,${y}px,0)`;
        if (tf !== last.current) {
            last.current = tf;
            el.style.transform = tf;
        }
    });
    return (_jsx("div", { ref: ref, className: `plx ${className ?? ''}`, children: children }));
}
/* ── top HUD ──────────────────────────────────────────────────────────────── */
function Clock() {
    const ref = useRef(null);
    useEffect(() => {
        const fmt = new Intl.DateTimeFormat('en-GB', {
            timeZone: profile.timezone,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        });
        const tick = () => {
            if (ref.current)
                ref.current.textContent = fmt.format(new Date());
        };
        tick();
        const id = window.setInterval(tick, 1000);
        return () => window.clearInterval(id);
    }, []);
    return (_jsx("time", { ref: ref, className: "clock", children: "--:--:--" }));
}
export function TopHud({ lang, setLang }) {
    return (_jsxs("header", { className: "tophud", children: [_jsxs("div", { className: "tophud-group", children: [_jsx("span", { className: "badge", children: profile.callsign }), _jsx("span", { className: "label", children: ui.pilot[lang] }), _jsx("span", { className: "tophud-name", children: profile.name })] }), _jsxs("div", { className: "tophud-group", children: [_jsx("span", { className: "label", children: ui.localTime[lang] }), _jsx(Clock, {}), _jsx("span", { className: "label", children: "UTC+7" }), _jsx("span", { className: "sep", "aria-hidden": "true" }), _jsx(LangToggle, { lang: lang, setLang: setLang })] })] }));
}
const PX_PER_DEG = 3.2;
const DEG_FROM = -90;
const DEG_TO = 450;
const CARDINAL = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
export function Compass() {
    const ref = useRef(null);
    useFrame((f) => {
        if (!ref.current)
            return;
        const hdg = (((42 + f.yaw * 57.3 * 1.25) % 360) + 360) % 360;
        ref.current.style.transform = `translate3d(${(-(hdg - DEG_FROM) * PX_PER_DEG * f.rem) / 16}px,0,0)`;
    });
    const ticks = [];
    for (let deg = DEG_FROM; deg <= DEG_TO; deg += 5) {
        const x = (deg - DEG_FROM) * PX_PER_DEG;
        const major = deg % 15 === 0;
        const norm = ((deg % 360) + 360) % 360;
        ticks.push(_jsx("line", { x1: x, x2: x, y1: 14, y2: major ? 24 : 19, stroke: "currentColor", strokeOpacity: major ? 0.95 : 0.5, strokeWidth: 1 }, `l${deg}`));
        if (major) {
            const card = CARDINAL[norm];
            ticks.push(_jsx("text", { x: x, y: 39, textAnchor: "middle", fontSize: card ? 12 : 10, fontWeight: card ? 700 : 500, fill: card ? '#ffc470' : 'currentColor', fillOpacity: card ? 1 : 0.85, children: card ?? String(norm).padStart(3, '0') }, `t${deg}`));
        }
    }
    const width = (DEG_TO - DEG_FROM) * PX_PER_DEG;
    return (_jsxs("div", { className: "compass", "aria-hidden": "true", children: [_jsx("i", { className: "compass-caret" }), _jsx("svg", { ref: ref, viewBox: `0 0 ${width} 49.6`, style: { width: `${width / 16}rem`, color: 'rgb(205 232 255)', fontFamily: 'var(--font-mono)' }, children: ticks })] }));
}
/* ── canopy HUD: flight-path reticle with bank indicator ──────────────────── */
export function Reticle() {
    const wings = useRef(null);
    useFrame((f) => {
        wings.current?.setAttribute('transform', `rotate(${(f.bank * 57.3 * 3).toFixed(2)} 88 88)`);
    });
    return (_jsx("div", { className: "reticle", "aria-hidden": "true", children: _jsxs("svg", { viewBox: "0 0 176 176", fill: "none", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round", children: [_jsx("circle", { cx: "88", cy: "88", r: "26", strokeOpacity: "0.5", strokeDasharray: "2 5" }), _jsx("path", { d: "M88 50v8", strokeOpacity: "0.9" }), _jsx("path", { d: "M88 79v5M88 92v5M79 88h5M92 88h5" }), _jsx("circle", { cx: "88", cy: "88", r: "1.3", fill: "currentColor", stroke: "none" }), _jsxs("g", { ref: wings, children: [_jsx("path", { d: "M32 88h24l4 4M144 88h-24l-4 4", strokeOpacity: "0.95" }), _jsx("path", { d: "M32 88v4M144 88v4", strokeOpacity: "0.6" })] })] }) }));
}
/* ── destination lock: brackets + readout glued to the planet ─────────────── */
export function TargetMarker({ lang }) {
    const ref = useRef(null);
    const info = useRef(null);
    const label = useRef(null);
    const st = useRef({ size: 0, tick: 1, limit: Infinity, fade: -1 });
    useFrame((f, dt) => {
        const el = ref.current;
        if (!el)
            return;
        const dpr = window.devicePixelRatio || 1;
        const snap = (v) => Math.round(v * dpr) / dpr;
        const half = f.targetR * 1.07;
        el.style.transform = `translate3d(${snap(f.targetX - half)}px,${snap(f.targetY - half)}px,0)`;
        const size = snap(half * 2);
        if (Math.abs(size - st.current.size) > 0.75) {
            st.current.size = size;
            el.style.width = el.style.height = `${size}px`;
        }
        const vis = f.targetVisible && f.targetR > 1 ? '1' : '0';
        if (el.style.opacity !== vis)
            el.style.opacity = vis;
        // fade the readout out before it can collide with the overview copy
        const bottom = f.targetY + half + 3.9 * f.rem;
        const fade = Math.round(clamp((st.current.limit - bottom + 1.2 * f.rem) / (1.2 * f.rem), 0, 1) * 20) / 20;
        if (label.current && fade !== st.current.fade) {
            st.current.fade = fade;
            label.current.style.opacity = String(fade);
        }
        st.current.tick += dt;
        if (st.current.tick > 0.2 && info.current) {
            st.current.tick = 0;
            st.current.limit = document.querySelector('.centre')?.getBoundingClientRect().top ?? Infinity;
            const dist = Math.max(0.08, 2.4 - f.travel * 0.00002);
            const eta = (dist * 118) / Math.max(f.speed, 0.05);
            const mm = String(Math.min(99, Math.floor(eta / 60))).padStart(2, '0');
            const ss = String(Math.floor(eta % 60)).padStart(2, '0');
            info.current.textContent = `${dist.toFixed(3)} AU · ETA ${mm}:${ss}`;
        }
    });
    return (_jsx("div", { ref: ref, className: "target", "aria-hidden": "true", children: _jsxs("div", { ref: label, className: "target-label", children: [_jsx("span", { className: "label", children: ui.destination[lang] }), _jsx("strong", { children: "PORTFOLIO PRIME" }), _jsx("em", { ref: info, children: "2.400 AU \u00B7 ETA --:--" })] }) }));
}
/* ── dashboard instruments ────────────────────────────────────────────────── */
const GC = { x: 50, y: 52, r: 42 };
const polar = (deg, r) => {
    const a = (deg * Math.PI) / 180;
    return [GC.x + r * Math.sin(a), GC.y - r * Math.cos(a)];
};
export function SpeedGauge({ lang, delay }) {
    const needle = useRef(null);
    const out = useRef(null);
    const last = useRef('');
    useFrame((f) => {
        const over = f.speed > 3.4 ? Math.sin(f.time * 38) * 1.4 : 0;
        const a = -130 + clamp(f.speed / 3.4, 0, 1) * 260 + over;
        needle.current?.setAttribute('transform', `rotate(${a.toFixed(1)} ${GC.x} ${GC.y})`);
        const txt = `${(f.speed * 0.31).toFixed(2)}c`;
        if (out.current && txt !== last.current) {
            last.current = txt;
            out.current.textContent = txt;
        }
    });
    const [x0, y0] = polar(-130, GC.r);
    const [x1, y1] = polar(130, GC.r);
    const [xh, yh] = polar(72, GC.r);
    const ticks = Array.from({ length: 11 }, (_, i) => -130 + i * 26);
    return (_jsxs("div", { className: "gauge gauge-left reveal", style: d(delay), role: "img", "aria-label": ui.velocity[lang], children: [_jsxs("svg", { viewBox: "0 0 100 92", fill: "none", children: [_jsx("circle", { cx: GC.x, cy: GC.y, r: 47, fill: "#060b14", stroke: "#22324c" }), _jsx("path", { d: `M${x0} ${y0}A${GC.r} ${GC.r} 0 1 1 ${x1} ${y1}`, stroke: "rgb(141 198 242)", strokeOpacity: "0.5", strokeWidth: "1.5" }), _jsx("path", { d: `M${xh} ${yh}A${GC.r} ${GC.r} 0 0 1 ${x1} ${y1}`, stroke: "#ffb048", strokeWidth: "2.5" }), ticks.map((t, i) => {
                        const [ax, ay] = polar(t, i % 2 === 0 ? 34 : 37);
                        const [bx, by] = polar(t, 40);
                        return _jsx("line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: "rgb(205 232 255)", strokeOpacity: i % 2 === 0 ? 0.9 : 0.5, strokeWidth: "1" }, t);
                    }), _jsx("g", { ref: needle, transform: `rotate(-130 ${GC.x} ${GC.y})`, children: _jsx("line", { x1: GC.x, y1: GC.y + 6, x2: GC.x, y2: GC.y - 35, stroke: "#ffc470", strokeWidth: "1.8", strokeLinecap: "round" }) }), _jsx("circle", { cx: GC.x, cy: GC.y, r: 4, fill: "#0b1525", stroke: "#ffc470", strokeWidth: "1.2" }), _jsx("text", { ref: out, x: GC.x, y: GC.y + 27, textAnchor: "middle", fontSize: "11", fontWeight: "700", fill: "#ffc470", style: { fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }, children: "0.00c" })] }), _jsx("span", { className: "label", children: ui.velocity[lang] })] }));
}
export function Radar({ lang, delay }) {
    return (_jsxs("div", { className: "gauge gauge-right reveal", style: d(delay), role: "img", "aria-label": ui.radar[lang], children: [_jsxs("svg", { viewBox: "0 0 100 100", fill: "none", children: [_jsx("defs", { children: _jsxs("linearGradient", { id: "radar-sweep", x1: "0", y1: "0", x2: "1", y2: "0", children: [_jsx("stop", { offset: "0", stopColor: "#8dc6f2", stopOpacity: "0" }), _jsx("stop", { offset: "1", stopColor: "#8dc6f2", stopOpacity: "0.5" })] }) }), _jsx("circle", { cx: "50", cy: "50", r: "47", fill: "#060b14", stroke: "#22324c" }), _jsxs("g", { stroke: "rgb(141 198 242)", strokeOpacity: "0.4", strokeWidth: "0.8", children: [_jsx("circle", { cx: "50", cy: "50", r: "42" }), _jsx("circle", { cx: "50", cy: "50", r: "28" }), _jsx("circle", { cx: "50", cy: "50", r: "14" }), _jsx("path", { d: "M50 8v84M8 50h84", strokeOpacity: "0.25" })] }), _jsxs("g", { className: "radar-sweep", children: [_jsx("path", { d: "M50 50L50 8A42 42 0 0 1 79.7 20.3Z", fill: "url(#radar-sweep)" }), _jsx("path", { d: "M50 50L79.7 20.3", stroke: "#cde8ff", strokeOpacity: "0.8", strokeWidth: "0.8" })] }), _jsx("circle", { cx: "50", cy: "50", r: "1.6", fill: "#cde8ff" }), _jsx("circle", { cx: "62", cy: "27", r: "2.6", fill: "#ffb048" }), _jsx("circle", { cx: "62", cy: "27", r: "5.2", stroke: "#ffb048", strokeOpacity: "0.6", strokeWidth: "0.8" }), _jsx("circle", { cx: "31", cy: "61", r: "1.6", fill: "#8dc6f2" }), _jsx("circle", { cx: "70", cy: "68", r: "1.6", fill: "#8dc6f2" }), _jsx("circle", { cx: "38", cy: "34", r: "1.2", fill: "#8dc6f2", fillOpacity: "0.7" })] }), _jsx("span", { className: "label", children: ui.radar[lang] })] }));
}
