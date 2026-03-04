"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Assistant {
    _id: string; name: string; email?: string; inviteToken: string; inviteLink: string; isActive: boolean; createdAt: string;
}

export default function AssistantsPage() {
    const router = useRouter();
    const [assistants, setAssistants] = useState<Assistant[]>([]);
    const [loading, setLoading] = useState(true);
    const [bulkText, setBulkText] = useState("");
    const [creating, setCreating] = useState(false);
    const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [newLinks, setNewLinks] = useState<{ name: string; inviteLink: string }[]>([]);

    const loadAssistants = () => {
        fetch("/api/assistants").then((r) => r.json()).then((d) => {
            if (d.error) { router.push("/admin/login"); return; }
            setAssistants(d.assistants ?? []);
            setLoading(false);
        });
    };

    useEffect(() => {
        fetch("/api/auth/me").then((r) => r.json()).then((d) => {
            if (d.error) { router.push("/admin/login"); return; }
            loadAssistants();
        });
    }, [router]);

    async function createBulk() {
        const lines = bulkText.split("\n").map((l) => l.trim()).filter(Boolean);
        const assistantsList = lines.map((line) => {
            const [name, email] = line.split(",").map((s) => s.trim());
            return email ? { name, email } : { name };
        });
        if (assistantsList.length === 0) { setMsg({ type: "error", text: "Enter at least one name." }); return; }

        setCreating(true);
        const r = await fetch("/api/assistants", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ assistants: assistantsList }),
        });
        const d = await r.json();
        setCreating(false);
        if (!r.ok) { setMsg({ type: "error", text: d.error ?? "Failed" }); return; }
        setMsg({ type: "success", text: `Created ${d.assistants.length} assistants.` });
        setNewLinks(d.assistants.map((a: { name: string; inviteLink: string }) => ({ name: a.name, inviteLink: a.inviteLink })));
        setBulkText("");
        loadAssistants();
    }

    if (loading) return <main style={{ padding: 40 }}>Loading…</main>;

    return (
        <main style={{ padding: 32 }}>
            <div style={{ maxWidth: 900, margin: "0 auto" }}>
                <Link href="/admin" style={{ color: "var(--text-muted)", fontSize: 14 }}>← Dashboard</Link>
                <div className="page-header" style={{ marginTop: 16 }}>
                    <h1 className="page-title">Assistants</h1>
                </div>

                <div className="card" style={{ marginBottom: 20 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Bulk Create Assistants</h2>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 12 }}>
                        One per line. Format: <code style={{ background: "var(--surface2)", padding: "1px 6px", borderRadius: 4 }}>Name</code> or <code style={{ background: "var(--surface2)", padding: "1px 6px", borderRadius: 4 }}>Name, email@example.com</code>
                    </p>
                    {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}
                    <textarea rows={5} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={"Alice Müller\nBob Smith, bob@example.com\nCarol Davis"} style={{ marginBottom: 12 }} />
                    <button className="btn btn-primary" onClick={createBulk} disabled={creating}>
                        {creating ? "Creating…" : "Create Assistants"}
                    </button>
                </div>

                {newLinks.length > 0 && (
                    <div className="card" style={{ marginBottom: 20 }}>
                        <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>🔗 Invite Links (save these!)</h2>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {newLinks.map((a) => (
                                <div key={a.inviteLink} style={{ background: "var(--surface2)", borderRadius: 8, padding: "10px 14px" }}>
                                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{a.name}</div>
                                    <div style={{ fontSize: 12, color: "var(--text-muted)", wordBreak: "break-all" }}>
                                        <a href={a.inviteLink} target="_blank" rel="noopener noreferrer">{a.inviteLink}</a>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="card">
                    <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>All Assistants ({assistants.length})</h2>
                    {assistants.length === 0 ? (
                        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>No assistants yet.</p>
                    ) : (
                        <table>
                            <thead><tr><th>Name</th><th>Email</th><th>Invite Link</th><th>Status</th></tr></thead>
                            <tbody>
                                {assistants.map((a) => (
                                    <tr key={a._id}>
                                        <td style={{ fontWeight: 600 }}>{a.name}</td>
                                        <td style={{ color: "var(--text-muted)" }}>{a.email ?? "—"}</td>
                                        <td style={{ fontSize: 12 }}>
                                            <a href={a.inviteLink} target="_blank" rel="noopener noreferrer" style={{ wordBreak: "break-all" }}>
                                                {a.inviteLink.slice(0, 50)}…
                                            </a>
                                        </td>
                                        <td><span className={`badge ${a.isActive ? "badge-green" : "badge-gray"}`}>{a.isActive ? "Active" : "Inactive"}</span></td>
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
