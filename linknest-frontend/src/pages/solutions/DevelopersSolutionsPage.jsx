import { useState } from "react";
import { generateApiKey } from "../../services/api";
import PageTemplate from "../PageTemplate";

function DeveloperPanel() {
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const onGenerate = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await generateApiKey();
      setApiKey(result.api_key || result.key || JSON.stringify(result));
    } catch (err) {
      setError(err.message || "Failed to generate API key. Please log in first.");
    } finally {
      setLoading(false);
    }
  };

  const onCopy = () => {
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const endpoints = [
    { method: "POST", path: "/create", desc: "Create a short link" },
    { method: "POST", path: "/auth/signup", desc: "Register an account" },
    { method: "POST", path: "/auth/login", desc: "Get a JWT token" },
    { method: "GET", path: "/analytics/{code}", desc: "Fetch link analytics" },
    { method: "GET", path: "/user/links", desc: "List your links" },
    { method: "POST", path: "/workflows", desc: "Create automation rule" },
  ];

  return (
    <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* API Key Generator */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">Get Your API Key</h2>
          <p className="mt-2 text-sm text-zinc-400">Generate a key to start building against the LinkNest API. Pass it as <code className="text-white">X-API-KEY</code> in your request headers.</p>
          <button
            type="button"
            onClick={onGenerate}
            disabled={loading}
            className="mt-5 inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {loading ? "Generating..." : "Generate API Key"}
          </button>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
          {apiKey && (
            <div className="mt-5 space-y-2">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-3">
                <code className="flex-1 break-all text-xs text-green-300">{apiKey}</code>
                <button onClick={onCopy} className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-white/20">
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Endpoint Reference */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">API Reference</h2>
          <div className="mt-4 space-y-2">
            {endpoints.map((ep) => (
              <div key={ep.path} className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/30 px-4 py-3">
                <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-black ${ep.method === "GET" ? "bg-blue-500/20 text-blue-300" : "bg-green-500/20 text-green-300"}`}>
                  {ep.method}
                </span>
                <code className="w-48 shrink-0 text-sm text-white">{ep.path}</code>
                <p className="text-xs text-zinc-400">{ep.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-brandOrange/20 bg-brandOrange/5 px-4 py-3">
            <p className="text-xs text-zinc-400">Base URL: <code className="text-white">http://127.0.0.1:8000</code> · Auth: <code className="text-white">Bearer token</code> or <code className="text-white">X-API-KEY</code></p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function DevelopersSolutionsPage() {
  return (
    <PageTemplate
      title="Developers & Integrations"
      description="Build automations and integrations that keep link operations connected end-to-end."
      customSection={<DeveloperPanel />}
    />
  );
}