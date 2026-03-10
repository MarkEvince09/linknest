import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Spinner from "../components/Spinner";
import { API_BASE_URL, resolveShortCode } from "../services/api";

export default function RedirectHandlerPage() {
  const { shortcode } = useParams();
  const [state, setState] = useState({ status: "loading", message: "Resolving link...", payload: null });

  useEffect(() => {
    let mounted = true;

    const execute = async () => {
      if (!shortcode) {
        if (mounted) {
          setState({ status: "error", message: "Invalid short code", payload: null });
        }
        return;
      }

      try {
        const result = await resolveShortCode(shortcode);
        if (!mounted) {
          return;
        }

        if (result.kind === "redirect" || result.kind === "direct") {
          window.location.assign(result.url || `${API_BASE_URL}/${shortcode}`);
          return;
        }

        if (result.kind === "not_found") {
          setState({ status: "not_found", message: result.message, payload: null });
          return;
        }

        setState({ status: "error", message: result.message || "Unable to resolve link", payload: null });
      } catch (error) {
        if (mounted) {
          setState({ status: "error", message: error.message || "Unable to resolve link", payload: null });
        }
      }
    };

    execute();
    return () => {
      mounted = false;
    };
  }, [shortcode]);

  if (state.status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black px-4">
        <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-6 py-4 text-sm uppercase tracking-wide">
          <Spinner />
          {state.message}
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4">
      <section className="max-w-md rounded-xl border border-white/10 bg-white/5 p-8 text-center">
        <h1 className="text-3xl font-black uppercase">Link Not Found</h1>
        <p className="mt-3 text-sm text-white/80">{state.message}</p>
        <Link to="/" className="mt-6 inline-block rounded-full border border-white/70 px-5 py-2 text-xs font-bold uppercase transition hover:bg-white hover:text-black">
          Go Home
        </Link>
      </section>
    </main>
  );
}
