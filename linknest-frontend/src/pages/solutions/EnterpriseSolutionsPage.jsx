import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";

const enterprisePerks = [
  { icon: "🏢", title: "Team Workspaces", desc: "Organize brands, regions, and departments with dedicated workspaces and member management." },
  { icon: "🔐", title: "SSO & Advanced Auth", desc: "Enterprise-grade authentication with role-based access for every team member." },
  { icon: "📊", title: "Priority Analytics", desc: "Granular reporting with custom date ranges, export options, and executive dashboards." },
  { icon: "⚙️", title: "Dedicated Support", desc: "A dedicated account manager and SLA-backed support for mission-critical operations." },
];

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Perks Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {enterprisePerks.map((p) => (
          <div key={p.title} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm">
            <span className="text-3xl">{p.icon}</span>
            <h3 className="mt-3 text-base font-black uppercase text-white">{p.title}</h3>
            <p className="mt-1 text-sm text-zinc-400">{p.desc}</p>
          </div>
        ))}
      </div>

      {/* CTA Card */}
      <div className="rounded-2xl border border-brandOrange/30 bg-brandOrange/5 p-8 text-center backdrop-blur-sm">
        <h2 className="text-2xl font-black uppercase text-white">Ready to scale your team?</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400">Contact our sales team to discuss custom pricing, SLAs, and onboarding for your organization.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/plans/contact" className="inline-flex rounded-full bg-brandOrange px-8 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">
            Contact Sales
          </Link>
          <Link to="/plans/business" className="inline-flex rounded-full border border-white/20 bg-white/10 px-8 py-3 text-sm font-black uppercase text-white transition hover:bg-white/20">
            View Business Plan
          </Link>
        </div>
      </div>
    </div>
  </section>
);

export default function EnterpriseSolutionsPage() {
  return (
    <PageTemplate
      title="Enterprise & Teams"
      description="Give large organizations full control over link management at global scale."
      customSection={customSection}
    />
  );
}