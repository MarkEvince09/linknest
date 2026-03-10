import { Link } from "react-router-dom";

/* ── CSS variable helpers ─────────────────────────────── */
const varMain = "var(--text-main)";
const varMuted = "var(--text-muted)";
const varCard = "var(--bg-card)";
const varCard2 = "var(--bg-card-2)";
const varBorder = "var(--border)";

function renderFeatureItem(item, compact = false, onNavigate) {
  const badge = item.badge || item.label.slice(0, 2).toUpperCase();

  return (
    <li key={item.to}>
      <Link
        to={item.to}
        onClick={onNavigate}
        className={`group flex items-start gap-3 rounded-xl border px-3 py-3 transition-all hover:-translate-y-px hover:border-brandOrange/40 ${compact ? "px-2.5 py-2.5" : ""}`}
        style={{ borderColor: varBorder, background: varCard2, color: varMain }}
      >
        <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-[11px] font-black uppercase text-brandOrange" style={{ background: varCard }}>
          {badge}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-bold leading-tight" style={{ color: varMain }}>{item.label}</span>
          {item.description ? <span className="mt-0.5 block text-xs" style={{ color: varMuted }}>{item.description}</span> : null}
        </span>
      </Link>
    </li>
  );
}

export default function Dropdown({ label, items = [], panel, mobile = false, isOpen = false, onToggle, onNavigate }) {
  const panelColumns = panel?.columns?.length ? panel.columns : [{ title: "", items }];

  if (mobile) {
    return (
      <div className="border-b pb-3 last:border-b-0" style={{ borderColor: varBorder }}>
        <button
          type="button"
          onClick={onToggle}
          className="flex w-full items-center justify-between py-2 text-left text-sm font-bold tracking-wide transition-colors hover:text-brandOrange"
          style={{ color: varMain }}
          aria-expanded={isOpen}
        >
          {label}
          <span className={`text-xs transition-transform duration-200 ease-in-out ${isOpen ? "rotate-180" : ""}`}>v</span>
        </button>
        <div className={`grid transition-all duration-200 ease-in-out ${isOpen ? "mt-1 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="overflow-hidden pl-1">
            <div className="space-y-4 py-2">
              {panelColumns.map((column, columnIndex) => (
                <section key={`${label}-mobile-${column.title || columnIndex}`}>
                  {column.title ? <p className="px-2 pb-2 text-xs font-bold uppercase" style={{ color: varMuted }}>{column.title}</p> : null}
                  <ul className="space-y-2">
                    {column.items.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          onClick={onNavigate}
                          className="block rounded-lg border px-3 py-2.5 transition-colors hover:border-brandOrange/30"
                          style={{ borderColor: varBorder, background: varCard2, color: varMain }}
                        >
                          <span className="block text-sm font-semibold">{item.label}</span>
                          {item.description ? <span className="block text-xs" style={{ color: varMuted }}>{item.description}</span> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative">
      <button
        type="button"
        className="flex items-center gap-1 text-sm font-bold tracking-wide transition-colors hover:text-brandOrange"
        style={{ color: varMain }}
      >
        {label}
        <span className="text-[10px] transition-transform duration-200 ease-in-out group-hover:rotate-180">v</span>
      </button>
      <div className="pointer-events-none invisible absolute left-1/2 top-full z-50 w-[min(92vw,72rem)] -translate-x-1/2 translate-y-2 pt-3 opacity-0 transition-all duration-200 ease-in-out group-hover:pointer-events-auto group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
        <div
          className="overflow-hidden rounded-2xl border shadow-2xl"
          style={{ borderColor: varBorder, background: varCard, color: varMain, boxShadow: "0 20px 60px rgba(0,0,0,0.35)" }}
        >
          <div className="grid gap-0 lg:grid-cols-[2fr_1fr]">
            <div className="p-6">
              {panel?.eyebrow ? <p className="text-[11px] font-black uppercase tracking-[0.14em]" style={{ color: varMuted }}>{panel.eyebrow}</p> : null}
              {panel?.summary ? <p className="mt-1 text-sm" style={{ color: varMuted }}>{panel.summary}</p> : null}
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {panelColumns.map((column, columnIndex) => (
                  <section key={`${label}-desktop-${column.title || columnIndex}`}>
                    {column.title ? (
                      <p className="mb-3 border-b pb-2 text-xs font-black uppercase tracking-[0.1em]" style={{ borderColor: varBorder, color: varMuted }}>{column.title}</p>
                    ) : null}
                    <ul className="space-y-2">{column.items.map((item) => renderFeatureItem(item))}</ul>
                  </section>
                ))}
              </div>
            </div>
            <aside className="border-l p-6" style={{ borderColor: varBorder, background: varCard2 }}>
              {panel?.side?.title ? <p className="text-xs font-black uppercase tracking-[0.12em]" style={{ color: varMuted }}>{panel.side.title}</p> : null}
              {panel?.side?.cards?.length ? (
                <ul className="mt-3 space-y-2">
                  {panel.side.cards.map((item) => renderFeatureItem(item, true))}
                </ul>
              ) : null}
              {panel?.side?.links?.length ? (
                <ul className="mt-4 space-y-1 border-t pt-3" style={{ borderColor: varBorder }}>
                  {panel.side.links.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="block rounded-lg px-2 py-1.5 text-sm font-bold transition-colors hover:text-brandOrange"
                        style={{ color: varMuted }}
                      >
                        {item.label} <span className="text-brandOrange">-&gt;</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
