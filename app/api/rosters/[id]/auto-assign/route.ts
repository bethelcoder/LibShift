import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Roster } from "@/lib/models/Roster";
import { requireAdmin } from "@/lib/auth";
import { runAutoAssignMinimum } from "@/lib/booking";

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return requireAdmin(req, async (_, admin) => {
        try {
            await connectDB();
            const { id } = await params;
            const roster = await Roster.findOne({ _id: id, orgId: admin.orgId }).lean();
            if (!roster) return NextResponse.json({ error: "Roster not found" }, { status: 404 });

            const result = await runAutoAssignMinimum(id, admin.orgId.toString());
            return NextResponse.json({ ok: true, result });
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Unknown error";
            return NextResponse.json({ error: message }, { status: 500 });
        }
    });
}
