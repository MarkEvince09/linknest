import { useState } from "react";
import PageTemplate from "../PageTemplate";

function SupportForm() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);

  const onChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const faqs = [
    { q: "How do I reset my password?", a: "Go to the login page and click 'Forgot Password' to receive a reset link." },
    { q: "Why is my link not redirecting?", a: "Check if the link has expired or been deactivated in your dashboard." },
    { q: "How do I upgrade my plan?", a: "Visit the Pricing page and select a plan. You'll be guided through the upgrade flow." },
    { q: "Can I use my own domain?", a: "Yes — add a custom domain in your dashboard under Domain Settings." },
  ];

  return (
    <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* FAQ */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">Common Questions</h2>
          <div className="mt-4 space-y-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-white/5 bg-black/30 p-4">
                <p className="text-sm font-bold text-white">{faq.q}</p>
                <p className="mt-1 text-sm text-zinc-400">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Contact Form */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">Contact Support</h2>
          {submitted ? (
            <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/10 px-5 py-4 text-center">
              <p className="text-lg font-black text-green-300">✓ Message Sent!</p>
              <p className="mt-1 text-sm text-green-400/70">Our support team will reach out within 24 hours.</p>
              <button onClick={() => { setSubmitted(false); setForm({ name: "", email: "", subject: "", message: "" }); }} className="mt-4 text-xs font-bold text-white/60 underline">Send another message</button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-4 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-black uppercase text-zinc-500">Name</label>
                  <input required value={form.name} onChange={(e) => onChange("name", e.target.value)} placeholder="Your name" className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-zinc-500">Email</label>
                  <input required type="email" value={form.email} onChange={(e) => onChange("email", e.target.value)} placeholder="you@example.com" className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-black uppercase text-zinc-500">Subject</label>
                <input required value={form.subject} onChange={(e) => onChange("subject", e.target.value)} placeholder="Briefly describe your issue" className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
              </div>
              <div>
                <label className="block text-xs font-black uppercase text-zinc-500">Message</label>
                <textarea required rows={5} value={form.message} onChange={(e) => onChange("message", e.target.value)} placeholder="Describe your issue in detail..." className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brandOrange" />
              </div>
              <button type="submit" className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export default function SupportPage() {
  return (
    <PageTemplate
      title="Support Center"
      description="Find answers fast and get help from the LinkNest team when you need it."
      customSection={<SupportForm />}
    />
  );
}