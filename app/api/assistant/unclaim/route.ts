import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Assistant } from "@/lib/models/Assistant";
import { Roster } from "@/lib/models/Roster";
import { unclaimSlot } from "@/lib/booking";

const UnclaimSchema = z.object({
    token: z.string().min(1),
    rosterId: z.string().min(1),
    slotId: z.string().min(1),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = UnclaimSchema.safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

        const { token, rosterId, slotId } = parsed.data;
        await connectDB();

        const assistant = await Assistant.findOne({ inviteToken: token, isActive: true }).lean();
        if (!assistant) return NextResponse.json({ error: "Invalid token" }, { status: 403 });

        const roster = await Roster.findById(rosterId).lean();
        if (!roster || roster.orgId.toString() !== assistant.orgId.toString()) {
            return NextResponse.json({ error: "Roster not found or forbidden" }, { status: 404 });
        }

        const result = await unclaimSlot(
            rosterId,
            slotId,
            assistant._id.toString(),
            assistant.orgId.toString()
        );

        if (!result.success) {
            return NextResponse.json({ error: result.reason }, { status: 422 });
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
