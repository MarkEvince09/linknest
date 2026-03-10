import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";

const perks = [
  { icon: "🏢", title: "Team Workspaces", desc: "Dedicated workspaces per department, brand, or region." },
  { icon: "🔐", title: "Admin Controls", desc: "Role-based access with full governance over all team links." },
  { icon: "🎨", title: "Advanced Branding", desc: "Full control over bio profile themes, colors, and layouts." },
  { icon: "📊", title: "Priority Analytics", desc: "Global analytics plus per-link breakdowns for every team member." },
  { icon: "💼", title: "Dedicated Success", desc: "Expert onboarding, best-practice planning, and guidance throughout." },
  { icon: "⚡", title: "Everything in Pro", desc: "All Pro features plus unlimited scale for high-volume link operations." },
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
        <p className="text-3xl font-black text-white">$79 <span className="text-sm font-semibold text-zinc-400">/ month</span></p>
        <p className="mt-2 text-sm text-zinc-400">Full control for organizations operating at scale.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="inline-flex rounded-full bg-brandOrange px-8 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">Get Business</Link>
          <Link to="/plans/contact" className="inline-flex rounded-full border border-white/20 bg-white/10 px-8 py-3 text-sm font-black uppercase text-white hover:bg-white/20 transition">Contact Sales</Link>
        </div>
      </div>
    </div>
  </section>
);

export default function BusinessPlanPage() {
  return (
    <PageTemplate
      title="Business Plan"
      description="A complete setup for organizations managing high-volume link ecosystems."
      customSection={customSection}
    />
  );
}