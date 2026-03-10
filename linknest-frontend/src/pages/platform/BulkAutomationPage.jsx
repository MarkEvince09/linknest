import { useMemo, useState } from "react";
import PageTemplate from "../PageTemplate";
import {
  createBulkLinks,
  uploadBulkCsv,
} from "../../services/api";

const features = [
  {
    title: "JSON Batch Creation",
    description: "Create many short links in one request with partial success handling.",
  },
  {
    title: "CSV Upload",
    description: "Import campaigns from CSV files with row-level validation feedback.",
  },
  {
    title: "Batch Visibility",
    description: "Track created and failed records with generated batch IDs for operations.",
  },
];

const EXAMPLE_JSON = `[
  {
    "original_url": "https://example.com/page-1",
    "custom_alias": null,
    "expiry_date": null
  },
  {
    "original_url": "https://example.com/page-2",
    "custom_alias": "spring26",
    "expiry_date": "2026-12-31"
  }
]`;

function normalizeBulkPayload(rawJson) {
  const parsed = JSON.parse(rawJson);
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed && Array.isArray(parsed.links)) {
    return parsed.links;
  }
  throw new Error("JSON must be an array of links or an object with a links array");
}

function flattenRows(result) {
  const created = (result?.created || []).map((item) => ({
    original_url: item.original_url,
    short_url: item.short_url,
    status: "Success",
    error: "",
  }));
  const failed = (result?.failed || []).map((item) => ({
    original_url: item.original_url || "-",
    short_url: "-",
    status: "Failed",
    error: item.error || "Unknown error",
  }));
  return [...created, ...failed];
}

export default function BulkAutomationPage() {
  const [jsonInput, setJsonInput] = useState(EXAMPLE_JSON);
  const [csvFile, setCsvFile] = useState(null);
  const [result, setResult] = useState(null);
  const [activeMode, setActiveMode] = useState("json");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => flattenRows(result), [result]);

  const submitJsonBatch = async () => {
    setError("");
    setLoading(true);
    try {
      const links = normalizeBulkPayload(jsonInput);
      if (!Array.isArray(links) || links.length === 0) {
        throw new Error("Add at least one link in the JSON payload");
      }
      const payload = { links };
      const response = await createBulkLinks(payload);
      setResult(response);
    } catch (submitError) {
      setResult(null);
      setError(submitError.message || "Unable to create bulk links");
    } finally {
      setLoading(false);
    }
  };

  const submitCsvBatch = async () => {
    setError("");
    if (!csvFile) {
      setError("Select a CSV file first");
      return;
    }
    setLoading(true);
    try {
      const response = await uploadBulkCsv(csvFile);
      setResult(response);
    } catch (submitError) {
      setResult(null);
      setError(submitError.message || "Unable to upload CSV");
    } finally {
      setLoading(false);
    }
  };

  const customSection = (
    <section className="bg-black px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-xl border border-white/10 bg-white/5 p-5">
          <h2 className="text-xl font-black uppercase">Bulk Links</h2>
          <p className="mt-2 text-sm text-white/80">
            Use JSON or CSV upload. Requests are authenticated with your current JWT token.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveMode("json")}
              className={`rounded-full px-4 py-2 text-xs font-black uppercase ${
                activeMode === "json" ? "bg-brandOrange text-black" : "border border-white/20 bg-white/10 text-white"
              }`}
            >
              JSON Batch
            </button>
            <button
              type="button"
              onClick={() => setActiveMode("csv")}
              className={`rounded-full px-4 py-2 text-xs font-black uppercase ${
                activeMode === "csv" ? "bg-brandOrange text-black" : "border border-white/20 bg-white/10 text-white"
              }`}
            >
              CSV Upload
            </button>
          </div>

          {activeMode === "json" ? (
            <div className="mt-4 space-y-3">
              <label htmlFor="bulk-json" className="block text-xs font-black uppercase tracking-wide text-white/80">
                JSON Links Payload
              </label>
              <textarea
                id="bulk-json"
                value={jsonInput}
                onChange={(event) => setJsonInput(event.target.value)}
                rows={12}
                className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
              />
              <button
                type="button"
                onClick={submitJsonBatch}
                disabled={loading}
                className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-xs font-black uppercase text-black disabled:opacity-60"
              >
                {loading ? "Processing..." : "Create Bulk Links"}
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <label htmlFor="bulk-csv" className="block text-xs font-black uppercase tracking-wide text-white/80">
                CSV File
              </label>
              <input
                id="bulk-csv"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setCsvFile(event.target.files?.[0] || null)}
                className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-xs font-semibold text-white file:mr-4 file:rounded-full file:border-0 file:bg-brandOrange file:px-4 file:py-2 file:text-xs file:font-black file:uppercase file:text-black"
              />
              <p className="text-xs text-white/70">
                Required column: <span className="font-black text-white">original_url</span>. Optional:
                {" "}
                <span className="font-black text-white">custom_alias</span>,
                {" "}
                <span className="font-black text-white">expiry_date</span>.
              </p>
              <button
                type="button"
                onClick={submitCsvBatch}
                disabled={loading}
                className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-xs font-black uppercase text-black disabled:opacity-60"
              >
                {loading ? "Uploading..." : "Upload CSV"}
              </button>
            </div>
          )}

          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
        </div>

        {result ? (
          <div className="rounded-xl border border-white/10 bg-white/5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-black uppercase">Batch Results</h3>
              <div className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-black uppercase">
                Batch ID: {result.batch_id}
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                <p className="text-xs uppercase text-white/70">Created</p>
                <p className="mt-1 text-2xl font-black">{result.created?.length || 0}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                <p className="text-xs uppercase text-white/70">Failed</p>
                <p className="mt-1 text-2xl font-black">{result.failed?.length || 0}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                <p className="text-xs uppercase text-white/70">Total</p>
                <p className="mt-1 text-2xl font-black">{rows.length}</p>
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/20">
                    <th className="px-2 py-2">Original URL</th>
                    <th className="px-2 py-2">Short URL</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Error</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`${row.original_url}-${index}`} className="border-b border-white/10">
                      <td className="max-w-sm truncate px-2 py-2">{row.original_url}</td>
                      <td className="max-w-sm truncate px-2 py-2">{row.short_url}</td>
                      <td className="px-2 py-2">
                        <span className={row.status === "Success" ? "text-green-300" : "text-red-300"}>
                          {row.status}
                        </span>
                      </td>
                      <td className="max-w-sm truncate px-2 py-2">{row.error || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );

  return (
    <PageTemplate
      title="Bulk Link Creation"
      description="Create and import large batches of links through authenticated JSON and CSV workflows."
      features={features}
      customSection={customSection}
    />
  );
}
