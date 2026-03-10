import { useTheme } from "../context/ThemeContext";

/**
 * Full-screen colour-wave overlay for the day/night theme switch.
 *
 * Day  (→ light): panel sweeps RIGHT → LEFT  (sunrise)
 * Night (→ dark): panel sweeps LEFT  → RIGHT (sunset)
 *
 * Single pass only — no double motion. Theme swaps at the midpoint
 * while the overlay covers the screen.
 */
export default function ThemeTransitionOverlay() {
    const { transitioning, nextTheme, animKey } = useTheme();
    if (!transitioning || !nextTheme) return null;

    const isDay = nextTheme === "light";
    const bgColor = isDay ? "#f4f4f5" : "#09090b";
    const animName = isDay ? "themeWipeDay" : "themeWipeNight";

    return (
        <div
            key={animKey}          // ← stable: only changes once per click
            aria-hidden="true"
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                backgroundColor: bgColor,
                pointerEvents: "none",
                willChange: "transform",
                /* smooth ease-in-out so both ends decelerate gracefully */
                animation: `${animName} 800ms cubic-bezier(0.65, 0, 0.35, 1) forwards`,
            }}
        />
    );
}
