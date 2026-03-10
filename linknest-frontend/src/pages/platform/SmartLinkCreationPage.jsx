import ShortenerCard from "../../components/ShortenerCard";
import PageTemplate from "../PageTemplate";

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-6xl">
      <h2 className="mb-8 text-2xl font-black uppercase text-white">Try It Now</h2>
      <ShortenerCard />
    </div>
  </section>
);

export default function SmartLinkCreationPage() {
  return (
    <PageTemplate
      title="Smart Link Creation"
      description="Build clean, trackable, high-converting links in seconds for social, ads, and product campaigns."
      customSection={customSection}
    />
  );
}
