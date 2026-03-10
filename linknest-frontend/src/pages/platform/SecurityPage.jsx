import { Link } from "react-router-dom";
import PageTemplate from "../PageTemplate";
import useAuth from "../../hooks/useAuth";

function SecurityPanel() {
  const { isAuthenticated, user } = useAuth();

  const features = [
    {
      icon: "🔑",
      title: "Role-Based Access",
      desc: "Assign free, pro, or admin roles to users. Admins can manage all links, users, and system settings.",
    },
    {
      icon: "🛡️",
      title: "JWT Authentication",
      desc: "All API requests use scoped JWT tokens with configurable expiry to keep sessions secure.",
    },
    {
      icon: "🌐",
      title: "Domain Controls",
      desc: "Register and verify custom domains for your short links. Each domain is tied to your account.",
    },
    {
      icon: "📋",
      title: "Audit Logging",
      desc: "Every click is logged with IP, device, country, browser, and referrer for full visibility.",
    },
  ];

  return (
    <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Status Card */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">Your Security Status</h2>
          {isAuthenticated ? (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-green-500/20 bg-green-500/10 px-4 py-3">
                <span className="text-green-400 text-lg">✓</span>
                <div>
                  <p className="text-sm font-bold text-green-300">Logged In</p>
                  <p className="text-xs text-green-400/70">{user?.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3">
                <span className="text-brandOrange text-lg">🏷</span>
                <div>
                  <p className="text-sm font-bold text-white">Plan: {user?.plan || "free"}</p>
                  <p className="text-xs text-zinc-400">Role: {user?.role || "free"}</p>
                </div>
              </div>
              <Link to="/dashboard" className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">
                Go to Dashboard
              </Link>
            </div>
          ) : (
            <div className="mt-4">
              <p className="text-sm text-zinc-400">Sign in to manage your security settings, API keys, and linked domains.</p>
              <Link to="/login" className="mt-4 inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5">
                Sign In
              </Link>
            </div>
          )}
        </div>

        {/* Security Features Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-white/10 bg-zinc-900/40 p-5">
              <span className="text-2xl">{f.icon}</span>
              <h3 className="mt-3 text-base font-black uppercase text-white">{f.title}</h3>
              <p className="mt-1 text-sm text-zinc-400">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function SecurityPage() {
  return (
    <PageTemplate
      title="Admin & Security"
      description="Protect your link infrastructure with enterprise-grade controls and governance."
      customSection={<SecurityPanel />}
    />
  );
}