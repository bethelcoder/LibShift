import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Assistant } from "@/lib/models/Assistant";
import { Roster } from "@/lib/models/Roster";
import { Slot } from "@/lib/models/Slot";
import { Claim } from "@/lib/models/Claim";
import { computeAssistantHours } from "@/lib/booking";
import mongoose from "mongoose";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ rosterId: string }> }
) {
    await connectDB();
    const token = req.nextUrl.searchParams.get("token");
    if (!token) return NextResponse.json({ error: "Token required" }, { status: 400 });

    const assistant = await Assistant.findOne({ inviteToken: token, isActive: true }).lean();
    if (!assistant) return NextResponse.json({ error: "Invalid token" }, { status: 403 });

    const { rosterId } = await params;
    const roster = await Roster.findById(rosterId).lean();
    if (!roster) return NextResponse.json({ error: "Roster not found" }, { status: 404 });
    if (roster.orgId.toString() !== assistant.orgId.toString()) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // All slots are visible from Round 1 — rounds control hour caps only, not slot visibility
    const slots = await Slot.find({
        rosterId: new mongoose.Types.ObjectId(rosterId),
    })
        .sort({ date: 1, startTime: 1 })
        .lean();

    // Get ALL claims for this roster
    const allClaims = await Claim.find({ rosterId: new mongoose.Types.ObjectId(rosterId) }).lean();

    // Build per-slot claim counts and assistant's claims
    const claimCountBySlot: Record<string, number> = {};
    const myClaimSlotIds = new Set<string>();

    for (const c of allClaims) {
        const sid = c.slotId.toString();
        claimCountBySlot[sid] = (claimCountBySlot[sid] ?? 0) + 1;
        if (c.assistantId.toString() === assistant._id.toString()) {
            myClaimSlotIds.add(sid);
        }
    }

    const myHours = await computeAssistantHours(rosterId, assistant._id.toString());

    const roundPolicy = roster.policy.rounds.find((r) => r.round === roster.currentRound);
    const roundCapHours = roundPolicy?.capHours ?? roster.policy.monthlyMaxHours;

    // Group slots by date
    const grouped: Record<string, typeof slots> = {};
    for (const slot of slots) {
        if (!grouped[slot.date]) grouped[slot.date] = [];
        grouped[slot.date].push(slot);
    }

    const enrichedGroups = Object.entries(grouped)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, daySlots]) => ({
            date,
            slots: daySlots.map((s) => {
                const sid = s._id.toString();
                const claimCount = claimCountBySlot[sid] ?? 0;
                const myClaim = myClaimSlotIds.has(sid);
                const claim = allClaims.find(
                    (c) => c.slotId.toString() === sid && c.assistantId.toString() === assistant._id.toString()
                );
                return {
                    id: sid,
                    date: s.date,
                    startTime: s.startTime,
                    endTime: s.endTime,
                    durationMinutes: s.durationMinutes,
                    tag: s.tag,
                    releaseRound: s.releaseRound,
                    capacity: s.capacity,
                    claimCount,
                    seatsRemaining: s.capacity - claimCount,
                    isClosed: s.isClosed,
                    myClaim,
                    claimSource: myClaim ? (claim?.source ?? null) : null,
                };
            }),
        }));

    return NextResponse.json({
        assistant: { id: assistant._id, name: assistant.name },
        roster: {
            id: roster._id,
            month: roster.month,
            year: roster.year,
            status: roster.status,
            currentRound: roster.currentRound,
            policy: roster.policy,
        },
        myHours,
        roundCapHours,
        groups: enrichedGroups,
    });
}
