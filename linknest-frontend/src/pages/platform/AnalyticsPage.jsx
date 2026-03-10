import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import PageTemplate from "../PageTemplate";
import { getGlobalAnalytics, getLinkAnalytics, getUserLinks } from "../../services/api";
import Button from "../../components/common/Button";
import Spinner from "../../components/Spinner";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const features = [
  {
    title: "Live Traffic Monitoring",
    description: "Track click volume in real time with a clean dashboard built for quick campaign checks.",
  },
  {
    title: "Audience Insights",
    description: "Understand geography, device mix, and referral sources to optimize every channel.",
  },
  {
    title: "Conversion Trends",
    description: "Compare link performance across campaigns and identify what is driving results.",
  },
];

function toChartData(rows, labelKey, countKey, label) {
  const list = Array.isArray(rows) ? rows : [];
  return {
    labels: list.map((item) => item[labelKey] || "Unknown"),
    datasets: [
      {
        label,
        data: list.map((item) => Number(item[countKey] || 0)),
        backgroundColor: [
          "rgba(249, 115, 22, 0.8)",
          "rgba(16, 185, 129, 0.8)",
          "rgba(59, 130, 246, 0.8)",
          "rgba(244, 114, 182, 0.8)",
          "rgba(234, 179, 8, 0.8)",
          "rgba(163, 163, 163, 0.8)",
        ],
        borderColor: "rgba(255,255,255,0.2)",
        borderWidth: 1,
      },
    ],
  };
}

export default function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [shortCode, setShortCode] = useState(searchParams.get("shortCode") || "");
  const [analytics, setAnalytics] = useState(null);
  const [globalAnalytics, setGlobalAnalytics] = useState(null);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [error, setError] = useState("");

  const loadGlobal = async () => {
    setLoadingGlobal(true);
    try {
      const [globalResult, linksResult] = await Promise.allSettled([getGlobalAnalytics(), getUserLinks()]);
      if (globalResult.status === "fulfilled") {
        setGlobalAnalytics(globalResult.value);
      } else {
        setGlobalAnalytics({ total_links: 0, total_clicks: 0, top_clicked_links: [] });
      }
      if (linksResult.status === "fulfilled" && Array.isArray(linksResult.value)) {
        setLinks(linksResult.value);
      } else {
        setLinks([]);
      }
    } catch (loadError) {
      setError(loadError.message || "Unable to load analytics");
    } finally {
      setLoadingGlobal(false);
    }
  };

  const loadLinkAnalytics = async (codeValue) => {
    const trimmed = codeValue.trim();
    if (!trimmed) {
      setError("Enter a short code");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await getLinkAnalytics(trimmed, { limit: 10, offset: 0 });
      setAnalytics(response);
      setSearchParams({ shortCode: trimmed });
    } catch (loadError) {
      setAnalytics(null);
      setError(loadError.message || "Unable to load link analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGlobal();
  }, []);

  useEffect(() => {
    const initialCode = searchParams.get("shortCode");
    if (initialCode) {
      setShortCode(initialCode);
      loadLinkAnalytics(initialCode);
    }
  }, []);

  const countryChart = useMemo(
    () => toChartData(analytics?.country_distribution, "country", "count", "Country Clicks"),
    [analytics]
  );
  const deviceChart = useMemo(
    () => toChartData(analytics?.device_distribution, "device", "count", "Device Clicks"),
    [analytics]
  );
  const browserChart = useMemo(
    () => toChartData(analytics?.browser_distribution, "browser", "count", "Browser Clicks"),
    [analytics]
  );
  const osChart = useMemo(() => toChartData(analytics?.os_distribution, "os", "count", "OS Clicks"), [analytics]);

  const customSection = (
    <section className="bg-black px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-xl border border-white/10 bg-white/5 p-5">
          <h2 className="text-xl font-black uppercase">Analytics Dashboard</h2>
          <p className="mt-2 text-sm text-white/80">Fetch real analytics for any short code from FastAPI.</p>

          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={shortCode}
                onChange={(event) => setShortCode(event.target.value)}
                placeholder="Enter short code (e.g. ABC12DE)"
                className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
              />
              <select
                value={shortCode}
                onChange={(event) => setShortCode(event.target.value)}
                className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-brandOrange"
              >
                <option value="">Select from my links</option>
                {links.map((link) => (
                  <option key={link.short_code} value={link.short_code}>
                    {link.short_code}
                  </option>
                ))}
              </select>
            </div>
            <Button className="h-fit self-start" onClick={() => loadLinkAnalytics(shortCode)} disabled={loading}>
              {loading ? "Loading..." : "View Analytics"}
            </Button>
          </div>
          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase text-white/70">Total Links</p>
            {loadingGlobal ? <Spinner size="sm" /> : <p className="mt-2 text-2xl font-black">{globalAnalytics?.total_links || 0}</p>}
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase text-white/70">Total Clicks</p>
            {loadingGlobal ? <Spinner size="sm" /> : <p className="mt-2 text-2xl font-black">{globalAnalytics?.total_clicks || 0}</p>}
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase text-white/70">Top Link</p>
            {loadingGlobal ? (
              <Spinner size="sm" />
            ) : (
              <p className="mt-2 text-sm font-black">
                {globalAnalytics?.top_clicked_links?.[0]?.short_code || "N/A"} ({globalAnalytics?.top_clicked_links?.[0]?.total_clicks || 0})
              </p>
            )}
          </div>
        </div>

        {analytics ? (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase text-white/70">Total Clicks</p>
                <p className="mt-2 text-2xl font-black">{analytics.total_clicks}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase text-white/70">Unique Visitors</p>
                <p className="mt-2 text-2xl font-black">{analytics.unique_ips}</p>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="mb-3 text-xs uppercase text-white/70">Country Distribution</p>
                <Bar data={countryChart} options={{ responsive: true, plugins: { legend: { display: false } } }} />
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="mb-3 text-xs uppercase text-white/70">Device Breakdown</p>
                <Doughnut data={deviceChart} />
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="mb-3 text-xs uppercase text-white/70">Browser Breakdown</p>
                <Doughnut data={browserChart} />
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="mb-3 text-xs uppercase text-white/70">OS Breakdown</p>
                <Doughnut data={osChart} />
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="mb-3 text-xs uppercase text-white/70">Recent Clicks</p>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/20">
                      <th className="px-2 py-2">Time</th>
                      <th className="px-2 py-2">IP</th>
                      <th className="px-2 py-2">Country</th>
                      <th className="px-2 py-2">Device</th>
                      <th className="px-2 py-2">Browser</th>
                      <th className="px-2 py-2">Referrer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(analytics.recent_clicks || []).map((row, index) => (
                      <tr key={`${row.clicked_at}-${index}`} className="border-b border-white/10">
                        <td className="px-2 py-2">{new Date(row.clicked_at).toLocaleString()}</td>
                        <td className="px-2 py-2">{row.ip || "unknown"}</td>
                        <td className="px-2 py-2">{row.country || "unknown"}</td>
                        <td className="px-2 py-2">{row.device || "unknown"}</td>
                        <td className="px-2 py-2">{row.browser || "unknown"}</td>
                        <td className="max-w-xs truncate px-2 py-2">{row.referrer || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/5 p-5 text-sm text-white/70">
            Select a short code and click <span className="font-bold text-white">View Analytics</span>.
          </div>
        )}
      </div>
    </section>
  );

  return (
    <PageTemplate
      title="Analytics & Insights"
      description="Measure exactly how your links perform with transparent metrics your team can act on."
      features={features}
      customSection={customSection}
    />
  );
}
