import { useEffect, useState } from "react";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import Spinner from "../components/Spinner";
import { Link } from "react-router-dom";
import {
    createBioProfile,
    getMyBioProfile,
    updateBioProfile,
    addBioLink,
    updateBioLink,
    removeBioLink
} from "../services/bioApi";

export default function BioProfileEditorPage() {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        username: "",
        display_name: "",
        bio_description: "",
        theme: "#111827",
        profile_image_url: ""
    });

    const [linkForm, setLinkForm] = useState({
        title: "",
        original_url: "",
        position_order: 0
    });

    const loadProfile = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await getMyBioProfile();
            setProfile(data);
            setForm({
                username: data.username || "",
                display_name: data.display_name || "",
                bio_description: data.bio_description || "",
                theme: data.theme || "#111827",
                profile_image_url: data.profile_image_url || ""
            });
        } catch (err) {
            if (err?.response?.status !== 404) {
                setError(err.message || "Unable to fetch bio profile");
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    const onSaveProfile = async (e) => {
        e.preventDefault();
        setError("");
        try {
            if (!profile) {
                const data = await createBioProfile(form);
                setProfile(data);
            } else {
                const payload = {
                    display_name: form.display_name,
                    bio_description: form.bio_description,
                    theme: form.theme,
                    profile_image_url: form.profile_image_url
                };
                const data = await updateBioProfile(payload);
                setProfile(data);
            }
        } catch (err) {
            setError(err.message || "Unable to save profile");
        }
    };

    const onAddLink = async (e) => {
        e.preventDefault();
        if (!profile) return;
        setError("");
        try {
            await addBioLink(linkForm);
            setLinkForm({ title: "", original_url: "", position_order: 0 });
            loadProfile();
        } catch (err) {
            setError(err.message || "Unable to add link");
        }
    };

    const onRemoveLink = async (linkId) => {
        setError("");
        try {
            await removeBioLink(linkId);
            loadProfile();
        } catch (err) {
            setError(err.message || "Unable to remove link");
        }
    };

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-black">
                <Spinner />
            </main>
        );
    }

    return (
        <main className="bg-black px-4 py-8 sm:px-6 lg:px-8 min-h-screen text-white">
            <section className="mx-auto max-w-4xl space-y-8">
                <div className="rounded-xl border border-white/10 bg-white/5 p-6">
                    <div className="mb-6 flex flex-wrap gap-6 border-b border-white/10 pb-4 text-sm font-black uppercase">
                        <Link to="/dashboard" className="text-white/50 hover:text-white transition pb-1">Overview & Links</Link>
                        <span className="text-brandOrange border-b-2 border-brandOrange pb-1">Link in Bio</span>
                        <Link to="/admin" className="text-white/50 hover:text-white transition pb-1">Admin Tools</Link>
                    </div>
                    <h1 className="text-3xl font-black uppercase">Link in Bio Editor</h1>
                    <p className="mt-2 text-sm text-white/80">Customize your public bio profile and manage your links.</p>
                    {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
                </div>

                <div className="grid gap-8 md:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-white/5 p-6">
                        <h2 className="text-xl font-black uppercase mb-4">{profile ? "Update Profile" : "Create Profile"}</h2>
                        <form onSubmit={onSaveProfile} className="space-y-4">
                            <Input
                                id="profile-username"
                                label="Public Username"
                                value={form.username}
                                onChange={(e) => setForm((c) => ({ ...c, username: e.target.value.toLowerCase() }))}
                                disabled={!!profile}
                                required
                            />
                            <Input
                                id="profile-display"
                                label="Display Name"
                                value={form.display_name}
                                onChange={(e) => setForm((c) => ({ ...c, display_name: e.target.value }))}
                            />
                            <Input
                                id="profile-desc"
                                label="Bio Description"
                                value={form.bio_description}
                                onChange={(e) => setForm((c) => ({ ...c, bio_description: e.target.value }))}
                            />
                            <Input
                                id="profile-theme"
                                label="Background Color (Theme)"
                                value={form.theme}
                                onChange={(e) => setForm((c) => ({ ...c, theme: e.target.value }))}
                            />
                            <Input
                                id="profile-img"
                                label="Profile Image URL"
                                value={form.profile_image_url}
                                onChange={(e) => setForm((c) => ({ ...c, profile_image_url: e.target.value }))}
                            />
                            <Button type="submit" className="w-full">
                                {profile ? "Save Changes" : "Create Bio Profile"}
                            </Button>
                        </form>
                    </div>

                    <div className="space-y-8">
                        {profile && (
                            <div className="rounded-xl border border-white/10 bg-white/5 p-6 space-y-6">
                                <div>
                                    <h2 className="text-xl font-black uppercase">Public Link</h2>
                                    <Link to={`/bio/${profile.username}`} target="_blank" className="text-blue-300 text-sm mt-2 block hover:underline">
                                        View My Bio Page → /bio/{profile.username}
                                    </Link>
                                </div>

                                <div>
                                    <h2 className="text-xl font-black uppercase mb-4">Add New Link</h2>
                                    <form onSubmit={onAddLink} className="space-y-3">
                                        <Input id="link-title" label="Link Title" required value={linkForm.title} onChange={(e) => setLinkForm(c => ({ ...c, title: e.target.value }))} />
                                        <Input id="link-url" label="Target URL" type="url" required value={linkForm.original_url} onChange={(e) => setLinkForm(c => ({ ...c, original_url: e.target.value }))} />
                                        <Input id="link-order" label="Order (0 for top)" type="number" required value={linkForm.position_order} onChange={(e) => setLinkForm(c => ({ ...c, position_order: Number(e.target.value) }))} />
                                        <Button type="submit" className="w-full">Add Link</Button>
                                    </form>
                                </div>
                            </div>
                        )}

                        {profile?.links?.length > 0 && (
                            <div className="rounded-xl border border-white/10 bg-white/5 p-6">
                                <h2 className="text-xl font-black uppercase mb-4">My Links</h2>
                                <div className="space-y-3">
                                    {profile.links.sort((a, b) => a.position_order - b.position_order).map((link) => (
                                        <div key={link.id} className="p-3 bg-black/40 border border-white/10 rounded flex justify-between items-center group">
                                            <div className="min-w-0 pr-4">
                                                <p className="font-bold text-sm truncate">{link.title}</p>
                                                <p className="text-xs text-white/60 truncate">{link.original_url}</p>
                                                <p className="text-[10px] text-white/40 mt-1">Order: {link.position_order} • Clicks: {link.click_count}</p>
                                            </div>
                                            <Button variant="ghost" className="px-2 py-1 text-[10px] text-red-300 hover:bg-red-900/40" onClick={() => onRemoveLink(link.id)}>
                                                Remove
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </main>
    );
}
