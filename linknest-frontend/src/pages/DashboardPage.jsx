import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import Button from "../components/common/Button";
import Spinner from "../components/Spinner";
import {
  getDashboardStats,
  getUserLinks,
  toggleLinkStatus,
  deleteLink,
  updateLink,
} from "../services/api";

function StatCard({ title, value, subtitle, icon }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-6 transition hover:bg-white/10">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-white/50">{title}</p>
          <h3 className="mt-1 text-3xl font-black">{value}</h3>
          {subtitle && <p className="mt-1 text-xs text-brandOrange font-bold italic">{subtitle}</p>}
        </div>
        <div className="rounded-lg bg-brandOrange/10 p-3 text-brandOrange">
          {icon}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (searchQuery) params.search = searchQuery;
      if (statusFilter === "active") params.only_active = true;
      if (statusFilter === "disabled") params.only_active = false;

      const [statsRes, linksRes] = await Promise.all([
        getDashboardStats(),
        getUserLinks(params)
      ]);
      setStats(statsRes);
      setLinks(Array.isArray(linksRes) ? linksRes : []);
    } catch (err) {
      setError(err.message || "Unable to fetch dashboard data");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 500);
    return () => clearTimeout(timer);
  }, [loadData, searchQuery, statusFilter]);

  const onToggle = async (shortCode) => {
    try {
      const response = await toggleLinkStatus(shortCode);
      setLinks((current) =>
        current.map((link) =>
          link.short_code === shortCode ? { ...link, is_active: response.is_active } : link
        )
      );
    } catch (err) {
      setError(err.message || "Unable to toggle link status");
    }
  };

  const onDelete = async (shortCode) => {
    if (!window.confirm("Are you sure you want to delete this link?")) return;
    try {
      await deleteLink(shortCode);
      setLinks((current) => current.filter((link) => link.short_code !== shortCode));
    } catch (err) {
      setError(err.message || "Unable to delete link");
    }
  };

  const onEdit = async (shortCode, currentUrl) => {
    const newUrl = window.prompt("Enter new target URL:", currentUrl);
    if (!newUrl || newUrl === currentUrl) return;
    try {
      const updated = await updateLink(shortCode, { original_url: newUrl });
      setLinks((current) => current.map((link) => (link.short_code === shortCode ? updated : link)));
    } catch (err) {
      setError(err.message || "Unable to update link");
    }
  };

  if (loading && !stats) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <main className="bg-black px-4 py-8 sm:px-6 lg:px-8">
      <section className="mx-auto max-w-6xl space-y-10">
        <div className="flex flex-wrap gap-6 border-b border-white/10 pb-4 text-xs font-black uppercase tracking-widest text-white/40">
          <span className="text-brandOrange border-b-2 border-brandOrange pb-4 -mb-[18px]">General Overview</span>
          <Link to="/bio-editor" className="hover:text-white transition-colors duration-200">Bio-Link Editor</Link>
          <Link to="/admin" className="hover:text-white transition-colors duration-200">Admin Console</Link>
          <Link to="/platform/bulk" className="hover:text-white transition-colors duration-200">Bulk Shorten</Link>
        </div>

        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-4xl font-black uppercase tracking-tight">Overview</h1>
            <p className="text-sm text-white/60">Performance insights for your shortened links.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/platform/smart-link-creation">
              <Button>Create link</Button>
            </Link>
            <Button variant="lightOutline" onClick={loadData}>Refresh</Button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* Top Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Links"
            value={stats?.total_links || 0}
            subtitle={`${stats?.links_limit - stats?.total_links} remaining in plan`}
            icon={<svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.172 13.828a4 4 0 015.656 0l4 4a4 4 0 01-5.656 5.656l-1.102-1.101" /></svg>}
          />
          <StatCard
            title="Total Clicks"
            value={stats?.total_clicks || 0}
            subtitle="All time performance"
            icon={<svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>}
          />
          <StatCard
            title="Active Today"
            value={stats?.clicks_last_24h || 0}
            subtitle="Clicks in last 24h"
            icon={<svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
          />
          <StatCard
            title="Plan & Usage"
            value={stats?.plan || "Free"}
            subtitle={`${stats?.links_limit ? Math.round((stats?.links_used / stats?.links_limit) * 100) : 0}% quota used`}
            icon={<svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>}
          />
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Main Content: Link List */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-black uppercase">My Links</h2>

              <div className="flex gap-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search links..."
                    className="w-full h-10 rounded-lg border border-white/10 bg-white/5 pl-10 pr-4 text-xs focus:border-brandOrange outline-none"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <svg className="absolute left-3 top-2.5 h-4 w-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                <select
                  className="h-10 rounded-lg border border-white/10 bg-white/5 px-3 text-xs focus:border-brandOrange outline-none"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {loading && links.length === 0 ? (
                <div className="flex justify-center p-10"><Spinner size="sm" /></div>
              ) : links.length === 0 ? (
                <div className="text-center py-10 text-white/40 italic">No links match your search.</div>
              ) : (
                links.map((link) => (
                  <article key={link.short_code} className="group relative rounded-xl border border-white/10 bg-white/5 p-5 transition hover:border-brandOrange/30 hover:bg-white/10">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${link.is_active ? 'bg-green-500' : 'bg-red-500'}`}></span>
                          <p className="text-sm font-black uppercase tracking-wider">{link.short_code}</p>
                        </div>
                        <a href={link.short_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-lg font-bold text-blue-400 hover:text-blue-300">
                          {link.short_url}
                        </a>
                        <p className="mt-1 truncate text-xs text-white/50">{link.original_url}</p>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-2xl font-black">{link.click_count || 0}</p>
                          <p className="text-[10px] uppercase font-black text-white/40">Clicks</p>
                        </div>
                        <Link to={`/platform/analytics?shortCode=${encodeURIComponent(link.short_code)}`}>
                          <Button variant="ghost" className="h-10 w-10 p-0 rounded-full" title="Analyze">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                          </Button>
                        </Link>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-4 border-t border-white/5 pt-4 opacity-0 transition group-hover:opacity-100">
                      <button onClick={() => onToggle(link.short_code)} className="text-[10px] uppercase font-black text-white/50 hover:text-white">
                        {link.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <span className="text-white/10">|</span>
                      <button onClick={() => onEdit(link.short_code, link.original_url)} className="text-[10px] uppercase font-black text-white/50 hover:text-white">
                        Edit URL
                      </button>
                      <span className="text-white/10">|</span>
                      <button onClick={() => onDelete(link.short_code)} className="text-[10px] uppercase font-black text-red-500/50 hover:text-red-500">
                        Delete
                      </button>
                      <span className="text-white/10">|</span>
                      <Link to={`/platform/qr-generator?shortCode=${link.short_code}`} className="text-[10px] uppercase font-black text-white/50 hover:text-white">
                        QR Code
                      </Link>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          {/* Sidebar Section */}
          <aside className="space-y-8">
            {/* Top Links */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-6">
              <h3 className="text-sm font-black uppercase text-white/70">Top Performing</h3>
              <div className="mt-4 space-y-4">
                {(stats?.top_links || []).map(link => (
                  <div key={link.short_code} className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white/90">{link.short_code}</p>
                      <p className="truncate text-[10px] text-white/40">{link.original_url}</p>
                    </div>
                    <span className="shrink-0 rounded bg-white/5 px-2 py-1 text-[10px] font-black">{link.click_count} hits</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-6">
              <h4 className="text-sm font-black uppercase text-white/70">Recent Activity</h4>
              <div className="mt-4 space-y-5">
                {(stats?.recent_activity || []).map((click, i) => (
                  <div key={i} className="relative pl-6 border-l-2 border-brandOrange/20">
                    <span className="absolute -left-[5px] top-0 h-2 w-2 rounded-full bg-brandOrange"></span>
                    <p className="text-xs font-bold text-brandOrange tracking-wide">
                      {click.country || 'Global'} click
                    </p>
                    <p className="text-[10px] text-white/50 mt-1">
                      {click.browser} on {click.device} • {new Date(click.clicked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ))}
                {(!stats?.recent_activity || stats.recent_activity.length === 0) && (
                  <p className="text-xs italic text-white/30">No recent clicks recorded.</p>
                )}
              </div>
            </div>

            {/* Upgrade/Tools CTA */}
            <div className="rounded-xl bg-gradient-to-br from-brandOrange to-orange-700 p-6 text-white shadow-xl">
              <h3 className="text-xl font-black uppercase">Unlock Pro</h3>
              <p className="mt-2 text-xs font-medium text-white/80 leading-relaxed">Get detailed geo-tracking, bulk link creation, and higher link limits.</p>
              <Link to="/plans/pro">
                <Button variant="white" className="mt-5 w-full text-brandOrange bg-white hover:bg-white/90">View Plans</Button>
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
