"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function NewRosterPage() {
    const router = useRouter();
    const [month, setMonth] = useState(3);
    const [year, setYear] = useState(2026);
    const [closedDatesInput, setClosedDatesInput] = useState("2026-03-21");
    const [monthlyMax, setMonthlyMax] = useState(23);
    const [minGuarantee, setMinGuarantee] = useState(6);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [step, setStep] = useState<"form" | "done">("form");
    const [result, setResult] = useState<{ rosterId: string; slotsGenerated: number } | null>(null);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        const closedDates = closedDatesInput
            .split(/[\n,]/)
            .map((s) => s.trim())
            .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

        // Step 1: Create roster
        const r1 = await fetch("/api/rosters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ month, year, policy: { monthlyMaxHours: monthlyMax, minimumGuaranteeHours: minGuarantee } }),
        });
        const d1 = await r1.json();
        if (!r1.ok) { setError(d1.error ?? "Failed to create roster"); setLoading(false); return; }

        const rosterId = d1.roster._id;

        // Step 2: Generate slots
        const r2 = await fetch(`/api/rosters/${rosterId}/generate-slots`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ closedDates }),
        });
        const d2 = await r2.json();
        if (!r2.ok) { setError(d2.error ?? "Failed to generate slots"); setLoading(false); return; }

        setResult({ rosterId, slotsGenerated: d2.slotsGenerated });
        setStep("done");
        setLoading(false);
    }

    if (step === "done" && result) {
        return (
            <main style={{ minHeight: "100vh", padding: 32 }}>
                <div style={{ maxWidth: 560, margin: "0 auto" }}>
                    <Link href="/admin/rosters" style={{ color: "var(--text-muted)", fontSize: 14 }}>← Back to Rosters</Link>
                    <div className="card" style={{ marginTop: 24, textAlign: "center" }}>
                        <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
                        <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Roster Created!</h2>
                        <p style={{ color: "var(--text-muted)", marginBottom: 20 }}>
                            {MONTH_NAMES[month - 1]} {year} — {result.slotsGenerated} slots generated.
                        </p>
                        <Link href={`/admin/rosters/${result.rosterId}`} className="btn btn-primary">
                            Manage Roster →
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main style={{ minHeight: "100vh", padding: 32 }}>
            <div style={{ maxWidth: 560, margin: "0 auto" }}>
                <Link href="/admin/rosters" style={{ color: "var(--text-muted)", fontSize: 14 }}>← Back</Link>
                <h1 style={{ fontSize: 22, fontWeight: 700, margin: "16px 0 24px" }}>New Roster</h1>
                {error && <div className="alert alert-error">{error}</div>}
                <form onSubmit={handleSubmit} className="card">
                    <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>1. Choose Period</h2>
                    <div className="grid-2" style={{ marginBottom: 16 }}>
                        <div className="form-group">
                            <label>Month</label>
                            <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                                {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Year</label>
                            <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} min={2024} max={2030} />
                        </div>
                    </div>

                    <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>2. Policy</h2>
                    <div className="grid-2" style={{ marginBottom: 16 }}>
                        <div className="form-group">
                            <label>Monthly Max Hours</label>
                            <input type="number" value={monthlyMax} onChange={(e) => setMonthlyMax(Number(e.target.value))} min={1} max={200} />
                        </div>
                        <div className="form-group">
                            <label>Minimum Guarantee Hours</label>
                            <input type="number" value={minGuarantee} onChange={(e) => setMinGuarantee(Number(e.target.value))} min={1} max={100} />
                        </div>
                    </div>

                    <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>3. Closed Dates</h2>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 8 }}>
                        One date per line or comma-separated (YYYY-MM-DD). These dates will have all slots marked as closed.
                    </p>
                    <div className="form-group" style={{ marginBottom: 24 }}>
                        <textarea
                            rows={4}
                            value={closedDatesInput}
                            onChange={(e) => setClosedDatesInput(e.target.value)}
                            placeholder="2026-03-21&#10;2026-03-27"
                        />
                    </div>

                    <div style={{ background: "var(--surface2)", borderRadius: 8, padding: "12px 16px", fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
                        <strong style={{ color: "var(--text)" }}>Slot template:</strong> Weekdays E1+E2, Sundays U1+U2, Saturdays S1+S2+S3 (public holidays excluded)
                    </div>

                    <button type="submit" className="btn btn-primary" style={{ width: "100%", justifyContent: "center", padding: 12 }} disabled={loading}>
                        {loading ? "Creating…" : "Create Roster & Generate Slots"}
                    </button>
                </form>
            </div>
        </main>
    );
}
