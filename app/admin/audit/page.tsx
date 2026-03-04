"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

interface AuditEntry {
    _id: string; actorType: string; actorId?: string; action: string; meta: Record<string, unknown>; createdAt: string;
}

export default function AuditPage() {
    const [logs, setLogs] = useState<AuditEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [rosterId, setRosterId] = useState("");

    useEffect(() => {
        const url = rosterId ? `/api/audit?rosterId=${rosterId}` : "/api/audit";
        fetch(url).then((r) => r.json()).then((d) => {
            setLogs(d.logs ?? []);
            setLoading(false);
        });
    }, [rosterId]);

    if (loading) return <main style={{ padding: 40 }}>Loading…</main>;

    return (
        <main style={{ padding: 32 }}>
            <div style={{ maxWidth: 900, margin: "0 auto" }}>
                <Link href="/admin" style={{ color: "var(--text-muted)", fontSize: 14 }}>← Dashboard</Link>
                <div className="page-header" style={{ marginTop: 16 }}>
                    <h1 className="page-title">Audit Log</h1>
                </div>
                <div className="card">
                    {logs.length === 0 ? (
                        <p style={{ color: "var(--text-muted)" }}>No logs yet.</p>
                    ) : (
                        <table>
                            <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
                            <tbody>
                                {logs.map((l) => (
                                    <tr key={l._id}>
                                        <td style={{ fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>{new Date(l.createdAt).toLocaleString()}</td>
                                        <td><span className={`badge ${l.actorType === "ADMIN" ? "badge-blue" : l.actorType === "SYSTEM" ? "badge-purple" : "badge-green"}`}>{l.actorType}</span></td>
                                        <td style={{ fontWeight: 500, fontSize: 13 }}>{l.action}</td>
                                        <td style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis" }}>{JSON.stringify(l.meta)}</td>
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
