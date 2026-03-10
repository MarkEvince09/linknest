import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";

const perks = [
  { icon: "🔗", title: "100 Links / Month", desc: "Plenty of capacity for small team campaigns." },
  { icon: "🏷", title: "Custom Aliases", desc: "Brand every link with a memorable keyword." },
  { icon: "📊", title: "Campaign Tracking", desc: "See clicks, sources, and device data at a glance." },
  { icon: "⚡", title: "Priority Support", desc: "Faster response times when you need help." },
];

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {perks.map((p) => (
          <div key={p.title} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm">
            <span className="text-3xl">{p.icon}</span>
            <h3 className="mt-3 text-base font-black uppercase text-white">{p.title}</h3>
            <p className="mt-1 text-sm text-zinc-400">{p.desc}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-brandOrange/30 bg-brandOrange/5 p-6 text-center">
        <p className="text-3xl font-black text-white">$9 <span className="text-sm font-semibold text-zinc-400">/ month</span></p>
        <p className="mt-2 text-sm text-zinc-400">No setup fee. Cancel anytime.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="inline-flex rounded-full bg-brandOrange px-8 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">Get Starter</Link>
          <Link to="/plans/free" className="inline-flex rounded-full border border-white/20 bg-white/10 px-8 py-3 text-sm font-black uppercase text-white hover:bg-white/20 transition">Compare All Plans</Link>
        </div>
      </div>
    </div>
  </section>
);

export default function StarterPlanPage() {
  return (
    <PageTemplate
      title="Starter Plan"
      description="Built for small teams running recurring campaigns and content distribution."
      customSection={customSection}
    />
  );
}