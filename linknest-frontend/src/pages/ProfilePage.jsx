import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import Spinner from "../components/Spinner";
import { getProfile } from "../services/api";

function fallbackProfile(username) {
  return {
    username,
    display_name: username,
    bio: "This profile is temporarily unavailable from API. Showing fallback links.",
    links: [
      { id: "1", title: "Portfolio", url: "https://example.com" },
      { id: "2", title: "GitHub", url: "https://github.com" },
      { id: "3", title: "Contact", url: "mailto:hello@example.com" },
    ],
  };
}

export default function ProfilePage() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  const resolvedUsername = useMemo(() => username || "unknown", [username]);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);
      try {
        const payload = await getProfile(resolvedUsername);
        if (mounted) {
          setProfile(payload);
          setUsingFallback(false);
        }
      } catch {
        if (mounted) {
          setProfile(fallbackProfile(resolvedUsername));
          setUsingFallback(true);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [resolvedUsername]);

  if (loading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <main className="bg-black px-4 py-12 sm:px-6 lg:px-8">
      <section className="mx-auto max-w-3xl rounded-xl border border-white/10 bg-white/5 p-6 sm:p-8">
        <h1 className="text-3xl font-black uppercase">@{profile.username || resolvedUsername}</h1>
        <p className="mt-2 text-sm text-white/80">{profile.bio || "No bio provided"}</p>
        {usingFallback ? (
          <p className="mt-3 rounded border border-yellow-400/30 bg-yellow-500/10 px-3 py-2 text-xs text-yellow-200">
            Using fallback profile data because `/profile/{resolvedUsername}` failed.
          </p>
        ) : null}

        <div className="mt-8 grid gap-3">
          {(profile.links || []).map((item, idx) => (
            <a
              key={item.id || `${item.url}-${idx}`}
              href={item.url || item.original_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white hover:text-black"
            >
              {item.title || item.short_code || item.url}
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
