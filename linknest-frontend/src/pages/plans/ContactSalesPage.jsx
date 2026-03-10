import { useState } from "react";
import PageTemplate from "../PageTemplate";

function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", company: "", size: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  const onChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const onSubmit = (e) => { e.preventDefault(); setSubmitted(true); };

  return (
    <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Why contact */}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: "💬", title: "Custom Pricing", desc: "Plans designed for your link volume and team structure." },
            { icon: "🛠", title: "Onboarding Help", desc: "Guided migration and setup from our solutions team." },
            { icon: "📋", title: "SLA Guarantee", desc: "Enterprise-grade uptime and priority support commitments." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 text-center backdrop-blur-sm">
              <span className="text-3xl">{item.icon}</span>
              <h3 className="mt-3 text-sm font-black uppercase text-white">{item.title}</h3>
              <p className="mt-1 text-xs text-zinc-400">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Sales Form */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">Talk to Sales</h2>
          {submitted ? (
            <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/10 py-8 text-center">
              <p className="text-lg font-black text-green-300">✓ Request Received!</p>
              <p className="mt-1 text-sm text-green-400/70">A sales engineer will follow up within 1 business day.</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-4 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-black uppercase text-zinc-500">Name</label>
                  <input required value={form.name} onChange={(e) => onChange("name", e.target.value)} placeholder="Your name" className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-zinc-500">Work Email</label>
                  <input required type="email" value={form.email} onChange={(e) => onChange("email", e.target.value)} placeholder="you@company.com" className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-black uppercase text-zinc-500">Company</label>
                  <input required value={form.company} onChange={(e) => onChange("company", e.target.value)} placeholder="Acme Corp" className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-zinc-500">Team Size</label>
                  <select value={form.size} onChange={(e) => onChange("size", e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brandOrange">
                    <option value="">Select range</option>
                    <option>1–10</option>
                    <option>11–50</option>
                    <option>51–200</option>
                    <option>200+</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-black uppercase text-zinc-500">What are you looking for?</label>
                <textarea required rows={4} value={form.message} onChange={(e) => onChange("message", e.target.value)} placeholder="Tell us about your use case, volume, and any specific requirements..." className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
              </div>
              <button type="submit" className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">
                Request a Demo
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export default function ContactSalesPage() {
  return (
    <PageTemplate
      title="Contact Sales"
      description="Talk to our team for a custom LinkNest package designed around your business."
      customSection={<ContactForm />}
    />
  );
}