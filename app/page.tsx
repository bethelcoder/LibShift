import Link from "next/link";

export default function LandingPage() {
  return (
    <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
      <div style={{ textAlign: "center", maxWidth: 560 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>📅</div>
        <h1 style={{ fontSize: 40, fontWeight: 800, marginBottom: 16, background: "linear-gradient(135deg, #6366f1, #818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          ShiftFair
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: 18, marginBottom: 32, lineHeight: 1.6 }}>
          Fair, transparent shift scheduling for your assistants.
          Booking rounds, auto-assign safety nets, and full audit trails.
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/admin/login" className="btn btn-primary" style={{ fontSize: 16, padding: "12px 28px" }}>
            Admin Login
          </Link>
          <Link href="/admin/register" className="btn btn-secondary" style={{ fontSize: 16, padding: "12px 28px" }}>
            Create Account
          </Link>
        </div>
        <div style={{ marginTop: 48, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, textAlign: "left" }}>
          {[
            { icon: "🏆", title: "Fairness First", desc: "Round caps ensure no one books too many hours early." },
            { icon: "🤖", title: "Auto-Assign", desc: "Automatic safety net brings everyone up to minimum hours." },
            { icon: "📋", title: "Audit Log", desc: "Every action recorded for transparency and compliance." },
          ].map((f) => (
            <div key={f.title} className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 24, marginBottom: 8 }}>{f.icon}</div>
              <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 14 }}>{f.title}</div>
              <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
