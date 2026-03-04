"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Roster {
    _id: string; month: number; year: number; status: string;
    currentRound: number; policy: { monthlyMaxHours: number; minimumGuaranteeHours: number; rounds: { round: number; capHours: number }[] };
    roundWindows: { round: number; opensAt: string; closesAt: string }[];
}

interface MonitorEntry { assistantId: string; name: string; hours: number; belowMinimum: boolean; }

export default function RosterDetailPage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const id = params.id;

    const [roster, setRoster] = useState<Roster | null>(null);
    const [slotCount, setSlotCount] = useState(0);
    const [monitor, setMonitor] = useState<{ distribution: MonitorEntry[]; totalClaims: number } | null>(null);
    const [loading, setLoading] = useState(true);
    const [msg, setMsg] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
    const [autoAssignResult, setAutoAssignResult] = useState<null | { assigned: { name: string; slotsAssigned: number; hoursAssigned: number }[]; errors: string[] }>(null);

    const load = useCallback(async () => {
        const [r1, r2] = await Promise.all([
            fetch(`/api/rosters/${id}`).then((r) => r.json()),
            fetch(`/api/rosters/${id}/monitor`).then((r) => r.json()),
        ]);
        if (r1.error) { router.push("/admin/login"); return; }
        setRoster(r1.roster);
        setSlotCount(r1.slotCount ?? 0);
        setMonitor({ distribution: r2.distribution ?? [], totalClaims: r2.totalClaims ?? 0 });
        setLoading(false);
    }, [id, router]);

    useEffect(() => { load(); }, [load]);

    async function patch(updates: Record<string, unknown>) {
        const r = await fetch(`/api/rosters/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updates),
        });
        const d = await r.json();
        if (!r.ok) { setMsg({ type: "error", text: d.error }); return; }
        await load();
    }

    async function runAutoAssign() {
        setMsg({ type: "info", text: "Running auto-assign…" });
        const r = await fetch(`/api/rosters/${id}/auto-assign`, { method: "POST" });
        const d = await r.json();
        if (!r.ok) { setMsg({ type: "error", text: d.error }); return; }
        setAutoAssignResult(d.result);
        setMsg({ type: "success", text: "Auto-assign complete!" });
        await load();
    }

    if (loading || !roster) return <main style={{ padding: 40 }}>Loading…</main>;

    const BASE_URL = typeof window !== "undefined" ? window.location.origin : "";

    return (
        <main style={{ padding: 32 }}>
            <div style={{ maxWidth: 900, margin: "0 auto" }}>
                <Link href="/admin/rosters" style={{ color: "var(--text-muted)", fontSize: 14 }}>← Rosters</Link>

                <div className="page-header" style={{ marginTop: 16 }}>
                    <div>
                        <h1 className="page-title">{MONTHS[roster.month - 1]} {roster.year}</h1>
                        <p className="page-subtitle">Status: <StatusBadge status={roster.status} /> · Round {roster.currentRound} · {slotCount} slots</p>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                        <Link href="/admin/assistants" className="btn btn-secondary" style={{ fontSize: 13, padding: "8px 14px" }}>
                            👥 Assistants
                        </Link>
                    </div>
                </div>

                {msg && (
                    <div className={`alert alert-${msg.type}`} style={{ marginBottom: 16 }}>
                        {msg.text}
                    </div>
                )}

                <div className="grid-2" style={{ marginBottom: 20 }}>
                    {/* Controls */}
                    <div className="card">
                        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14 }}>Round Controls</h2>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                            {[1, 2, 3, 4].map((r) => (
                                <button
                                    key={r}
                                    className={`btn ${roster.currentRound === r ? "btn-primary" : "btn-secondary"}`}
                                    style={{ padding: "6px 14px", fontSize: 13 }}
                                    onClick={() => patch({ currentRound: r })}
                                >
                                    Round {r}
                                </button>
                            ))}
                        </div>
                        <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {roster.status !== "booking" && (
                                <button className="btn btn-success" style={{ fontSize: 13 }} onClick={() => patch({ status: "booking" })}>
                                    ▶ Open Booking
                                </button>
                            )}
                            {roster.status === "booking" && (
                                <button className="btn btn-secondary" style={{ fontSize: 13 }} onClick={() => patch({ status: "draft" })}>
                                    ⏸ Pause Booking
                                </button>
                            )}
                            {roster.status !== "locked" && (
                                <button className="btn btn-danger" style={{ fontSize: 13 }} onClick={() => { if (confirm("Lock this roster? This cannot be undone.")) patch({ status: "locked" }); }}>
                                    🔒 Lock Roster
                                </button>
                            )}
                        </div>
                        <div style={{ marginTop: 16 }}>
                            <button className="btn btn-primary" style={{ fontSize: 13 }} onClick={runAutoAssign}>
                                🤖 Run Auto-Assign
                            </button>
                        </div>
                    </div>

                    {/* Policy */}
                    <div className="card">
                        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14 }}>Policy</h2>
                        <div style={{ fontSize: 13, color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: 6 }}>
                            <div>Monthly Max: <strong style={{ color: "var(--text)" }}>{roster.policy.monthlyMaxHours}h</strong></div>
                            <div>Min Guarantee: <strong style={{ color: "var(--text)" }}>{roster.policy.minimumGuaranteeHours}h</strong></div>
                            {roster.policy.rounds.map((r) => (
                                <div key={r.round}>Round {r.round} cap: <strong style={{ color: "var(--text)" }}>{r.capHours}h</strong></div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Invite link area */}
                <div className="card" style={{ marginBottom: 20 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Assistant Booking Link Pattern</h2>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 8 }}>
                        Share this link with each assistant (their unique token replaces <code style={{ background: "var(--surface2)", padding: "1px 6px", borderRadius: 4 }}>TOKEN</code>):
                    </p>
                    <code style={{ background: "var(--surface2)", padding: "8px 12px", borderRadius: 6, fontSize: 13, display: "block", wordBreak: "break-all" }}>
                        {BASE_URL}/r?token=TOKEN&rosterId={roster._id}
                    </code>
                </div>

                {/* Auto-assign results */}
                {autoAssignResult && (
                    <div className="card" style={{ marginBottom: 20 }}>
                        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Auto-Assign Results</h2>
                        <table>
                            <thead><tr><th>Assistant</th><th>Slots Assigned</th><th>Hours Assigned</th></tr></thead>
                            <tbody>
                                {autoAssignResult.assigned.map((a) => (
                                    <tr key={a.name}>
                                        <td>{a.name}</td>
                                        <td>{a.slotsAssigned}</td>
                                        <td>{a.hoursAssigned.toFixed(1)}h</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {autoAssignResult.errors.length > 0 && (
                            <div className="alert alert-error" style={{ marginTop: 12 }}>
                                {autoAssignResult.errors.map((e, i) => <div key={i}>{e}</div>)}
                            </div>
                        )}
                    </div>
                )}

                {/* Monitor */}
                {monitor && (
                    <div className="card">
                        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Hours Monitor</h2>
                        <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 16 }}>
                            {monitor.totalClaims} total claims · {monitor.distribution.filter((d) => d.belowMinimum).length} below minimum
                        </p>
                        {monitor.distribution.length === 0 ? (
                            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>No assistants yet. <Link href="/admin/assistants">Add assistants</Link>.</p>
                        ) : (
                            <table>
                                <thead><tr><th>Assistant</th><th>Hours</th><th>Progress</th><th>Status</th></tr></thead>
                                <tbody>
                                    {monitor.distribution.map((d) => (
                                        <tr key={d.assistantId.toString()}>
                                            <td>{d.name}</td>
                                            <td><strong>{d.hours.toFixed(1)}h</strong></td>
                                            <td style={{ minWidth: 120 }}>
                                                <div className="progress-bar">
                                                    <div className="progress-fill" style={{
                                                        width: `${Math.min(100, (d.hours / roster.policy.monthlyMaxHours) * 100)}%`,
                                                        background: d.belowMinimum ? "var(--warning)" : "var(--success)"
                                                    }} />
                                                </div>
                                            </td>
                                            <td>
                                                {d.belowMinimum
                                                    ? <span className="badge badge-yellow">Below min</span>
                                                    : <span className="badge badge-green">OK</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                )}
            </div>
        </main>
    );
}

function StatusBadge({ status }: { status: string }) {
    const map: Record<string, string> = { draft: "badge-gray", booking: "badge-green", locked: "badge-blue" };
    return <span className={`badge ${map[status] ?? "badge-gray"}`}>{status}</span>;
}
