import { useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import PageTemplate from "../PageTemplate";

const features = [
  {
    title: "Instant Generation",
    description: "Generate scannable QR codes for every short link in one click.",
  },
  {
    title: "Campaign Ready",
    description: "Use QR codes across posters, packaging, events, and paid media.",
  },
  {
    title: "Brand Consistency",
    description: "Keep all QR destinations inside your LinkNest workflow for cleaner tracking.",
  },
];

function normalizeUrl(value) {
  if (!value) {
    return "";
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `https://${value}`;
}

export default function QrGeneratorPage() {
  const [url, setUrl] = useState("");
  const [qrValue, setQrValue] = useState("");
  const [error, setError] = useState("");

  const onGenerate = (event) => {
    event.preventDefault();
    setError("");

    const normalized = normalizeUrl(url.trim());
    if (!normalized) {
      setError("Enter a URL to generate your QR code.");
      return;
    }

    try {
      // eslint-disable-next-line no-new
      new URL(normalized);
      setQrValue(normalized);
    } catch {
      setError("Enter a valid URL (example: https://linknest.io).");
    }
  };

  const onDownloadPng = () => {
    const canvas = document.getElementById("platform-generated-qr");
    if (!(canvas instanceof HTMLCanvasElement)) {
      return;
    }

    const imageUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = "linknest-qr.png";
    link.click();
  };

  const onDownloadSvg = () => {
    const svgElement = document.getElementById("platform-generated-qr-svg");
    if (!(svgElement instanceof SVGSVGElement)) {
      return;
    }

    let svgMarkup = new XMLSerializer().serializeToString(svgElement);
    if (!svgMarkup.includes('xmlns="http://www.w3.org/2000/svg"')) {
      svgMarkup = svgMarkup.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = "linknest-qr.svg";
    link.click();
    URL.revokeObjectURL(blobUrl);
  };

  const qrSection = (
    <section className="bg-black px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/5 p-6">
          <h2 className="text-2xl font-black uppercase">Generate QR</h2>
          <p className="mt-2 text-sm font-semibold text-white/80">Paste any destination URL and create a QR code instantly.</p>
          <form onSubmit={onGenerate} className="mt-5 space-y-4">
            <label htmlFor="qr-url" className="block text-xs font-black uppercase tracking-wide text-white/80">
              Destination URL
            </label>
            <input
              id="qr-url"
              type="text"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://your-link.com"
              className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
            />
            <button
              type="submit"
              className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform duration-200 ease-in-out hover:-translate-y-0.5"
            >
              Generate QR
            </button>
          </form>
          {error ? <p className="mt-3 text-sm font-semibold text-red-300">{error}</p> : null}
        </div>

        <div className="flex min-h-72 items-center justify-center rounded-xl border border-white/10 bg-white/5 p-6">
          {qrValue ? (
            <div className="text-center">
              <div className="rounded-xl bg-white p-4 shadow-float">
                <QRCodeCanvas id="platform-generated-qr" value={qrValue} size={220} includeMargin />
                <div className="hidden">
                  <QRCodeSVG id="platform-generated-qr-svg" value={qrValue} size={220} includeMargin />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onDownloadPng}
                  className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-black uppercase text-white transition hover:bg-white/20"
                >
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={onDownloadSvg}
                  className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-black uppercase text-white transition hover:bg-white/20"
                >
                  Download SVG
                </button>
              </div>
            </div>
          ) : (
            <p className="text-center text-sm font-semibold text-white/70">Your QR code preview appears here.</p>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <PageTemplate
      title="QR Code Generator"
      description="Turn every LinkNest URL into a scannable QR code for offline and online campaigns."
      features={features}
      customSection={qrSection}
    />
  );
}
