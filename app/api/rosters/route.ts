import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Roster } from "@/lib/models/Roster";
import { requireAdmin } from "@/lib/auth";
import { AuditLog } from "@/lib/models/AuditLog";

const CreateRosterSchema = z.object({
    month: z.number().int().min(1).max(12),
    year: z.number().int().min(2024).max(2030),
    timezone: z.string().optional(),
    policy: z
        .object({
            monthlyMaxHours: z.number().optional(),
            minimumGuaranteeHours: z.number().optional(),
            autoAssignEnabled: z.boolean().optional(),
            autoAssignAfterRound: z.number().optional(),
        })
        .optional(),
});

export async function POST(req: NextRequest) {
    return requireAdmin(req, async (_, admin) => {
        try {
            const body = await req.json();
            const parsed = CreateRosterSchema.safeParse(body);
            if (!parsed.success)
                return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

            await connectDB();
            const { month, year, timezone, policy } = parsed.data;

            const existing = await Roster.findOne({ orgId: admin.orgId, month, year }).lean();
            if (existing)
                return NextResponse.json({ error: "Roster for this month/year already exists" }, { status: 409 });

            const roster = await Roster.create({
                orgId: admin.orgId,
                month,
                year,
                timezone: timezone ?? "Africa/Johannesburg",
                policy: {
                    monthlyMaxHours: policy?.monthlyMaxHours ?? 23,
                    minimumGuaranteeHours: policy?.minimumGuaranteeHours ?? 6,
                    autoAssignEnabled: policy?.autoAssignEnabled ?? true,
                    autoAssignAfterRound: policy?.autoAssignAfterRound ?? 1,
                },
            });

            await AuditLog.create({
                orgId: admin.orgId,
                rosterId: roster._id,
                actorType: "ADMIN",
                actorId: admin._id,
                action: "ROSTER_CREATED",
                meta: { month, year },
            });

            return NextResponse.json({ roster }, { status: 201 });
        } catch (err) {
            console.error(err);
            return NextResponse.json({ error: "Internal server error" }, { status: 500 });
        }
    });
}

export async function GET(req: NextRequest) {
    return requireAdmin(req, async (_, admin) => {
        await connectDB();
        const rosters = await Roster.find({ orgId: admin.orgId }).sort({ year: -1, month: -1 }).lean();
        return NextResponse.json({ rosters });
    });
}
