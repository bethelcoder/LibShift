import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Roster } from "@/lib/models/Roster";
import { Slot } from "@/lib/models/Slot";
import { Claim } from "@/lib/models/Claim";
import { requireAdmin } from "@/lib/auth";
import { AuditLog } from "@/lib/models/AuditLog";
import mongoose from "mongoose";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return requireAdmin(req, async (_, admin) => {
        await connectDB();
        const { id } = await params;
        const roster = await Roster.findOne({ _id: id, orgId: admin.orgId }).lean();
        if (!roster) return NextResponse.json({ error: "Roster not found" }, { status: 404 });

        // Include slot counts
        const slotCount = await Slot.countDocuments({ rosterId: roster._id });
        const claimCount = await Claim.countDocuments({ rosterId: roster._id });

        return NextResponse.json({ roster, slotCount, claimCount });
    });
}

export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return requireAdmin(req, async (request, admin) => {
        await connectDB();
        const { id } = await params;
        const body = await request.json();

        const roster = await Roster.findOne({ _id: id, orgId: admin.orgId });
        if (!roster) return NextResponse.json({ error: "Roster not found" }, { status: 404 });

        const allowedFields = ["status", "currentRound", "roundWindows", "policy", "timezone"];
        for (const field of allowedFields) {
            if (body[field] !== undefined) {
                if (field === "policy") {
                    Object.assign(roster.policy, body.policy);
                } else {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (roster as any)[field] = body[field];
                }
            }
        }

        await roster.save();

        if (body.status === "locked") {
            await AuditLog.create({
                orgId: admin.orgId,
                rosterId: roster._id,
                actorType: "ADMIN",
                actorId: admin._id,
                action: "ROSTER_LOCKED",
                meta: {},
            });
        }

        if (body.currentRound !== undefined) {
            await AuditLog.create({
                orgId: admin.orgId,
                rosterId: roster._id,
                actorType: "ADMIN",
                actorId: admin._id,
                action: "ROUND_OPENED",
                meta: { round: body.currentRound },
            });
        }

        return NextResponse.json({ roster });
    });
}
