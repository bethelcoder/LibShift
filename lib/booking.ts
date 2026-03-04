import { connectDB } from "@/lib/db";
import { Claim } from "@/lib/models/Claim";
import { Slot } from "@/lib/models/Slot";
import { Roster, IRoster } from "@/lib/models/Roster";
import { AuditLog } from "@/lib/models/AuditLog";
import mongoose from "mongoose";

/**
 * Returns total booked hours (as decimal) for an assistant in a roster.
 */
export async function computeAssistantHours(
    rosterId: string,
    assistantId: string
): Promise<number> {
    await connectDB();
    const claims = await Claim.find({
        rosterId: new mongoose.Types.ObjectId(rosterId),
        assistantId: new mongoose.Types.ObjectId(assistantId),
    }).lean();

    if (claims.length === 0) return 0;

    const slotIds = claims.map((c) => c.slotId);
    const slots = await Slot.find({ _id: { $in: slotIds } })
        .select("durationMinutes")
        .lean();

    const totalMinutes = slots.reduce((sum, s) => sum + s.durationMinutes, 0);
    return totalMinutes / 60;
}

export type CanClaimResult =
    | { ok: true }
    | { ok: false; reason: string };

/**
 * Checks fairness constraints without opening a transaction.
 * Used for pre-validation before the transaction.
 *
 * BOOKING RULES (updated):
 * - ALL slots are visible/claimable from Round 1 onwards (no releaseRound gating).
 * - Rounds ONLY enforce per-assistant hour caps.
 *   Round 1 → ≤ 6h | Round 2 → ≤ 12h | Round 3 → ≤ 18h | Round 4 → ≤ 23h
 */
export async function canClaimSlot(
    rosterId: string,
    assistantId: string,
    slotId: string
): Promise<CanClaimResult> {
    await connectDB();

    const roster = await Roster.findById(rosterId).lean();
    if (!roster) return { ok: false, reason: "Roster not found" };
    if (roster.status !== "booking") return { ok: false, reason: "Roster is not open for booking" };

    const slot = await Slot.findById(slotId).lean();
    if (!slot) return { ok: false, reason: "Slot not found" };
    if (slot.rosterId.toString() !== rosterId) return { ok: false, reason: "Slot does not belong to roster" };
    if (slot.isClosed) return { ok: false, reason: "Slot is closed" };

    // NOTE: releaseRound is intentionally NOT checked here.
    // All slots are bookable from Round 1. Rounds only control hour caps.

    // Check if round window is open (if windows are configured)
    const window = roster.roundWindows.find((w) => w.round === roster.currentRound);
    if (window) {
        const now = new Date();
        if (now < window.opensAt) return { ok: false, reason: "Current round has not opened yet" };
        if (now > window.closesAt) return { ok: false, reason: "Current round has closed" };
    }

    // Check capacity
    const claimCount = await Claim.countDocuments({ slotId: new mongoose.Types.ObjectId(slotId) });
    if (claimCount >= slot.capacity) return { ok: false, reason: "Slot is full" };

    // Check if assistant already claimed this slot
    const existing = await Claim.findOne({
        slotId: new mongoose.Types.ObjectId(slotId),
        assistantId: new mongoose.Types.ObjectId(assistantId),
    }).lean();
    if (existing) return { ok: false, reason: "You already claimed this slot" };

    // Compute hours
    const currentHours = await computeAssistantHours(rosterId, assistantId);
    const newHours = currentHours + slot.durationMinutes / 60;

    // Check monthly max
    if (newHours > roster.policy.monthlyMaxHours) {
        return {
            ok: false,
            reason: `Monthly max hours (${roster.policy.monthlyMaxHours}h) would be exceeded`,
        };
    }

    // Check round cap — rounds control hour limits, NOT slot availability
    const roundPolicy = roster.policy.rounds.find((r) => r.round === roster.currentRound);
    if (roundPolicy && newHours > roundPolicy.capHours) {
        return {
            ok: false,
            reason: `Round ${roster.currentRound} cap (${roundPolicy.capHours}h) reached — wait for next round`,
        };
    }

    return { ok: true };
}

/**
 * Claims a slot within a MongoDB transaction for race safety.
 */
export async function claimSlot(
    rosterId: string,
    slotId: string,
    assistantId: string,
    source: "USER" | "AUTO_ASSIGN" = "USER",
    orgId: string
): Promise<{ success: boolean; reason?: string }> {
    await connectDB();

    const session = await mongoose.startSession();
    try {
        let result: { success: boolean; reason?: string } = { success: false };

        await session.withTransaction(async () => {
            // Re-verify capacity inside transaction
            const claimCount = await Claim.countDocuments(
                { slotId: new mongoose.Types.ObjectId(slotId) },
                { session }
            );
            const slot = await Slot.findById(slotId).session(session).lean();
            if (!slot) throw new Error("Slot not found");
            if (slot.isClosed) throw new Error("Slot is closed");
            if (claimCount >= slot.capacity) throw new Error("Slot is full");

            // Re-verify hours inside transaction
            const currentClaims = await Claim.find(
                {
                    rosterId: new mongoose.Types.ObjectId(rosterId),
                    assistantId: new mongoose.Types.ObjectId(assistantId),
                },
                null,
                { session }
            ).lean();

            const claimedSlotIds = currentClaims.map((c) => c.slotId);
            const claimedSlots = await Slot.find(
                { _id: { $in: claimedSlotIds } },
                null,
                { session }
            )
                .select("durationMinutes")
                .lean();

            const currentMinutes = claimedSlots.reduce((sum, s) => sum + s.durationMinutes, 0);
            const newMinutes = currentMinutes + slot.durationMinutes;

            const roster = await Roster.findById(rosterId).session(session).lean();
            if (!roster) throw new Error("Roster not found");

            // Enforce monthly max
            if (newMinutes / 60 > roster.policy.monthlyMaxHours) {
                throw new Error(`Monthly max hours (${roster.policy.monthlyMaxHours}h) would be exceeded`);
            }

            // Enforce round cap (hours only — no slot-visibility gating by releaseRound)
            const roundPolicy = roster.policy.rounds.find((r) => r.round === roster.currentRound);
            if (roundPolicy && newMinutes / 60 > roundPolicy.capHours) {
                throw new Error(`Round ${roster.currentRound} cap (${roundPolicy.capHours}h) reached — wait for next round`);
            }

            // Insert claim
            await Claim.create(
                [
                    {
                        rosterId: new mongoose.Types.ObjectId(rosterId),
                        slotId: new mongoose.Types.ObjectId(slotId),
                        assistantId: new mongoose.Types.ObjectId(assistantId),
                        source,
                    },
                ],
                { session }
            );

            // Audit
            await AuditLog.create(
                [
                    {
                        orgId: new mongoose.Types.ObjectId(orgId),
                        rosterId: new mongoose.Types.ObjectId(rosterId),
                        actorType: source === "AUTO_ASSIGN" ? "SYSTEM" : "ASSISTANT",
                        actorId: new mongoose.Types.ObjectId(assistantId),
                        action: "SLOT_CLAIMED",
                        meta: { slotId, source, date: slot.date, tag: slot.tag },
                    },
                ],
                { session }
            );

            result = { success: true };
        });

        return result;
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        return { success: false, reason: message };
    } finally {
        await session.endSession();
    }
}

/**
 * Unclaims a slot (deletes the Claim document).
 */
export async function unclaimSlot(
    rosterId: string,
    slotId: string,
    assistantId: string,
    orgId: string
): Promise<{ success: boolean; reason?: string }> {
    await connectDB();

    const roster = await Roster.findById(rosterId).lean();
    if (!roster) return { success: false, reason: "Roster not found" };
    if (roster.status === "locked") return { success: false, reason: "Roster is locked; cannot unclaim" };

    const deleted = await Claim.findOneAndDelete({
        rosterId: new mongoose.Types.ObjectId(rosterId),
        slotId: new mongoose.Types.ObjectId(slotId),
        assistantId: new mongoose.Types.ObjectId(assistantId),
    });

    if (!deleted) return { success: false, reason: "Claim not found" };

    const slot = await Slot.findById(slotId).lean();
    await AuditLog.create({
        orgId: new mongoose.Types.ObjectId(orgId),
        rosterId: new mongoose.Types.ObjectId(rosterId),
        actorType: "ASSISTANT",
        actorId: new mongoose.Types.ObjectId(assistantId),
        action: "SLOT_UNCLAIMED",
        meta: { slotId, date: slot?.date, tag: slot?.tag },
    });

    return { success: true };
}

/**
 * Auto-assign safety net: brings assistants with < minimumGuaranteeHours up to the minimum.
 *
 * Uses ANY available slots in the roster (not limited to releaseRound=1).
 * Never removes existing claims — only adds where capacity remains.
 * Assignment order: lowest hours first.
 */
export async function runAutoAssignMinimum(
    rosterId: string,
    orgId: string
): Promise<{
    assigned: Array<{ assistantId: string; name: string; slotsAssigned: number; hoursAssigned: number }>;
    errors: string[];
}> {
    await connectDB();

    const roster = await Roster.findById(rosterId).lean();
    if (!roster) throw new Error("Roster not found");
    if (!roster.policy.autoAssignEnabled) throw new Error("Auto-assign is disabled");

    const minHours = roster.policy.minimumGuaranteeHours;

    // Get all active assistants in org
    const { Assistant } = await import("@/lib/models/Assistant");
    const assistants = await Assistant.find({
        orgId: new mongoose.Types.ObjectId(orgId),
        isActive: true,
    }).lean();

    // Compute hours for each
    const hoursMap: Record<string, number> = {};
    for (const a of assistants) {
        hoursMap[a._id.toString()] = await computeAssistantHours(rosterId, a._id.toString());
    }

    // Sort by hours ascending (lowest first)
    const sorted = [...assistants].sort(
        (a, b) => hoursMap[a._id.toString()] - hoursMap[b._id.toString()]
    );
    const needsAssignment = sorted.filter((a) => hoursMap[a._id.toString()] < minHours);

    // Get ALL non-closed slots in this roster (any type, any releaseRound)
    const eligibleSlots = await Slot.find({
        rosterId: new mongoose.Types.ObjectId(rosterId),
        isClosed: false,
    })
        .sort({ date: 1, startTime: 1 })
        .lean();

    // Build live capacity map (seats remaining per slot)
    const capacityMap: Record<string, number> = {};
    for (const slot of eligibleSlots) {
        const count = await Claim.countDocuments({ slotId: slot._id });
        capacityMap[slot._id.toString()] = slot.capacity - count;
    }

    const results: Array<{
        assistantId: string;
        name: string;
        slotsAssigned: number;
        hoursAssigned: number;
    }> = [];
    const errors: string[] = [];

    for (const assistant of needsAssignment) {
        const aId = assistant._id.toString();
        let currentHours = hoursMap[aId];
        let slotsAssigned = 0;
        let hoursAssigned = 0;

        for (const slot of eligibleSlots) {
            if (currentHours >= minHours) break;
            const sId = slot._id.toString();
            if (capacityMap[sId] <= 0) continue;

            // Skip if assistant already claimed this slot
            const alreadyClaimed = await Claim.exists({
                slotId: slot._id,
                assistantId: new mongoose.Types.ObjectId(aId),
            });
            if (alreadyClaimed) continue;

            const result = await claimSlot(rosterId, sId, aId, "AUTO_ASSIGN", orgId);
            if (result.success) {
                const addedHours = slot.durationMinutes / 60;
                currentHours += addedHours;
                hoursMap[aId] = currentHours;
                capacityMap[sId]--;
                slotsAssigned++;
                hoursAssigned += addedHours;
            } else if (
                result.reason &&
                !result.reason.includes("full") &&
                !result.reason.includes("already claimed") &&
                !result.reason.includes("cap")
            ) {
                errors.push(`[${assistant.name}] ${result.reason}`);
            }
        }

        results.push({
            assistantId: aId,
            name: assistant.name,
            slotsAssigned,
            hoursAssigned,
        });
    }

    // Write overall audit
    await AuditLog.create({
        orgId: new mongoose.Types.ObjectId(orgId),
        rosterId: new mongoose.Types.ObjectId(rosterId),
        actorType: "SYSTEM",
        action: "AUTO_ASSIGN_RUN",
        meta: { results, errors },
    });

    return { assigned: results, errors };
}
