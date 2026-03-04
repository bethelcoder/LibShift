"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface AdminInfo { id: string; email: string; orgName: string; }
interface Roster { _id: string; month: number; year: number; status: string; currentRound: number; }

function AdminNav({ email, onLogout }: { email: string; onLogout: () => void }) {
    return (
        <nav className="nav">
            <span className="nav-brand">📅 ShiftFair</span>
            <div className="nav-links">
                <Link href="/admin">Dashboard</Link>
                <Link href="/admin/rosters">Rosters</Link>
                <Link href="/admin/assistants">Assistants</Link>
                <span style={{ color: "var(--text-muted)", fontSize: 14 }}>{email}</span>
                <button onClick={onLogout} className="btn btn-secondary" style={{ padding: "6px 14px", fontSize: 13 }}>Logout</button>
            </div>
        </nav>
    );
}

export default function AdminDashboard() {
    const router = useRouter();
    const [admin, setAdmin] = useState<AdminInfo | null>(null);
    const [rosters, setRosters] = useState<Roster[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("/api/auth/me")
            .then((r) => r.json())
            .then((d) => {
                if (d.error) { router.push("/admin/login"); return; }
                setAdmin(d.admin);
                return fetch("/api/rosters").then((r) => r.json());
            })
            .then((d) => { if (d) setRosters(d.rosters ?? []); })
            .finally(() => setLoading(false));
    }, [router]);

    async function logout() {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/admin/login");
    }

    if (loading) return <main style={{ padding: 40 }}>Loading…</main>;

    const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    return (
        <>
            <AdminNav email={admin?.email ?? ""} onLogout={logout} />
            <div className="page-container">
                <div className="page-header">
                    <div>
                        <h1 className="page-title">Dashboard</h1>
                        <p className="page-subtitle">{admin?.orgName}</p>
                    </div>
                    <Link href="/admin/rosters/new" className="btn btn-primary">+ New Roster</Link>
                </div>

                <div className="grid-3" style={{ marginBottom: 28 }}>
                    <div className="stat-card">
                        <div className="stat-value">{rosters.length}</div>
                        <div className="stat-label">Total Rosters</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{rosters.filter((r) => r.status === "booking").length}</div>
                        <div className="stat-label">Active Booking</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{rosters.filter((r) => r.status === "locked").length}</div>
                        <div className="stat-label">Locked</div>
                    </div>
                </div>

                <div className="card">
                    <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Recent Rosters</h2>
                    {rosters.length === 0 ? (
                        <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                            No rosters yet. <Link href="/admin/rosters/new">Create one</Link>.
                        </div>
                    ) : (
                        <table>
                            <thead>
                                <tr><th>Period</th><th>Status</th><th>Round</th><th>Actions</th></tr>
                            </thead>
                            <tbody>
                                {rosters.map((r) => (
                                    <tr key={r._id}>
                                        <td style={{ fontWeight: 600 }}>{MONTH_NAMES[r.month - 1]} {r.year}</td>
                                        <td><StatusBadge status={r.status} /></td>
                                        <td>Round {r.currentRound}</td>
                                        <td><Link href={`/admin/rosters/${r._id}`} className="btn btn-secondary" style={{ padding: "4px 12px", fontSize: 12 }}>Manage →</Link></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </>
    );
}

function StatusBadge({ status }: { status: string }) {
    const map: Record<string, string> = { draft: "badge-gray", booking: "badge-green", locked: "badge-blue" };
    return <span className={`badge ${map[status] ?? "badge-gray"}`}>{status}</span>;
}
