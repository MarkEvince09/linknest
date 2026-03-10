import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { getPublicBioProfile } from "../services/bioApi";
import Spinner from "../components/Spinner";

export default function PublicBioPage() {
    const { username } = useParams();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const safeUsername = useMemo(() => username || "unknown", [username]);

    useEffect(() => {
        let mounted = true;
        const fetchProfile = async () => {
            setLoading(true);
            try {
                const data = await getPublicBioProfile(safeUsername);
                if (mounted) {
                    setProfile(data);
                    setError("");
                }
            } catch (err) {
                if (mounted) {
                    setError("Profile not found or is unavailable.");
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        fetchProfile();
        return () => {
            mounted = false;
        };
    }, [safeUsername]);

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-black">
                <Spinner />
            </main>
        );
    }

    if (error || !profile) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-black px-4 text-center">
                <section className="max-w-md rounded-xl border border-white/10 bg-white/5 p-8">
                    <h1 className="text-3xl font-black uppercase text-white">Bio Not Found</h1>
                    <p className="mt-4 text-sm text-white/70">{error}</p>
                    <Link to="/" className="mt-6 inline-block rounded-full border border-white/70 px-6 py-2 text-xs font-bold uppercase text-white transition hover:bg-white hover:text-black">Return Home</Link>
                </section>
            </main>
        );
    }

    const sortedLinks = (profile.links || []).sort((a, b) => a.position_order - b.position_order);

    return (
        <main
            className="min-h-screen px-4 py-16 flex items-start justify-center"
            style={{ backgroundColor: profile.theme || "#111827" }}
        >
            <section className="w-full max-w-lg rounded-2xl bg-black/40 backdrop-blur-md p-8 border border-white/10 shadow-2xl flex flex-col items-center">

                {profile.profile_image_url ? (
                    <img
                        src={profile.profile_image_url}
                        alt={profile.display_name || profile.username}
                        className="h-24 w-24 rounded-full object-cover border-4 border-white/10 mb-4"
                    />
                ) : (
                    <div className="h-24 w-24 rounded-full bg-brandOrange text-black flex items-center justify-center text-3xl font-black border-4 border-black/20 mb-4">
                        {(profile.display_name || profile.username).charAt(0).toUpperCase()}
                    </div>
                )}

                <h1 className="text-2xl font-black uppercase text-white">
                    {profile.display_name || `@${profile.username}`}
                </h1>

                {profile.bio_description && (
                    <p className="mt-3 text-center text-sm font-medium text-white/80 max-w-sm">
                        {profile.bio_description}
                    </p>
                )}

                <div className="mt-8 w-full space-y-4">
                    {sortedLinks.length > 0 ? (
                        sortedLinks.map((link) => (
                            <a
                                key={link.id}
                                href={link.original_url}
                                target="_blank"
                                rel="noreferrer"
                                className="group relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white/5 px-6 py-4 transition-all hover:-translate-y-1 hover:border-white/40 hover:bg-white/10 hover:shadow-[0_4px_20px_-4px_rgba(255,255,255,0.1)]"
                            >
                                <span className="relative z-10 text-center text-sm font-black uppercase tracking-wide text-white transition-colors group-hover:text-brandOrange">
                                    {link.title}
                                </span>
                                <div className="absolute inset-0 z-0 bg-gradient-to-r from-white/0 via-white/[0.03] to-white/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                            </a>
                        ))
                    ) : (
                        <p className="text-center text-white/60 text-sm">No links available yet.</p>
                    )}
                </div>

                <div className="mt-12">
                    <Link to="/" className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 hover:text-white/80 transition-colors">
                        Powered by LinkNest
                    </Link>
                </div>
            </section>
        </main>
    );
}
