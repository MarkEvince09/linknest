import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";

const perks = [
  { icon: "⚙️", title: "Custom Infrastructure", desc: "Deploy LinkNest with enterprise-grade controls and reliability requirements." },
  { icon: "🔐", title: "Security & Compliance", desc: "Advanced authentication, audit trails, and governance controls." },
  { icon: "🤝", title: "Strategic Partnership", desc: "Work directly with LinkNest engineers on rollout, migration, and optimization." },
  { icon: "📋", title: "SLA Guarantee", desc: "Uptime commitments and priority incident response for mission-critical links." },
  { icon: "👥", title: "Unlimited Teams", desc: "No limits on workspaces, members, or domains." },
  { icon: "🌍", title: "Global Scale", desc: "Architected for high-traffic campaigns across multiple regions." },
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
      <div className="rounded-2xl border border-brandOrange/30 bg-brandOrange/5 p-8 text-center">
        <p className="text-2xl font-black text-white">Custom Pricing</p>
        <p className="mt-2 text-sm text-zinc-400">Tailored to your organization's volume, regions, and compliance requirements.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/plans/contact" className="inline-flex rounded-full bg-brandOrange px-8 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">Contact Sales</Link>
          <Link to="/plans/business" className="inline-flex rounded-full border border-white/20 bg-white/10 px-8 py-3 text-sm font-black uppercase text-white hover:bg-white/20 transition">Start with Business</Link>
        </div>
      </div>
    </div>
  </section>
);

export default function EnterprisePlanPage() {
  return (
    <PageTemplate
      title="Enterprise Plan"
      description="Tailored for large businesses that need control, scale, and custom support."
      customSection={customSection}
    />
  );
}