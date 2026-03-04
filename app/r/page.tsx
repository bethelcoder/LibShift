"use client";
import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

interface SlotData {
    id: string; date: string; startTime: string; endTime: string;
    durationMinutes: number; tag: string; releaseRound: number;
    capacity: number; claimCount: number; seatsRemaining: number;
    isClosed: boolean; myClaim: boolean; claimSource: string | null;
}

interface DayGroup { date: string; slots: SlotData[]; }

interface RosterInfo {
    id: string; month: number; year: number; status: string; currentRound: number;
    policy: { monthlyMaxHours: number; minimumGuaranteeHours: number; rounds: { round: number; capHours: number }[] };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function tagColor(tag: string) {
    const map: Record<string, string> = { E1: "badge-blue", E2: "badge-purple", U1: "badge-green", U2: "badge-yellow", S1: "badge-red", S2: "badge-red", S3: "badge-red" };
    return map[tag] ?? "badge-gray";
}

function BookingContent() {
    const searchParams = useSearchParams();
    const token = searchParams.get("token") ?? "";
    const paramRosterId = searchParams.get("rosterId") ?? "";

    const [assistant, setAssistant] = useState<{ id: string; name: string } | null>(null);
    const [roster, setRoster] = useState<RosterInfo | null>(null);
    const [groups, setGroups] = useState<DayGroup[]>([]);
    const [myHours, setMyHours] = useState(0);
    const [roundCapHours, setRoundCapHours] = useState(23);
    const [rosters, setRosters] = useState<{ id: string; month: number; year: number; status: string }[]>([]);
    const [selectedRoster, setSelectedRoster] = useState(paramRosterId);
    const [loading, setLoading] = useState(true);
    const [msg, setMsg] = useState<{ type: "success" | "error"; text: string; slotId?: string } | null>(null);
    const [pending, setPending] = useState<string | null>(null);

    const loadRosterData = useCallback(async (rosterId: string) => {
        if (!token || !rosterId) return;
        setLoading(true);
        const r = await fetch(`/api/assistant/rosters/${rosterId}?token=${token}`);
        const d = await r.json();
        if (!r.ok) { setMsg({ type: "error", text: d.error ?? "Failed to load" }); setLoading(false); return; }
        setAssistant(d.assistant);
        setRoster(d.roster);
        setGroups(d.groups);
        setMyHours(d.myHours);
        setRoundCapHours(d.roundCapHours);
        setLoading(false);
    }, [token]);

    useEffect(() => {
        if (!token) return;
        fetch(`/api/assistant/session?token=${token}`)
            .then((r) => r.json())
            .then((d) => {
                if (d.error) { setMsg({ type: "error", text: d.error }); setLoading(false); return; }
                setRosters(d.rosters ?? []);
                const firstBooking = d.rosters?.find((r: { status: string; id: string }) => r.status === "booking");
                const rid = selectedRoster || firstBooking?.id || d.rosters?.[0]?.id;
                if (rid) { setSelectedRoster(rid); loadRosterData(rid); }
                else setLoading(false);
            });
    }, [token, loadRosterData, selectedRoster]);

    async function handleClaim(slotId: string) {
        if (!roster) return;
        setPending(slotId);
        setMsg(null);
        const r = await fetch("/api/assistant/claim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, rosterId: roster.id, slotId }),
        });
        const d = await r.json();
        setPending(null);
        if (!r.ok) { setMsg({ type: "error", text: d.error ?? "Failed", slotId }); return; }
        setMsg({ type: "success", text: "Slot booked!", slotId });
        await loadRosterData(roster.id);
    }

    async function handleUnclaim(slotId: string) {
        if (!roster) return;
        setPending(slotId);
        setMsg(null);
        const r = await fetch("/api/assistant/unclaim", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, rosterId: roster.id, slotId }),
        });
        const d = await r.json();
        setPending(null);
        if (!r.ok) { setMsg({ type: "error", text: d.error ?? "Failed", slotId }); return; }
        setMsg({ type: "success", text: "Slot unbooked.", slotId });
        await loadRosterData(roster.id);
    }

    if (!token) return (
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div className="card" style={{ maxWidth: 400, textAlign: "center" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>🔗</div>
                <h1 style={{ fontSize: 20, fontWeight: 700 }}>Invalid Link</h1>
                <p style={{ color: "var(--text-muted)", marginTop: 8 }}>This invite link is missing a token. Please use the link provided by your admin.</p>
            </div>
        </main>
    );

    if (loading) return <main style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>Loading your roster…</main>;

    if (!roster || groups.length === 0) return (
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div className="card" style={{ maxWidth: 420, textAlign: "center" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
                <h1 style={{ fontSize: 20, fontWeight: 700 }}>No Active Roster</h1>
                <p style={{ color: "var(--text-muted)", marginTop: 8 }}>No roster is currently open for booking. Check back later.</p>
                {rosters.length > 0 && (
                    <select style={{ marginTop: 16 }} value={selectedRoster} onChange={(e) => { setSelectedRoster(e.target.value); loadRosterData(e.target.value); }}>
                        {rosters.map((r) => <option key={r.id} value={r.id}>{MONTHS[r.month - 1]} {r.year} ({r.status})</option>)}
                    </select>
                )}
            </div>
        </main>
    );

    const pct = Math.min(100, (myHours / roundCapHours) * 100);
    const monthlyPct = Math.min(100, (myHours / roster.policy.monthlyMaxHours) * 100);

    return (
        <main>
            {/* Header */}
            <nav className="nav">
                <span className="nav-brand">📅 ShiftFair</span>
                <div className="nav-links">
                    <span style={{ color: "var(--text-muted)", fontSize: 14 }}>{assistant?.name}</span>
                </div>
            </nav>

            <div className="page-container">
                {/* Roster selector if multiple */}
                {rosters.length > 1 && (
                    <div style={{ marginBottom: 20 }}>
                        <select value={selectedRoster} onChange={(e) => { setSelectedRoster(e.target.value); loadRosterData(e.target.value); }} style={{ maxWidth: 280 }}>
                            {rosters.map((r) => <option key={r.id} value={r.id}>{MONTHS[r.month - 1]} {r.year} ({r.status})</option>)}
                        </select>
                    </div>
                )}

                {/* Stats bar */}
                <div className="grid-2" style={{ marginBottom: 24 }}>
                    <div className="card">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Your hours — Round {roster.currentRound} cap</span>
                            <strong>{myHours.toFixed(1)}h / {roundCapHours}h</strong>
                        </div>
                        <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                    </div>
                    <div className="card">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Monthly total</span>
                            <strong>{myHours.toFixed(1)}h / {roster.policy.monthlyMaxHours}h</strong>
                        </div>
                        <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${monthlyPct}%`, background: monthlyPct > 85 ? "var(--warning)" : "var(--accent)" }} />
                        </div>
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                    <h1 className="page-title">{MONTHS[roster.month - 1]} {roster.year}</h1>
                    <span className={`badge ${roster.status === "booking" ? "badge-green" : "badge-gray"}`}>{roster.status}</span>
                    <span className="badge badge-blue">Round {roster.currentRound}</span>
                </div>

                {/* Slot groups */}
                {groups.map((group) => {
                    const dateObj = new Date(group.date + "T00:00:00");
                    const dayName = DAYS[dateObj.getDay()];
                    const dayNum = dateObj.getDate();
                    const monthName = MONTHS[dateObj.getMonth()].slice(0, 3);
                    return (
                        <div key={group.date} style={{ marginBottom: 20 }}>
                            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-muted)", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
                                <span style={{ background: "var(--surface2)", borderRadius: 6, padding: "4px 10px", color: "var(--text)" }}>
                                    {dayName} {dayNum} {monthName}
                                </span>
                            </div>
                            {group.slots.map((slot) => {
                                const isMySlot = slot.myClaim;
                                const isFull = slot.seatsRemaining <= 0 && !isMySlot;
                                const isClosed = slot.isClosed;
                                const isPending = pending === slot.id;
                                const slotMsg = msg?.slotId === slot.id ? msg : null;

                                return (
                                    <div
                                        key={slot.id}
                                        className={`slot-row${isMySlot ? " my-claim" : ""}${isClosed ? " closed" : ""}`}
                                    >
                                        <div className="slot-time">{slot.startTime} – {slot.endTime}</div>
                                        <span className={`badge ${tagColor(slot.tag)} slot-tag`}>{slot.tag}</span>
                                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{slot.durationMinutes / 60}h</span>

                                        {isMySlot && (
                                            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                <span className="badge badge-green">✓ Booked</span>
                                                {slot.claimSource === "AUTO_ASSIGN" && <span className="badge badge-purple">Auto</span>}
                                            </span>
                                        )}

                                        {slotMsg && (
                                            <span style={{ fontSize: 12, color: slotMsg.type === "error" ? "var(--danger)" : "var(--success)" }}>
                                                {slotMsg.text}
                                            </span>
                                        )}

                                        <div className="slot-seats">
                                            {isClosed ? (
                                                <span className="badge badge-red">Closed</span>
                                            ) : (
                                                <span>{slot.seatsRemaining}/{slot.capacity} seats</span>
                                            )}
                                        </div>

                                        {!isClosed && roster.status === "booking" && (
                                            isMySlot ? (
                                                <button
                                                    className="btn btn-secondary"
                                                    style={{ padding: "4px 12px", fontSize: 12 }}
                                                    onClick={() => handleUnclaim(slot.id)}
                                                    disabled={isPending}
                                                >
                                                    {isPending ? "…" : "Unbook"}
                                                </button>
                                            ) : (
                                                <button
                                                    className="btn btn-primary"
                                                    style={{ padding: "4px 12px", fontSize: 12 }}
                                                    onClick={() => handleClaim(slot.id)}
                                                    disabled={isPending || isFull}
                                                    title={isFull ? "Slot full" : "Book this slot"}
                                                >
                                                    {isPending ? "…" : isFull ? "Full" : "Book"}
                                                </button>
                                            )
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
        </main>
    );
}

export default function AssistantBookingPage() {
    return (
        <Suspense fallback={<main style={{ padding: 40, textAlign: "center" }}>Loading…</main>}>
            <BookingContent />
        </Suspense>
    );
}
