import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { profile, ui } from 'ship/data/profile';
/** Short power-on sequence. Skippable; skipped entirely for reduced-motion users. */
export function Boot({ lang, onDone }) {
    const [step, setStep] = useState(0);
    const [leaving, setLeaving] = useState(false);
    const [gone, setGone] = useState(false);
    const done = useRef(false);
    const finish = useCallback(() => {
        if (done.current)
            return;
        done.current = true;
        setLeaving(true);
        onDone();
        window.setTimeout(() => setGone(true), 800);
    }, [onDone]);
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            finish();
            return;
        }
        const ids = [300, 620, 940].map((ms, i) => window.setTimeout(() => setStep(i + 1), ms));
        ids.push(window.setTimeout(finish, 1650));
        const key = (e) => {
            if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')
                finish();
        };
        window.addEventListener('keydown', key);
        return () => {
            ids.forEach((id) => window.clearTimeout(id));
            window.removeEventListener('keydown', key);
        };
    }, [finish]);
    if (gone)
        return null;
    const lines = [ui.bootEngines[lang], ui.bootNav[lang], ui.bootPilot[lang]];
    return (_jsx("div", { className: "boot", "data-leaving": leaving, children: _jsxs("div", { className: "boot-box", children: [_jsxs("span", { className: "label", children: [profile.callsign, " \u00B7 ", ui.bootTitle[lang]] }), _jsx("p", { className: "boot-name", children: profile.name }), _jsx("ul", { className: "boot-lines", children: lines.slice(0, step).map((l) => (_jsxs("li", { children: [_jsx("span", { children: l }), _jsx("b", { children: "OK" })] }, l))) }), _jsx("div", { className: "boot-bar", "aria-hidden": "true", children: _jsx("i", {}) }), _jsx("button", { type: "button", className: "boot-skip", onClick: finish, children: ui.skip[lang] })] }) }));
}
