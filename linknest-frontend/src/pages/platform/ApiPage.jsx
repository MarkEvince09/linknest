import { useState } from "react";
import { generateApiKey } from "../../services/api";
import PageTemplate from "../PageTemplate";

function ApiKeyPanel() {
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

  return (
    <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* API Key Generator */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">API Key Generator</h2>
          <p className="mt-2 text-sm text-zinc-400">Generate a personal API key to authenticate requests against the LinkNest REST API.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGenerate}
              disabled={loading}
              className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {loading ? "Generating..." : "Generate New Key"}
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
          {apiKey && (
            <div className="mt-5 space-y-2">
              <label className="block text-xs font-black uppercase tracking-wide text-zinc-500">Your API Key</label>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-3">
                <code className="flex-1 break-all text-xs font-semibold text-green-300">{apiKey}</code>
                <button
                  type="button"
                  onClick={onCopy}
                  className="ml-2 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-black uppercase text-white transition hover:bg-white/20"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
              <p className="text-xs text-zinc-500">⚠ Save this key — it won't be shown again after you navigate away.</p>
            </div>
          )}
        </div>

        {/* Endpoint Reference Cards */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
          <h2 className="text-xl font-black uppercase text-white">Core Endpoints</h2>
          <div className="mt-4 space-y-3">
            {[
              { method: "POST", path: "/create", desc: "Create a new short link with optional alias and expiry." },
              { method: "GET", path: "/{short_code}", desc: "Resolve a short code and get the original URL." },
              { method: "GET", path: "/analytics/{short_code}", desc: "Fetch click analytics for a link." },
              { method: "GET", path: "/user/links", desc: "List all short links for the authenticated user." },
              { method: "DELETE", path: "/admin/link/{short_code}", desc: "Delete a link (admin only)." },
            ].map((ep) => (
              <div key={ep.path} className="flex items-start gap-3 rounded-xl border border-white/5 bg-black/30 px-4 py-3">
                <span className={`mt-0.5 rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${ep.method === "GET" ? "bg-blue-500/20 text-blue-300" : ep.method === "POST" ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"}`}>
                  {ep.method}
                </span>
                <div>
                  <code className="text-sm font-bold text-white">{ep.path}</code>
                  <p className="mt-0.5 text-xs text-zinc-400">{ep.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-white/10 bg-black/30 px-4 py-3">
            <p className="text-xs text-zinc-500">Pass your API key as a header: <code className="text-white">X-API-KEY: your_key_here</code></p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ApiPage() {
  return (
    <PageTemplate
      title="Developer API"
      description="Integrate LinkNest directly into products, workflows, and internal tooling."
      customSection={<ApiKeyPanel />}
    />
  );
}