import { createContext, useContext, useEffect, useRef, useState } from "react";

const ThemeContext = createContext({ theme: "dark", toggleTheme: () => { } });

const ANIM_MS = 2000; // ms — total flight duration (slow and smooth)

export function ThemeProvider({ children }) {
    const [theme, setTheme] = useState(() => localStorage.getItem("ln-theme") || "dark");
    const busy = useRef(false);

    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("ln-theme", theme);
    }, [theme]);

    const toggleTheme = () => {
        if (busy.current) return;
        busy.current = true;

        const next = theme === "dark" ? "light" : "dark";
        const isDay = next === "light";
        const DUR = `${ANIM_MS}ms linear forwards`;

        // ── Step 1: Enable slow colour transitions across the whole page ──
        document.documentElement.classList.add("theme-animating");

        // ── Step 2: Flip theme NOW — CSS transitions handle the gradual     ──
        //   colour change so text, backgrounds, borders all ease over 2 s   ──
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("ln-theme", next);

        // ── Step 3: Locate the hero section ──────────────────────────────
        const heroEl = document.querySelector("[data-hero]");
        const container = heroEl || document.body;
        const posType = heroEl ? "absolute" : "fixed";

        // ── Step 4: Ambient sky glow ──────────────────────────────────────
        const sky = document.createElement("div");
        sky.setAttribute("aria-hidden", "true");
        Object.assign(sky.style, {
            position: posType,
            top: "-30%",
            left: "50%",
            marginLeft: "-40%",
            width: "80%",
            paddingBottom: "80%",   // keep it square via aspect ratio
            borderRadius: "50%",
            pointerEvents: "none",
            zIndex: "1",     // behind z-10 hero text
            background: isDay
                ? "radial-gradient(circle, rgba(253,184,19,0.30) 0%, rgba(249,115,22,0.12) 50%, transparent 72%)"
                : "radial-gradient(circle, rgba(180,200,255,0.22) 0%, rgba(100,130,220,0.09) 50%, transparent 72%)",
            animation: `${isDay ? "sunTravel" : "moonTravel"} ${DUR}`,
        });

        // ── Step 5: Celestial body ────────────────────────────────────────
        const SIZE = Math.min(130, window.innerWidth * 0.14);
        const body = document.createElement("div");
        body.setAttribute("aria-hidden", "true");
        Object.assign(body.style, {
            position: posType,
            top: "50%",
            left: "50%",
            marginLeft: `-${SIZE / 2}px`,
            marginTop: `-${SIZE / 2}px`,
            width: `${SIZE}px`,
            height: `${SIZE}px`,
            borderRadius: "50%",
            pointerEvents: "none",
            zIndex: "2",     // still behind z-10 hero text
            background: isDay
                ? "radial-gradient(circle at 38% 32%, #fffbe6, #fdb813 45%, #f97316 82%)"
                : "radial-gradient(circle at 34% 28%, #ffffff, #dde3f0 42%, #9ca3af 80%)",
            boxShadow: isDay
                ? `0 0 ${SIZE * 0.65}px ${SIZE * 0.24}px rgba(253,184,19,0.85), 0 0 ${SIZE * 1.3}px ${SIZE * 0.48}px rgba(249,115,22,0.38)`
                : `0 0 ${SIZE * 0.5}px ${SIZE * 0.17}px rgba(210,220,255,0.75), 0 0 ${SIZE}px ${SIZE * 0.35}px rgba(160,180,240,0.35)`,
            animation: `${isDay ? "sunTravel" : "moonTravel"} ${DUR}`,
        });

        // Moon craters
        if (!isDay) {
            [
                { top: "22%", left: "55%", w: "28%", h: "28%" },
                { top: "52%", left: "28%", w: "18%", h: "18%" },
            ].forEach(({ top, left, w, h }) => {
                const c = document.createElement("div");
                Object.assign(c.style, {
                    position: "absolute", top, left,
                    width: w, height: h, borderRadius: "50%",
                    background: "rgba(148,160,180,0.5)",
                    boxShadow: "inset 2px 3px 5px rgba(0,0,0,0.22)",
                });
                body.appendChild(c);
            });
        }

        // Make hero relative so absolute children work, inject elements
        if (heroEl) heroEl.style.position = "relative";
        container.insertBefore(sky, container.firstChild);
        container.insertBefore(body, container.firstChild);

        // ── Step 6: Sync React state (updates the button icon) ───────────
        setTheme(next);

        // ── Step 7: Cleanup ───────────────────────────────────────────────
        setTimeout(() => {
            document.documentElement.classList.remove("theme-animating");
            sky.remove();
            body.remove();
            busy.current = false;
        }, ANIM_MS + 100);
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}
