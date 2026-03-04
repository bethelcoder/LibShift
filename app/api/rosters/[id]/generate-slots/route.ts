import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Roster } from "@/lib/models/Roster";
import { requireAdmin } from "@/lib/auth";
import { generateSlots } from "@/lib/slotGenerator";
import { AuditLog } from "@/lib/models/AuditLog";

const GenerateSlotsSchema = z.object({
    closedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
});

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return requireAdmin(req, async (request, admin) => {
        try {
            await connectDB();
            const { id } = await params;
            const body = await request.json();
            const parsed = GenerateSlotsSchema.safeParse(body);
            if (!parsed.success)
                return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

            const roster = await Roster.findOne({ _id: id, orgId: admin.orgId }).lean();
            if (!roster) return NextResponse.json({ error: "Roster not found" }, { status: 404 });

            const closedDates = parsed.data.closedDates ?? [];
            const count = await generateSlots(id, roster.year, roster.month, closedDates);

            await AuditLog.create({
                orgId: admin.orgId,
                rosterId: roster._id,
                actorType: "ADMIN",
                actorId: admin._id,
                action: "SLOTS_GENERATED",
                meta: { count, closedDates },
            });

            return NextResponse.json({ ok: true, slotsGenerated: count, closedDates });
        } catch (err) {
            console.error(err);
            return NextResponse.json({ error: "Internal server error" }, { status: 500 });
        }
    });
}
