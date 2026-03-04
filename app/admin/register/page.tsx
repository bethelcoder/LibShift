"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
    const router = useRouter();
    const [orgName, setOrgName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");
        const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orgName, email, password }),
        });
        const data = await res.json();
        setLoading(false);
        if (!res.ok) { setError(data.error ?? "Registration failed"); return; }
        router.push("/admin");
    }

    return (
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <div className="card" style={{ width: "100%", maxWidth: 420 }}>
                <div style={{ textAlign: "center", marginBottom: 28 }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>🚀</div>
                    <h1 style={{ fontSize: 22, fontWeight: 700 }}>Create Account</h1>
                    <p style={{ color: "var(--text-muted)", fontSize: 14, marginTop: 4 }}>Set up your ShiftFair organization</p>
                </div>
                {error && <div className="alert alert-error">{error}</div>}
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Organization Name</label>
                        <input value={orgName} onChange={(e) => setOrgName(e.target.value)} required placeholder="My Library" />
                    </div>
                    <div className="form-group">
                        <label>Admin Email</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="admin@example.com" />
                    </div>
                    <div className="form-group">
                        <label>Password <span style={{ color: "var(--text-muted)" }}>(min 8 chars)</span></label>
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="••••••••" />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: "100%", justifyContent: "center", padding: "12px" }} disabled={loading}>
                        {loading ? "Creating…" : "Create Account"}
                    </button>
                </form>
                <p style={{ textAlign: "center", marginTop: 20, fontSize: 14, color: "var(--text-muted)" }}>
                    Already have an account? <Link href="/admin/login">Sign in</Link>
                </p>
            </div>
        </main>
    );
}
