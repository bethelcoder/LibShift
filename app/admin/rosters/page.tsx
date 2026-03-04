"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Roster { _id: string; month: number; year: number; status: string; }
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function RostersListPage() {
    const router = useRouter();
    const [rosters, setRosters] = useState<Roster[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("/api/auth/me").then((r) => r.json()).then((d) => {
            if (d.error) { router.push("/admin/login"); return; }
            return fetch("/api/rosters").then((r) => r.json());
        }).then((d) => { if (d) setRosters(d.rosters ?? []); }).finally(() => setLoading(false));
    }, [router]);

    if (loading) return <main style={{ padding: 40 }}>Loading…</main>;

    return (
        <main style={{ padding: 32 }}>
            <div style={{ maxWidth: 800, margin: "0 auto" }}>
                <Link href="/admin" style={{ color: "var(--text-muted)", fontSize: 14 }}>← Dashboard</Link>
                <div className="page-header" style={{ marginTop: 16 }}>
                    <h1 className="page-title">Rosters</h1>
                    <Link href="/admin/rosters/new" className="btn btn-primary">+ New Roster</Link>
                </div>
                <div className="card">
                    {rosters.length === 0 ? (
                        <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)" }}>
                            No rosters yet. <Link href="/admin/rosters/new">Create your first roster</Link>.
                        </div>
                    ) : (
                        <table>
                            <thead><tr><th>Period</th><th>Status</th><th>Round</th><th>Actions</th></tr></thead>
                            <tbody>
                                {rosters.map((r) => (
                                    <tr key={r._id}>
                                        <td style={{ fontWeight: 600 }}>{MONTHS[r.month - 1]} {r.year}</td>
                                        <td><span className={`badge ${r.status === "booking" ? "badge-green" : r.status === "locked" ? "badge-blue" : "badge-gray"}`}>{r.status}</span></td>
                                        <td>Round {(r as { currentRound?: number }).currentRound ?? 1}</td>
                                        <td><Link href={`/admin/rosters/${r._id}`} className="btn btn-secondary" style={{ padding: "4px 12px", fontSize: 12 }}>Manage →</Link></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </main>
    );
}
