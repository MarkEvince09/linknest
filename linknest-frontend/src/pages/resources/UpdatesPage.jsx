import PageTemplate from "../PageTemplate";

const changelog = [
  {
    version: "v1.3.0",
    date: "March 2026",
    badge: "Latest",
    changes: [
      "Added workflow automation with auto-expiry, click limit, geo-redirect, and UTM append rules.",
      "Introduced bulk link creation via JSON and CSV upload.",
      "New QR Code generator page with PNG/SVG download support.",
      "Embedded real analytics dashboard with Country, Device, Browser, OS breakdowns.",
    ],
  },
  {
    version: "v1.2.0",
    date: "February 2026",
    badge: "Stable",
    changes: [
      "Launched Admin panel for managing users, links, and plan assignments.",
      "Added custom domain registration and verification flow.",
      "API key generation and scoped authentication via X-API-KEY header.",
      "Global analytics endpoint with top-clicked links overview.",
    ],
  },
  {
    version: "v1.1.0",
    date: "January 2026",
    badge: "",
    changes: [
      "Custom alias support for branded short links.",
      "Link expiry scheduling with automatic deactivation.",
      "Click tracking with IP, country, device, browser, and referrer logging.",
      "User profile and dashboard page.",
    ],
  },
  {
    version: "v1.0.0",
    date: "December 2025",
    badge: "",
    changes: [
      "Initial release of LinkNest URL Shortener.",
      "User registration & JWT authentication.",
      "Short link creation and redirect.",
      "Basic click count tracking.",
    ],
  },
];

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-3xl space-y-6">
      {changelog.map((release) => (
        <div key={release.version} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-black text-white">{release.version}</h3>
            {release.badge && (
              <span className="rounded-full bg-brandOrange/20 px-3 py-0.5 text-[11px] font-black uppercase text-brandOrange">{release.badge}</span>
            )}
            <span className="ml-auto text-xs text-zinc-500">{release.date}</span>
          </div>
          <ul className="mt-4 space-y-2">
            {release.changes.map((change) => (
              <li key={change} className="flex items-start gap-2 text-sm text-zinc-400">
                <span className="mt-1 text-brandOrange">•</span>
                {change}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  </section>
);

export default function UpdatesPage() {
  return (
    <PageTemplate
      title="Updates & Transparency"
      description="Stay informed with product changes, platform updates, and reliability news."
      customSection={customSection}
    />
  );
}