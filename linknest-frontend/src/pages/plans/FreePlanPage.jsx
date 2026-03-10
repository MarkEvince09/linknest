import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";

function PlanCard({ title, price, period, description, features, ctaLabel, ctaTo, highlighted = false }) {
  return (
    <div className={`rounded-2xl border p-6 ${highlighted ? "border-brandOrange/60 bg-brandOrange/10" : "border-white/10 bg-zinc-900/60"} backdrop-blur-sm`}>
      {highlighted && <span className="mb-3 inline-block rounded-full bg-brandOrange px-3 py-0.5 text-[11px] font-black uppercase text-black">Current Plan</span>}
      <h3 className="text-2xl font-black text-white">{title}</h3>
      <p className="mt-1 text-4xl font-black text-brandOrange">{price}<span className="text-sm font-semibold text-zinc-400">/{period}</span></p>
      <p className="mt-2 text-sm text-zinc-400">{description}</p>
      <ul className="mt-4 space-y-2">
        {features.map((f) => (
          <li key={f} className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="text-brandOrange">✓</span> {f}
          </li>
        ))}
      </ul>
      <Link to={ctaTo} className={`mt-6 inline-flex w-full justify-center rounded-full px-6 py-3 text-sm font-black uppercase transition-transform hover:-translate-y-0.5 ${highlighted ? "bg-brandOrange text-black" : "border border-white/20 bg-white/10 text-white hover:bg-white/20"}`}>
        {ctaLabel}
      </Link>
    </div>
  );
}

const plans = [
  {
    title: "Free",
    price: "$0",
    period: "mo",
    description: "Perfect for individuals trying LinkNest.",
    features: ["10 links / month", "Basic analytics", "Quick setup", "No credit card required"],
    ctaLabel: "Get Started Free",
    ctaTo: "/register",
  },
  {
    title: "Starter",
    price: "$9",
    period: "mo",
    description: "For small teams running campaigns.",
    features: ["100 links / month", "Custom aliases", "Priority support", "Campaign tracking"],
    ctaLabel: "Upgrade to Starter",
    ctaTo: "/register",
  },
  {
    title: "Pro",
    price: "$29",
    period: "mo",
    description: "For growing businesses with high volume.",
    features: ["Unlimited links", "Advanced analytics", "API access", "Bulk creation", "Automation workflows"],
    ctaLabel: "Upgrade to Pro",
    ctaTo: "/register",
    highlighted: true,
  },
  {
    title: "Business",
    price: "$79",
    period: "mo",
    description: "For teams needing enterprise controls.",
    features: ["Everything in Pro", "Custom domains", "Team workspaces", "Admin controls", "SLA support"],
    ctaLabel: "Upgrade to Business",
    ctaTo: "/register",
  },
];

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-5xl">
      <h2 className="mb-3 text-center text-2xl font-black uppercase text-white">Compare Plans</h2>
      <p className="mb-10 text-center text-sm text-zinc-400">Free forever for individuals. Unlock more as you grow.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => (
          <PlanCard key={plan.title} {...plan} />
        ))}
      </div>
    </div>
  </section>
);

export default function FreePlanPage() {
  return (
    <PageTemplate
      title="Free Plan"
      description="Perfect for individuals and early teams getting started with branded short links."
      customSection={customSection}
    />
  );
}