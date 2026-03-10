import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { adminApi } from "../services/adminApi";

// ── Utility ──────────────────────────────────────────────────────────────────
function useAuth() {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    return { token, role };
}

function StatCard({ label, value, accent }) {
    return (
        <div
            className="rounded-2xl border p-5 flex flex-col gap-1"
            style={{ borderColor: "var(--border)", background: "var(--bg-card)" }}
        >
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                {label}
            </span>
            <span className="text-4xl font-black" style={{ color: accent || "var(--text-main)" }}>
                {value ?? "—"}
            </span>
        </div>
    );
}

function Badge({ status }) {
    const map = {
        active: { bg: "#166534", color: "#bbf7d0", label: "Active" },
        disabled: { bg: "#7c2d12", color: "#fed7aa", label: "Disabled" },
        deleted: { bg: "#1e1b4b", color: "#c7d2fe", label: "Deleted" },
    };
    const s = map[status] || map.active;
    return (
        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold" style={{ background: s.bg, color: s.color }}>
            {s.label}
        </span>
    );
}

function SectionHeader({ children }) {
    return (
        <h2 className="text-lg font-black tracking-tight mt-10 mb-4" style={{ color: "var(--text-main)" }}>
            {children}
        </h2>
    );
}

// ── Overview ──────────────────────────────────────────────────────────────────
function OverviewSection() {
    const [data, setData] = useState(null);
    const [err, setErr] = useState("");

    useEffect(() => {
        adminApi.getOverview().then(setData).catch((e) => setErr(e.message));
    }, []);

    if (err) return <p className="text-red-400 text-sm">{err}</p>;
    if (!data) return <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading…</p>;

    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <StatCard label="Total Users" value={data.total_users} accent="#f97316" />
            <StatCard label="Total Links" value={data.total_links} />
            <StatCard label="Total Clicks" value={data.total_clicks} />
            <StatCard label="Active Links" value={data.active_links} accent="#22c55e" />
            <StatCard label="Disabled" value={data.disabled_links} accent="#f59e0b" />
            <StatCard label="Deleted" value={data.deleted_links} accent="#6366f1" />
            <StatCard label="Blacklisted Domains" value={data.blacklisted_domains} accent="#ef4444" />
        </div>
    );
}

// ── Users ─────────────────────────────────────────────────────────────────────
function UsersSection() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");
    const [roleBusy, setRoleBusy] = useState({});

    useEffect(() => {
        adminApi.getUsers().then(setUsers).catch((e) => setErr(e.message)).finally(() => setLoading(false));
    }, []);

    const changeRole = async (userId, role) => {
        setRoleBusy((p) => ({ ...p, [userId]: true }));
        try {
            const updated = await adminApi.updateRole(userId, role);
            setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: updated.role } : u)));
        } catch (e) {
            alert(e.message);
        } finally {
            setRoleBusy((p) => ({ ...p, [userId]: false }));
        }
    };

    if (loading) return <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading…</p>;
    if (err) return <p className="text-red-400 text-sm">{err}</p>;

    return (
        <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "var(--bg-card-2)" }}>
                        <th className="px-4 py-3 text-left">Email</th>
                        <th className="px-4 py-3 text-left">Username</th>
                        <th className="px-4 py-3 text-left">Plan</th>
                        <th className="px-4 py-3 text-left">Links</th>
                        <th className="px-4 py-3 text-left">Role</th>
                    </tr>
                </thead>
                <tbody>
                    {users.map((u) => (
                        <tr key={u.id} className="border-b transition-colors hover:opacity-80" style={{ borderColor: "var(--border)", color: "var(--text-main)", background: "var(--bg-card)" }}>
                            <td className="px-4 py-3 font-medium">{u.email}</td>
                            <td className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)" }}>{u.username || "—"}</td>
                            <td className="px-4 py-3 text-xs">{u.plan || "—"}</td>
                            <td className="px-4 py-3">{u.total_links}</td>
                            <td className="px-4 py-3">
                                <select
                                    value={u.role}
                                    disabled={roleBusy[u.id]}
                                    onChange={(e) => changeRole(u.id, e.target.value)}
                                    className="rounded-lg px-2 py-1 text-xs font-bold border appearance-none cursor-pointer"
                                    style={{ background: "var(--bg-card-2)", color: "var(--text-main)", borderColor: "var(--border)" }}
                                >
                                    {["free", "pro", "admin"].map((r) => (
                                        <option key={r} value={r}>{r}</option>
                                    ))}
                                </select>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ── Links ─────────────────────────────────────────────────────────────────────
function LinksSection() {
    const [links, setLinks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("");
    const [busy, setBusy] = useState({});

    const fetchLinks = (params = {}) => {
        setLoading(true);
        adminApi.getLinks(params).then(setLinks).catch((e) => setErr(e.message)).finally(() => setLoading(false));
    };

    useEffect(() => { fetchLinks(); }, []);

    const applyFilter = () => {
        const p = {};
        if (search) p.search = search;
        if (filter) p.status = filter;
        fetchLinks(p);
    };

    const act = async (fn, code) => {
        setBusy((p) => ({ ...p, [code]: true }));
        try {
            await fn(code);
            applyFilter();
        } catch (e) {
            alert(e.message);
        } finally {
            setBusy((p) => ({ ...p, [code]: false }));
        }
    };

    const getLinkStatus = (l) => {
        if (l.is_deleted) return "deleted";
        if (!l.is_active) return "disabled";
        return "active";
    };

    if (err) return <p className="text-red-400 text-sm">{err}</p>;

    return (
        <>
            <div className="flex flex-wrap gap-3 mb-4">
                <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search short code…"
                    className="flex-1 min-w-[180px] rounded-xl border px-3 py-2 text-sm outline-none"
                    style={{ background: "var(--bg-card)", borderColor: "var(--border)", color: "var(--text-main)" }}
                    onKeyDown={(e) => e.key === "Enter" && applyFilter()}
                />
                <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="rounded-xl border px-3 py-2 text-sm"
                    style={{ background: "var(--bg-card)", borderColor: "var(--border)", color: "var(--text-main)" }}
                >
                    <option value="">All</option>
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                    <option value="deleted">Deleted</option>
                </select>
                <button onClick={applyFilter} className="rounded-xl bg-brandOrange px-4 py-2 text-sm font-bold text-white hover:opacity-80 transition-opacity">
                    Filter
                </button>
            </div>

            {loading ? (
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading…</p>
            ) : (
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "var(--bg-card-2)" }}>
                                <th className="px-4 py-3 text-left">Code</th>
                                <th className="px-4 py-3 text-left">URL</th>
                                <th className="px-4 py-3 text-left">Owner</th>
                                <th className="px-4 py-3 text-left">Clicks</th>
                                <th className="px-4 py-3 text-left">Status</th>
                                <th className="px-4 py-3 text-left">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {links.map((l) => {
                                const s = getLinkStatus(l);
                                const b = busy[l.short_code];
                                return (
                                    <tr key={l.id} className="border-b hover:opacity-80" style={{ borderColor: "var(--border)", color: "var(--text-main)", background: "var(--bg-card)" }}>
                                        <td className="px-4 py-3 font-mono font-bold">{l.short_code}</td>
                                        <td className="px-4 py-3 max-w-[180px] truncate text-xs" style={{ color: "var(--text-muted)" }} title={l.original_url}>
                                            {l.original_url}
                                        </td>
                                        <td className="px-4 py-3 text-xs">{l.owner_email}</td>
                                        <td className="px-4 py-3">{l.click_count}</td>
                                        <td className="px-4 py-3"><Badge status={s} /></td>
                                        <td className="px-4 py-3">
                                            <div className="flex gap-1 flex-wrap">
                                                {!l.is_deleted && l.is_active && (
                                                    <Btn color="#f59e0b" disabled={b} onClick={() => act(adminApi.disableLink, l.short_code)}>Disable</Btn>
                                                )}
                                                {!l.is_deleted && !l.is_active && (
                                                    <Btn color="#22c55e" disabled={b} onClick={() => act(adminApi.enableLink, l.short_code)}>Enable</Btn>
                                                )}
                                                {!l.is_deleted && (
                                                    <Btn color="#6366f1" disabled={b} onClick={() => act(adminApi.softDeleteLink, l.short_code)}>Soft Del</Btn>
                                                )}
                                                <Btn color="#ef4444" disabled={b} onClick={() => {
                                                    if (window.confirm(`Permanently delete ${l.short_code}? This cannot be undone.`))
                                                        act(adminApi.hardDeleteLink, l.short_code);
                                                }}>Hard Del</Btn>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {links.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-4 py-6 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                                        No links found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
}

function Btn({ color, onClick, disabled, children }) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className="px-2 py-1 rounded-lg text-xs font-bold text-white transition-opacity hover:opacity-80 disabled:opacity-40"
            style={{ background: color }}
        >
            {children}
        </button>
    );
}

// ── Domain Blacklist ──────────────────────────────────────────────────────────
function BlacklistSection() {
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");
    const [domain, setDomain] = useState("");
    const [reason, setReason] = useState("");
    const [adding, setAdding] = useState(false);
    const [delBusy, setDelBusy] = useState({});

    const load = () => {
        setLoading(true);
        adminApi.getBlacklist().then(setList).catch((e) => setErr(e.message)).finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const add = async (e) => {
        e.preventDefault();
        if (!domain.trim()) return;
        setAdding(true);
        try {
            await adminApi.addToBlacklist(domain.trim(), reason.trim() || undefined);
            setDomain("");
            setReason("");
            load();
        } catch (e) {
            alert(e.message);
        } finally {
            setAdding(false);
        }
    };

    const remove = async (d) => {
        setDelBusy((p) => ({ ...p, [d]: true }));
        try {
            await adminApi.removeFromBlacklist(d);
            setList((prev) => prev.filter((e) => e.domain !== d));
        } catch (e) {
            alert(e.message);
        } finally {
            setDelBusy((p) => ({ ...p, [d]: false }));
        }
    };

    return (
        <>
            <form onSubmit={add} className="flex flex-wrap gap-3 mb-4">
                <input
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="Domain (e.g. spam.com)"
                    className="flex-1 min-w-[180px] rounded-xl border px-3 py-2 text-sm outline-none"
                    style={{ background: "var(--bg-card)", borderColor: "var(--border)", color: "var(--text-main)" }}
                    required
                />
                <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason (optional)"
                    className="flex-1 min-w-[180px] rounded-xl border px-3 py-2 text-sm outline-none"
                    style={{ background: "var(--bg-card)", borderColor: "var(--border)", color: "var(--text-main)" }}
                />
                <button
                    type="submit"
                    disabled={adding}
                    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:opacity-80 disabled:opacity-50 transition-opacity"
                >
                    {adding ? "Adding…" : "Add to Blacklist"}
                </button>
            </form>

            {err && <p className="text-red-400 text-sm mb-3">{err}</p>}

            {loading ? (
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading…</p>
            ) : (
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "var(--bg-card-2)" }}>
                                <th className="px-4 py-3 text-left">Domain</th>
                                <th className="px-4 py-3 text-left">Reason</th>
                                <th className="px-4 py-3 text-left">Added</th>
                                <th className="px-4 py-3 text-left">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {list.map((e) => (
                                <tr key={e.id} className="border-b hover:opacity-80" style={{ borderColor: "var(--border)", color: "var(--text-main)", background: "var(--bg-card)" }}>
                                    <td className="px-4 py-3 font-mono font-bold">{e.domain}</td>
                                    <td className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)" }}>{e.reason || "—"}</td>
                                    <td className="px-4 py-3 text-xs">{new Date(e.created_at).toLocaleDateString()}</td>
                                    <td className="px-4 py-3">
                                        <Btn color="#ef4444" disabled={delBusy[e.domain]} onClick={() => remove(e.domain)}>Remove</Btn>
                                    </td>
                                </tr>
                            ))}
                            {list.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="px-4 py-6 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                                        No blacklisted domains.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminPage() {
    const { role } = useAuth();

    if (role !== "admin") {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8" style={{ background: "var(--bg)", color: "var(--text-main)" }}>
            <div className="mx-auto max-w-7xl">
                {/* Header subnav */}
                <div className="mb-6 flex flex-wrap gap-6 border-b border-white/10 pb-4 text-sm font-black uppercase">
                    <Link to="/dashboard" className="text-white/50 hover:text-white transition pb-1">Overview & Links</Link>
                    <Link to="/bio-editor" className="text-white/50 hover:text-white transition pb-1">Link in Bio</Link>
                    <span className="text-brandOrange border-b-2 border-brandOrange pb-1">Admin Tools</span>
                </div>

                {/* Header */}
                <div className="mb-8">
                    <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-bold text-red-400 mb-3">
                        🔐 Admin Only
                    </div>
                    <h1 className="text-4xl font-black tracking-tight" style={{ color: "var(--text-main)" }}>
                        Admin Dashboard
                    </h1>
                    <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
                        System overview, user management, link controls, and domain blacklist.
                    </p>
                </div>

                {/* Overview */}
                <SectionHeader>📊 System Overview</SectionHeader>
                <OverviewSection />

                {/* Users */}
                <SectionHeader>👥 User Management</SectionHeader>
                <UsersSection />

                {/* Links */}
                <SectionHeader>🔗 Link Management</SectionHeader>
                <LinksSection />

                {/* Blacklist */}
                <SectionHeader>🚫 Domain Blacklist</SectionHeader>
                <BlacklistSection />
            </div>
        </div>
    );
}
