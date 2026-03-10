import ShortenerCard from "../../components/ShortenerCard";
import PageTemplate from "../PageTemplate";

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-6xl space-y-6">
      {/* UTM Builder hint */}
      <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm">
        <h2 className="text-lg font-black uppercase text-white">Campaign-Ready Short Links</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Shorten your campaign URLs below. Use a custom alias like{" "}
          <code className="rounded bg-black/40 px-1.5 py-0.5 text-brandOrange">summer-sale-2026</code> to make every link memorable and trackable from day one.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {["utm_source=google", "utm_medium=cpc", "utm_campaign=q2-push"].map((tag) => (
            <span key={tag} className="rounded-full border border-brandOrange/30 bg-brandOrange/10 px-3 py-1 font-mono text-brandOrange">
              {tag}
            </span>
          ))}
        </div>
      </div>
      <ShortenerCard />
    </div>
  </section>
);

export default function MarketingPage() {
  return (
    <PageTemplate
      title="Marketing & Campaigns"
      description="Launch and optimize campaigns with short links designed for measurable growth."
      customSection={customSection}
    />
  );
}