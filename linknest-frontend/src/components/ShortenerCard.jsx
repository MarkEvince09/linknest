import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import { createShortUrl, generateQr, getQrAnalytics, healthCheck } from "../services/api";
import Button from "./common/Button";
import Input from "./common/Input";
import Spinner from "./Spinner";
import useAuth from "../hooks/useAuth";

function normalizeUrl(url) {
  if (!url) {
    return url;
  }
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  return `https://${url}`;
}

export default function ShortenerCard() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState("link");

  const [originalUrl, setOriginalUrl] = useState("");
  const [customAlias, setCustomAlias] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [backend, setBackend] = useState({ ok: false, message: "Checking..." });
  const [linkResult, setLinkResult] = useState("");
  const [createdShortCode, setCreatedShortCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [linkError, setLinkError] = useState("");
  const [generatedQr, setGeneratedQr] = useState(null);
  const [generatedQrAnalytics, setGeneratedQrAnalytics] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);

  const [qrUrl, setQrUrl] = useState("");
  const [qrResult, setQrResult] = useState("");
  const [qrError, setQrError] = useState("");

  useEffect(() => {
    let mounted = true;

    const runHealthCheck = async () => {
      const status = await healthCheck();
      if (mounted) {
        setBackend(status);
      }
    };

    runHealthCheck();
    const interval = setInterval(runHealthCheck, 30000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const backendBadgeStyle = useMemo(() => {
    return backend.ok ? "bg-emerald-500/20 text-emerald-200" : "bg-red-500/20 text-red-200";
  }, [backend.ok]);

  const onCreateLink = async (event) => {
    event.preventDefault();
    setLinkError("");
    setLinkResult("");
    setCreatedShortCode("");
    setGeneratedQr(null);
    setGeneratedQrAnalytics(null);
    setCopied(false);

    if (!originalUrl.trim()) {
      setLinkError("Original URL is required");
      return;
    }
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }

    setLoading(true);

    try {
      const payload = {
        original_url: normalizeUrl(originalUrl.trim()),
      };

      if (customAlias.trim()) {
        payload.custom_alias = customAlias.trim();
      }
      if (expiryDate) {
        payload.expires_at = new Date(`${expiryDate}T23:59:59`).toISOString();
      }

      const response = await createShortUrl(payload);
      setLinkResult(response.short_url);
      setCreatedShortCode(response.short_code || "");
    } catch (submitError) {
      setLinkError(submitError.message || "Unable to shorten URL");
    } finally {
      setLoading(false);
    }
  };

  const onGenerateLinkQr = async () => {
    if (!createdShortCode) {
      setLinkError("Create a short link first");
      return;
    }

    setQrLoading(true);
    setLinkError("");
    try {
      const response = await generateQr(createdShortCode);
      setGeneratedQr(response);
      setGeneratedQrAnalytics(null);
    } catch (qrGenerateError) {
      setLinkError(qrGenerateError.message || "Unable to generate QR code");
    } finally {
      setQrLoading(false);
    }
  };

  const onLoadQrAnalytics = async () => {
    if (!generatedQr?.qr_id) {
      setLinkError("Generate a QR code first");
      return;
    }

    setQrLoading(true);
    setLinkError("");
    try {
      const response = await getQrAnalytics(generatedQr.qr_id);
      setGeneratedQrAnalytics(response);
    } catch (analyticsError) {
      setLinkError(analyticsError.message || "Unable to load QR analytics");
    } finally {
      setQrLoading(false);
    }
  };

  const onDownloadGeneratedQr = (format) => {
    if (!generatedQr?.qr_id) {
      return;
    }
    const url = format === "svg" ? generatedQr.download_svg_url : generatedQr.download_png_url;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const onCreateQr = (event) => {
    event.preventDefault();
    setQrError("");

    if (!qrUrl.trim()) {
      setQrError("URL is required to generate a QR code");
      return;
    }

    setQrResult(normalizeUrl(qrUrl.trim()));
  };

  const onCopy = async () => {
    if (!linkResult) {
      return;
    }

    await navigator.clipboard.writeText(linkResult);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const onDownloadQr = () => {
    const canvas = document.getElementById("generated-qr-code");
    if (!(canvas instanceof HTMLCanvasElement)) {
      return;
    }

    const imageUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = "linknest-qr.png";
    link.click();
  };

  return (
    <section className="bg-zinc-950 px-4 py-12 sm:px-6 lg:px-8 relative">
      <div className="mx-auto grid max-w-6xl gap-8 rounded-2xl border border-white/5 bg-zinc-900/40 backdrop-blur-xl shadow-2xl p-5 sm:p-8 lg:grid-cols-2 group hover:border-brandOrange/20 transition-colors duration-500">
        <div className="relative">
          <div className="mb-6 inline-flex rounded-lg border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setMode("link")}
              className={`rounded-md px-5 py-2 text-xs font-bold tracking-wide transition-all ${mode === "link" ? "bg-brandOrange text-zinc-950 shadow-glow scale-100" : "text-zinc-400 hover:text-white hover:bg-white/5 scale-95"
                }`}
            >
              Short Link
            </button>
            <button
              type="button"
              onClick={() => setMode("qr")}
              className={`rounded-md px-5 py-2 text-xs font-bold tracking-wide transition-all ${mode === "qr" ? "bg-brandOrange text-zinc-950 shadow-glow scale-100" : "text-zinc-400 hover:text-white hover:bg-white/5 scale-95"
                }`}
            >
              QR Code
            </button>
          </div>

          <div className="transition-all duration-300 relative">
            {mode === "link" ? (
              <div className="animate-fade-in-up">
                <h2 className="mb-5 text-2xl font-extrabold text-white">Create Short Link</h2>
                <form onSubmit={onCreateLink} className="space-y-5">
                  <Input
                    id="original-url"
                    label="Original URL"
                    placeholder="https://example.com"
                    value={originalUrl}
                    onChange={(event) => setOriginalUrl(event.target.value)}
                    required
                  />
                  <Input
                    id="custom-alias"
                    label="Custom Alias (Optional)"
                    placeholder="my-custom-link"
                    value={customAlias}
                    onChange={(event) => setCustomAlias(event.target.value)}
                  />
                  <Input
                    id="expiry-date"
                    label="Expiry Date (Optional)"
                    type="date"
                    value={expiryDate}
                    onChange={(event) => setExpiryDate(event.target.value)}
                  />
                  <Button type="submit" className="w-full mt-6 py-3 shadow-glow hover:shadow-orange-500/50" disabled={loading}>
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <Spinner size="sm" />
                        Creating...
                      </span>
                    ) : (
                      "Shorten URL"
                    )}
                  </Button>
                </form>
              </div>
            ) : (
              <div className="animate-fade-in-up">
                <h2 className="mb-5 text-2xl font-extrabold text-white">Create QR Code</h2>
                <form onSubmit={onCreateQr} className="space-y-5">
                  <Input
                    id="qr-url"
                    label="Destination URL"
                    placeholder="https://example.com"
                    value={qrUrl}
                    onChange={(event) => setQrUrl(event.target.value)}
                    required
                  />
                  <Button type="submit" className="w-full mt-2">
                    Generate QR
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 rounded-xl border border-white/5 bg-black/30 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-400">System Status</h3>
            <div className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${backendBadgeStyle} transition-colors duration-300`}>
              {backend.message}
            </div>
          </div>

          <div className="flex-1">
            <h3 className="text-sm font-semibold text-zinc-400 mb-3">{mode === "link" ? "Generated URL" : "Generated QR Code"}</h3>
            {mode === "link" ? (
              linkResult ? (
                <div className="rounded-xl border border-brandOrange/30 bg-brandOrange/5 p-4 animate-fade-in-up">
                  <p className="break-all text-base font-medium text-white select-all">{linkResult}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="outline" className="text-xs py-1" onClick={onCopy}>
                      {copied ? "Copied!" : "Copy"}
                    </Button>
                    <Button variant="outline" className="text-xs py-1" onClick={onGenerateLinkQr} disabled={qrLoading}>
                      {qrLoading ? "Working..." : "Get QR"}
                    </Button>
                    <Button variant="ghost" className="text-xs py-1" onClick={() => onDownloadGeneratedQr("png")} disabled={!generatedQr}>
                      PNG
                    </Button>
                    <Button variant="ghost" className="text-xs py-1" onClick={() => onDownloadGeneratedQr("svg")} disabled={!generatedQr}>
                      SVG
                    </Button>
                    <Button variant="ghost" className="text-xs py-1" onClick={onLoadQrAnalytics} disabled={!generatedQr || qrLoading}>
                      Stats
                    </Button>
                  </div>
                  {createdShortCode ? (
                    <Link
                      to={`/platform/analytics?shortCode=${encodeURIComponent(createdShortCode)}`}
                      className="mt-4 inline-block text-xs font-bold text-brandOrange hover:text-orange-400 transition-colors"
                    >
                      View Link Analytics &rarr;
                    </Link>
                  ) : null}

                  {generatedQr ? (
                    <div className="mt-5 rounded-lg border border-white/10 bg-white/5 p-4 flex justify-center animate-fade-in-up">
                      <img src={generatedQr.qr_image_url} alt={`QR ${createdShortCode}`} className="h-36 w-36 rounded bg-white p-1" />
                    </div>
                  ) : null}

                  {generatedQrAnalytics ? (
                    <div className="mt-5 rounded-lg border border-brandOrange/20 bg-brandOrange/10 p-4 text-xs tracking-wide text-white/90 animate-fade-in-up">
                      <p className="font-semibold mb-1">Total Scans: <span className="text-brandOrange">{generatedQrAnalytics.total_scans}</span></p>
                      <div className="flex gap-3 text-zinc-400">
                        <span>📱 {generatedQrAnalytics.device_breakdown.mobile}</span>
                        <span>💻 {generatedQrAnalytics.device_breakdown.desktop}</span>
                        <span>💊 {generatedQrAnalytics.device_breakdown.tablet}</span>
                        <span>❓ {generatedQrAnalytics.device_breakdown.unknown}</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="h-full min-h-[160px] flex items-center justify-center rounded-xl border border-dashed border-white/10">
                  <p className="text-sm text-zinc-600">Enter a URL to generate your shortened link.</p>
                </div>
              )
            ) : (
              qrResult ? (
                <div className="rounded-xl border border-brandOrange/30 bg-brandOrange/5 p-5 animate-fade-in-up flex flex-col items-center">
                  <div className="rounded-xl bg-white p-3 shadow-lg">
                    <QRCodeCanvas id="generated-qr-code" value={qrResult} size={200} includeMargin />
                  </div>
                  <p className="mt-4 break-all text-xs text-zinc-400 text-center">{qrResult}</p>
                  <Button variant="outline" className="mt-5 text-xs w-full" onClick={onDownloadQr}>
                    Download PNG
                  </Button>
                </div>
              ) : (
                <div className="h-full min-h-[160px] flex items-center justify-center rounded-xl border border-dashed border-white/10">
                  <p className="text-sm text-zinc-600">Enter a URL to generate a QR Code.</p>
                </div>
              )
            )}
          </div>

          {mode === "link" && linkError ? <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300 animate-fade-in-up">{linkError}</div> : null}
          {mode === "qr" && qrError ? <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300 animate-fade-in-up">{qrError}</div> : null}
        </div>
      </div>
    </section>
  );
}
