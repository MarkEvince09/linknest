import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";

const perks = [
  { icon: "🔗", title: "Unlimited Links", desc: "No monthly cap — create as many short links as your campaigns require." },
  { icon: "📈", title: "Advanced Analytics", desc: "Country, device, browser, OS breakdowns plus recent click logs." },
  { icon: "🔑", title: "API Access", desc: "Full REST API with API key authentication for integrations and scripts." },
  { icon: "⚙️", title: "Workflow Automation", desc: "Auto-expiry, click limits, geo-redirects, and UTM append rules." },
  { icon: "📦", title: "Bulk Creation", desc: "Create hundreds of links in one go via JSON or CSV upload." },
  { icon: "🔲", title: "QR Code Generator", desc: "Generate and download QR codes in PNG and SVG formats." },
];

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {perks.map((p) => (
          <div key={p.title} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm">
            <span className="text-2xl">{p.icon}</span>
            <h3 className="mt-3 text-sm font-black uppercase text-white">{p.title}</h3>
            <p className="mt-1 text-xs text-zinc-400">{p.desc}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-brandOrange/30 bg-brandOrange/5 p-6 text-center">
        <p className="text-3xl font-black text-white">$29 <span className="text-sm font-semibold text-zinc-400">/ month</span></p>
        <p className="mt-2 text-sm text-zinc-400">Everything you need to scale. No limits.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="inline-flex rounded-full bg-brandOrange px-8 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">Get Pro</Link>
          <Link to="/plans/free" className="inline-flex rounded-full border border-white/20 bg-white/10 px-8 py-3 text-sm font-black uppercase text-white hover:bg-white/20 transition">Compare Plans</Link>
        </div>
      </div>
    </div>
  </section>
);

export default function ProPlanPage() {
  return (
    <PageTemplate
      title="Pro Plan"
      description="Ideal for fast-moving teams that need stronger analytics and automation."
      customSection={customSection}
    />
  );
}