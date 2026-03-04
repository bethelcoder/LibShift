import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Roster } from "@/lib/models/Roster";
import { Slot } from "@/lib/models/Slot";
import { Claim } from "@/lib/models/Claim";
import { Assistant } from "@/lib/models/Assistant";
import { requireAdmin } from "@/lib/auth";
import { computeAssistantHours } from "@/lib/booking";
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

        const assistants = await Assistant.find({ orgId: admin.orgId, isActive: true }).lean();

        const distribution = await Promise.all(
            assistants.map(async (a) => {
                const hours = await computeAssistantHours(id, a._id.toString());
                return {
                    assistantId: a._id,
                    name: a.name,
                    email: a.email,
                    hours,
                    belowMinimum: hours < roster.policy.minimumGuaranteeHours,
                };
            })
        );

        const totalSlots = await Slot.countDocuments({ rosterId: new mongoose.Types.ObjectId(id) });
        const totalClaims = await Claim.countDocuments({ rosterId: new mongoose.Types.ObjectId(id) });

        const belowMinList = distribution.filter((d) => d.belowMinimum);

        return NextResponse.json({
            roster: { id: roster._id, month: roster.month, year: roster.year, currentRound: roster.currentRound, status: roster.status },
            totalSlots,
            totalClaims,
            distribution: distribution.sort((a, b) => a.hours - b.hours),
            belowMinList,
        });
    });
}
