import PageTemplate from "../PageTemplate";

const endpoints = [
  { method: "POST", path: "/auth/signup", body: '{"email","username","password"}', desc: "Create a new user account" },
  { method: "POST", path: "/auth/login", body: '{"email","password"}', desc: "Get a JWT access token" },
  { method: "POST", path: "/create", body: '{"original_url","custom_alias?","expiry_date?"}', desc: "Create a short link" },
  { method: "GET", path: "/{short_code}", body: "—", desc: "Redirect to original URL" },
  { method: "GET", path: "/user/links", body: "—", desc: "List authenticated user's links" },
  { method: "GET", path: "/analytics/{short_code}", body: "—", desc: "Get click analytics for a link" },
  { method: "GET", path: "/analytics/global", body: "—", desc: "Get your account-wide analytics" },
  { method: "POST", path: "/generate-api-key", body: "—", desc: "Generate a new API key (JWT required)" },
  { method: "POST", path: "/workflows", body: '{"name","rule_type","rule_config","is_active"}', desc: "Create a workflow rule" },
  { method: "GET", path: "/workflows", body: "—", desc: "List your automation workflows" },
  { method: "POST", path: "/links/bulk", body: '{"links":[{"original_url","custom_alias?","expiry_date?"}]}', desc: "Bulk create short links" },
  { method: "POST", path: "/links/bulk/upload", body: "CSV file", desc: "Bulk create from CSV upload" },
  { method: "DELETE", path: "/admin/link/{code}", body: "—", desc: "Admin: delete a specific link" },
];

const guides = [
  { title: "Quickstart: Shorten Your First Link", steps: ["Register at /register", "Log in to get a JWT token", "POST /create with your original_url", "Use the returned short_url"] },
  { title: "Quickstart: API Authentication", steps: ["POST /auth/login with credentials", "Copy the access_token from the response", "Set header: Authorization: Bearer <token>", "Or generate an API key via POST /generate-api-key"] },
];

const customSection = (
  <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Quickstart Guides */}
      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map((guide) => (
          <div key={guide.title} className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 backdrop-blur-sm">
            <h3 className="text-sm font-black uppercase text-white">{guide.title}</h3>
            <ol className="mt-3 space-y-2">
              {guide.steps.map((step, i) => (
                <li key={step} className="flex items-start gap-2 text-xs text-zinc-400">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brandOrange/20 text-[9px] font-black text-brandOrange">{i + 1}</span>
                  <code>{step}</code>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      {/* Full Endpoint Reference */}
      <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 backdrop-blur-sm">
        <h2 className="text-xl font-black uppercase text-white">Full API Reference</h2>
        <p className="mt-1 text-xs text-zinc-500">Base URL: <code className="text-white">http://127.0.0.1:8000</code></p>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-zinc-500">
                <th className="py-2 pr-4">Method</th>
                <th className="py-2 pr-4">Endpoint</th>
                <th className="py-2 pr-4 hidden md:table-cell">Body / Params</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map((ep) => (
                <tr key={ep.path} className="border-b border-white/5">
                  <td className="py-2 pr-4">
                    <span className={`rounded px-2 py-0.5 font-black ${ep.method === "GET" ? "bg-blue-500/20 text-blue-300" : ep.method === "POST" ? "bg-green-500/20 text-green-300" : ep.method === "DELETE" ? "bg-red-500/20 text-red-300" : "bg-yellow-500/20 text-yellow-300"}`}>
                      {ep.method}
                    </span>
                  </td>
                  <td className="py-2 pr-4"><code className="text-white">{ep.path}</code></td>
                  <td className="py-2 pr-4 hidden md:table-cell text-zinc-500"><code>{ep.body}</code></td>
                  <td className="py-2 text-zinc-400">{ep.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
);

export default function DocumentationPage() {
  return (
    <PageTemplate
      title="Documentation"
      description="Everything your team needs to configure, integrate, and scale with LinkNest."
      customSection={customSection}
    />
  );
}