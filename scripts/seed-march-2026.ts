#!/usr/bin/env npx ts-node --esm
/**
 * Seed script for March 2026 ShiftFair roster.
 * Run: BASE_URL=http://localhost:3000 npx tsx scripts/seed-march-2026.ts
 *
 * This script:
 * 1. Registers an admin (or uses existing)
 * 2. Creates March 2026 roster
 * 3. Generates slots with 2026-03-21 (Human Rights Day) as closed
 * 4. Creates 5 demo assistants
 * 5. Opens the roster to booking (Round 1)
 */

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = process.env.SEED_EMAIL ?? "admin@shiftfair.demo";
const ADMIN_PASSWORD = process.env.SEED_PASSWORD ?? "ShiftFair2026!";
const ORG_NAME = "Demo Library";

type FetchLike = typeof fetch;
let cookie = "";

async function api(path: string, options: RequestInit = {}) {
    const url = `${BASE_URL}${path}`;
    const res = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Cookie: cookie,
            ...options.headers,
        },
    });
    const data = await res.json();
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
        const match = setCookie.match(/sf_session=([^;]+)/);
        if (match) cookie = `sf_session=${match[1]}`;
    }
    return { status: res.status, data };
}

async function main() {
    console.log("🌱 ShiftFair Seed Script — March 2026");
    console.log(`   API: ${BASE_URL}`);
    console.log();

    // Step 1: Register or login admin
    console.log("1️⃣  Registering admin…");
    let r = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ orgName: ORG_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });

    if (r.status === 409) {
        console.log("   Admin exists, logging in…");
        r = await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
        });
    }

    if (r.status !== 200 && r.status !== 201) {
        console.error("   ❌ Auth failed:", r.data);
        process.exit(1);
    }
    console.log(`   ✅ Admin: ${r.data.admin?.email} | Org: ${r.data.admin?.orgName}`);

    // Step 2: Create March 2026 roster
    console.log("\n2️⃣  Creating March 2026 roster…");
    r = await api("/api/rosters", {
        method: "POST",
        body: JSON.stringify({
            month: 3,
            year: 2026,
            policy: { monthlyMaxHours: 23, minimumGuaranteeHours: 6 },
        }),
    });

    if (r.status === 409) {
        console.log("   Roster already exists, continuing…");
        // Get existing
        const listR = await api("/api/rosters");
        const existing = listR.data.rosters?.find(
            (rs: { month: number; year: number; _id: string }) => rs.month === 3 && rs.year === 2026
        );
        if (!existing) { console.error("   ❌ Cannot find existing roster"); process.exit(1); }
        r.data = { roster: existing };
    } else if (r.status !== 201) {
        console.error("   ❌ Failed:", r.data);
        process.exit(1);
    }

    const rosterId = r.data.roster._id;
    console.log(`   ✅ Roster ID: ${rosterId}`);

    // Step 3: Generate slots with Human Rights Day closed
    console.log("\n3️⃣  Generating slots (closing 2026-03-21 for Human Rights Day)…");
    r = await api(`/api/rosters/${rosterId}/generate-slots`, {
        method: "POST",
        body: JSON.stringify({ closedDates: ["2026-03-21"] }),
    });

    if (!r.data.ok) {
        console.error("   ❌ Failed:", r.data);
        process.exit(1);
    }
    console.log(`   ✅ Generated ${r.data.slotsGenerated} slots`);

    // Step 4: Create 5 demo assistants
    console.log("\n4️⃣  Creating demo assistants…");
    const assistants = [
        { name: "Alice Müller" },
        { name: "Bob Smith", email: "bob.smith@demo.com" },
        { name: "Carol Davis" },
        { name: "David Lee" },
        { name: "Eva Nkosi" },
    ];

    r = await api("/api/assistants", {
        method: "POST",
        body: JSON.stringify({ assistants }),
    });

    if (!r.data.ok) {
        console.error("   ❌ Failed:", r.data);
        process.exit(1);
    }

    console.log(`   ✅ Created ${r.data.assistants.length} assistants:\n`);
    for (const a of r.data.assistants) {
        console.log(`   👤 ${a.name}`);
        console.log(`      Invite: ${a.inviteLink}`);
    }

    // Step 5: Open booking Round 1
    console.log("\n5️⃣  Opening roster for booking (Round 1)…");
    r = await api(`/api/rosters/${rosterId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "booking", currentRound: 1 }),
    });
    console.log(`   ✅ Roster status: ${r.data.roster?.status}, Round: ${r.data.roster?.currentRound}`);

    console.log("\n🎉 Seed complete!");
    console.log(`\n   Admin Login: ${BASE_URL}/admin/login`);
    console.log(`   Email: ${ADMIN_EMAIL}`);
    console.log(`   Password: ${ADMIN_PASSWORD}`);
    console.log(`   Roster: ${BASE_URL}/admin/rosters/${rosterId}`);
}

main().catch(console.error);
