import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Fragment, useRef, useState } from 'react';
import { profile, ui } from 'ship/data/profile';
import { flight, useFrame } from 'ship/lib/flight';
const cx = (...a) => a.filter(Boolean).join(' ');
const d = (ms = 0) => ({ '--d': `${ms}ms` });
/* ── icons (inline so they stay crisp and inherit colour) ─────────────────── */
const svgBase = {
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
};
const Check = () => (_jsx("svg", { ...svgBase, strokeWidth: 2, children: _jsx("path", { d: "M3 8.5l3.2 3L13 4.5" }) }));
const Chevrons = ({ className }) => (_jsx("svg", { ...svgBase, strokeWidth: 2, className: className, children: _jsx("path", { d: "M3 3.5L7.5 8 3 12.5M8.5 3.5L13 8l-4.5 4.5" }) }));
const Mail = () => (_jsxs("svg", { ...svgBase, children: [_jsx("rect", { x: "1.75", y: "3.25", width: "12.5", height: "9.5", rx: "1" }), _jsx("path", { d: "M2 4l6 4.75L14 4" })] }));
const Phone = () => (_jsx("svg", { ...svgBase, children: _jsx("path", { d: "M3.2 2.2h2.3l1.1 3-1.5 1a7.2 7.2 0 0 0 4.7 4.7l1-1.5 3 1.1v2.3a1 1 0 0 1-1.1 1A11.5 11.5 0 0 1 2.2 3.3a1 1 0 0 1 1-1.1z" }) }));
const LinkedIn = () => (_jsxs("svg", { ...svgBase, children: [_jsx("rect", { x: "1.75", y: "1.75", width: "12.5", height: "12.5", rx: "1.5" }), _jsx("path", { d: "M4.75 7v4.25M4.75 4.7v.1M7.5 11.25V7m0 2c0-1.2.8-2 1.9-2s1.85.8 1.85 2v2.25" })] }));
const GitHub = () => (_jsx("svg", { ...svgBase, children: _jsx("path", { d: "M6 14.2v-2.1c-2.6.7-3.1-1.2-4-1.5m8 3.6v-2.4c0-.7-.2-1.2-.6-1.6 2-.2 3.6-1 3.6-3.7 0-.8-.3-1.6-.8-2.2.2-.7.2-1.5-.1-2.2 0 0-.7-.2-2.2.8a7.6 7.6 0 0 0-3.8 0c-1.5-1-2.2-.8-2.2-.8-.3.7-.3 1.5-.1 2.2a3.3 3.3 0 0 0-.8 2.2c0 2.7 1.6 3.5 3.6 3.7-.4.4-.6.9-.6 1.6" }) }));
const ArrowOut = ({ className }) => (_jsx("svg", { ...svgBase, strokeWidth: 1.8, className: className, children: _jsx("path", { d: "M5 11l6-6M6 5h5v5" }) }));
const Download = () => (_jsx("svg", { ...svgBase, strokeWidth: 1.8, children: _jsx("path", { d: "M8 2.5v8m0 0L4.8 7.4M8 10.5l3.2-3.1M3 13.5h10" }) }));
/* ── chrome ───────────────────────────────────────────────────────────────── */
function Corners() {
    return (_jsxs(_Fragment, { children: [_jsx("i", { className: "c tl", "aria-hidden": "true" }), _jsx("i", { className: "c tr", "aria-hidden": "true" }), _jsx("i", { className: "c bl", "aria-hidden": "true" }), _jsx("i", { className: "c br", "aria-hidden": "true" })] }));
}
function Head({ title, code }) {
    return (_jsxs("header", { className: "panel-head", children: [_jsx("span", { className: "sq", "aria-hidden": "true" }), _jsx("h2", { children: title }), _jsx("span", { className: "code", "aria-hidden": "true", children: code })] }));
}
function Holo({ title, code, delay, className, children, }) {
    return (_jsxs("section", { className: cx('holo reveal', className), style: d(delay), "aria-label": title, children: [_jsx(Corners, {}), _jsx(Head, { title: title, code: code }), children] }));
}
/* ── floating portrait screen ─────────────────────────────────────────────── */
export function PilotPhoto({ lang, delay }) {
    return (_jsx("div", { className: "photo-wrap reveal", style: d(delay), children: _jsxs("div", { className: "photo", children: [_jsx("img", { src: profile.photo, alt: ui.photoAlt[lang], width: 720, height: 864, decoding: "async" }), _jsx("div", { className: "photo-tint", "aria-hidden": "true" }), _jsx("div", { className: "photo-scan", "aria-hidden": "true" }), _jsx("div", { className: "photo-sweep", "aria-hidden": "true" }), _jsx(Corners, {}), _jsxs("div", { className: "photo-top", children: [_jsxs("span", { children: [ui.pilotId[lang], " \u00B7 ", profile.callsign] }), _jsxs("span", { className: "ok", children: [_jsx(Check, {}), ui.verified[lang]] })] }), _jsxs("div", { className: "photo-cap", children: [_jsx("strong", { children: profile.name }), _jsx("span", { children: profile.title[lang] })] })] }) }));
}
export function Facts({ lang, delay }) {
    return (_jsx(Holo, { title: ui.facts[lang], code: "ID/FACTS", delay: delay, children: _jsx("dl", { className: "facts", children: profile.facts.map((f) => (_jsxs(Fragment, { children: [_jsx("dt", { children: f.label[lang] }), _jsx("dd", { children: f.value[lang] })] }, f.label.en))) }) }));
}
/* ── overview: the one-glance pitch ───────────────────────────────────────── */
export function Brief({ lang, delay }) {
    return (_jsxs("section", { className: "brief reveal", style: d(delay), "aria-label": ui.overview[lang], children: [_jsxs("span", { className: "label brief-kicker", children: [ui.overview[lang], " \u00B7 ", profile.title[lang]] }), _jsx("p", { className: "brief-head", children: profile.headline[lang] }), _jsx("p", { className: "brief-sum", children: profile.summary[lang] }), _jsx("ul", { className: "stats", children: profile.stats.map((s) => (_jsxs("li", { className: "stat", children: [_jsx("b", { children: s.value }), _jsx("span", { children: s.label[lang] })] }, s.label.en))) })] }));
}
export function Experience({ lang, delay }) {
    return (_jsx(Holo, { title: ui.experience[lang], code: `EXP/${String(profile.experience.length).padStart(2, '0')}`, delay: delay, children: _jsx("ul", { className: "log", children: profile.experience.map((e) => (_jsxs("li", { children: [_jsxs("div", { className: "row1", children: [_jsx("h3", { children: e.role }), _jsx("time", { children: e.period[lang] })] }), _jsxs("p", { children: [_jsx("b", { children: e.org }), " \u2014 ", e.note[lang]] })] }, e.org + e.role))) }) }));
}
export function Projects({ lang, delay }) {
    return (_jsx(Holo, { title: ui.projects[lang], code: `PRJ/${String(profile.projects.length).padStart(2, '0')}`, delay: delay, children: _jsx("ul", { className: "prj", children: profile.projects.map((p) => (_jsxs("li", { children: [_jsxs("div", { className: "row1", children: [_jsxs("div", { className: "prj-name", children: [_jsx("h3", { children: p.name }), _jsx("span", { className: "tag", children: p.tag })] }), _jsx("span", { className: "metric", children: p.metric })] }), _jsx("p", { children: p.note[lang] })] }, p.name))) }) }));
}
/* ── dashboard displays ───────────────────────────────────────────────────── */
export function Stack({ lang, delay }) {
    return (_jsxs("section", { className: "mfd reveal", style: d(delay), "aria-label": ui.stack[lang], children: [_jsx(Head, { title: ui.stack[lang], code: "SYS/STACK" }), _jsx("dl", { className: "stack", children: profile.stack.map((g) => (_jsxs("div", { children: [_jsx("dt", { children: g.label }), _jsx("dd", { children: g.items.map((i) => (_jsx("span", { className: "chip", children: i }, i))) })] }, g.label))) })] }));
}
export function Comms({ lang, delay }) {
    const { email, phone, linkedin, github } = profile.contact;
    const [copied, setCopied] = useState(false);
    const timer = useRef(0);
    const copy = async () => {
        if (!email)
            return;
        try {
            await navigator.clipboard.writeText(email);
        }
        catch {
            const ta = document.createElement('textarea');
            ta.value = email;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 1800);
    };
    return _jsxs("section", { className: "mfd reveal", style: d(delay), "aria-label": ui.contact[lang], children: [_jsx(Head, { title: ui.contact[lang], code: "COMMS" }), _jsxs("div", { className: "comms", children: [email ? _jsxs("div", { className: "comms-email", children: [_jsxs("a", { className: "comms-row", href: `mailto:${email}`, children: [_jsx(Mail, {}), _jsx("span", { className: "sr-only", children: "Email" }), _jsx("span", { className: "v", children: email })] }), _jsx("button", { type: "button", className: "copy-btn", onClick: copy, "aria-live": "polite", children: copied ? ui.copied[lang] : ui.copy[lang] })] }) : _jsxs("div", { className: "comms-row", children: [_jsx(Mail, {}), _jsx("span", { className: "v", children: "Email \u00B7 \u0111ang c\u1EADp nh\u1EADt" })] }), phone && _jsxs("a", { className: "comms-row", href: `tel:${phone.replace(/\\s+/g, '')}`, children: [_jsx(Phone, {}), _jsx("span", { className: "v", children: phone })] }), linkedin.url ? _jsxs("a", { className: "comms-row", href: linkedin.url, target: "_blank", rel: "noreferrer", children: [_jsx(LinkedIn, {}), _jsx("span", { className: "v", children: linkedin.label }), _jsx(ArrowOut, { className: "go" })] }) :
                        _jsxs("div", { className: "comms-row", children: [_jsx(LinkedIn, {}), _jsx("span", { className: "v", children: linkedin.label })] }), _jsxs("a", { className: "comms-row", href: github.url, target: "_blank", rel: "noreferrer", children: [_jsx(GitHub, {}), _jsx("span", { className: "v", children: github.label }), _jsx(ArrowOut, { className: "go" })] })] }), _jsxs("p", { className: "comms-foot", children: [_jsx("span", { className: "dot", "aria-hidden": "true" }), ui.responds[lang]] })] });
}
/* ── calls to action ──────────────────────────────────────────────────────── */
export function Cta({ lang, onEngage, jumping, entryReady, entryProgress }) {
    const { cv } = profile.links;
    return (_jsxs("div", { className: "cta", children: [_jsxs("div", { className: "energy-gate", "data-ready": entryReady, "data-warp": jumping, style: { ['--charge']: `${entryProgress}%` }, children: [_jsx("span", { className: "energy-ring", "aria-hidden": "true" }), _jsx("span", { className: "energy-particles", "aria-hidden": "true" }), _jsxs("button", { type: "button", className: "btn btn-primary", onClick: onEngage, disabled: !entryReady || jumping, "aria-busy": !entryReady, children: [jumping ? ui.jumping[lang] : entryReady ? ui.enter[lang] : (lang === 'vi' ? 'ĐANG CHUẨN BỊ CẢNH 3D' : 'PREPARING 3D WORLD'), _jsx(Chevrons, { className: "chev" })] })] }), cv ? (_jsxs("a", { className: "btn btn-ghost", href: cv, download: true, children: [_jsx(Download, {}), ui.cv[lang]] })) : (_jsxs("a", { className: "btn btn-ghost", href: profile.contact.github.url, target: "_blank", rel: "noreferrer", children: [_jsx(Mail, {}), ui.reach[lang]] }))] }));
}
/* ── centre console: nameplate + flight controls ──────────────────────────── */
export function Console({ lang, delay, onEngage, jumping, entryReady, entryProgress, }) {
    const range = useRef(null);
    const out = useRef(null);
    const boost = useRef(null);
    const shown = useRef(-1);
    useFrame((f) => {
        const v = Math.round(f.throttle * 100);
        if (range.current && v !== shown.current) {
            shown.current = v;
            range.current.value = String(v);
            range.current.style.setProperty('--v', `${v}%`);
        }
        if (out.current) {
            const txt = `${(f.speed * 0.31).toFixed(2)}c`;
            if (out.current.textContent !== txt)
                out.current.textContent = txt;
        }
        if (boost.current) {
            const on = String(f.boost || f.warp);
            if (boost.current.dataset.on !== on)
                boost.current.dataset.on = on;
        }
    });
    const setBoost = (on) => () => {
        flight.boost = on;
    };
    return (_jsxs("section", { className: "mfd console reveal", style: d(delay), "aria-label": `${ui.pilot[lang]} ${profile.name}`, children: [_jsxs("div", { className: "console-top", children: [_jsxs("span", { className: "label", children: [ui.pilot[lang], " \u00B7 ", profile.callsign] }), _jsxs("span", { className: "avail", children: [_jsx("span", { className: "dot", "aria-hidden": "true" }), profile.availability[lang]] })] }), _jsx("h1", { className: "name", children: profile.name }), _jsxs("p", { className: "role", children: [profile.title[lang], profile.focus.map((x) => (_jsxs(Fragment, { children: [_jsx("i", { "aria-hidden": "true", children: "/" }), x] }, x)))] }), _jsx(Cta, { lang: lang, onEngage: onEngage, jumping: jumping, entryReady: entryReady, entryProgress: entryProgress }), _jsxs("div", { className: "thr", children: [_jsx("label", { htmlFor: "throttle", className: "label", children: ui.throttle[lang] }), _jsx("input", { ref: range, id: "throttle", className: "throttle", type: "range", min: 0, max: 100, step: 1, defaultValue: 50, "aria-label": ui.throttleLong[lang], onChange: (e) => {
                            flight.throttle = Number(e.currentTarget.value) / 100;
                        } }), _jsx("output", { ref: out, "aria-label": ui.velocity[lang], children: "0.00c" }), _jsx("button", { ref: boost, type: "button", className: "boost-btn", "data-on": "false", onPointerDown: (e) => {
                            e.currentTarget.setPointerCapture(e.pointerId);
                            flight.boost = true;
                        }, onPointerUp: setBoost(false), onPointerCancel: setBoost(false), onKeyDown: (e) => {
                            if (e.key === ' ' || e.key === 'Enter')
                                flight.boost = true;
                        }, onKeyUp: setBoost(false), onBlur: setBoost(false), children: ui.boost[lang] })] }), _jsx("p", { className: "hints", children: ui.hints[lang] })] }));
}
export function LangToggle({ lang, setLang }) {
    return (_jsx("div", { className: "lang", role: "group", "aria-label": ui.language[lang], children: ['vi', 'en'].map((l) => (_jsx("button", { type: "button", "aria-pressed": lang === l, onClick: () => setLang(l), lang: l, children: l.toUpperCase() }, l))) }));
}
