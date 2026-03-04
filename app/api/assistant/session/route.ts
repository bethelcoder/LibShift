import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Assistant } from "@/lib/models/Assistant";
import { Roster } from "@/lib/models/Roster";
import { Organization } from "@/lib/models/Organization";

export async function GET(req: NextRequest) {
    await connectDB();
    const token = req.nextUrl.searchParams.get("token");
    if (!token) return NextResponse.json({ error: "Token required" }, { status: 400 });

    const assistant = await Assistant.findOne({ inviteToken: token, isActive: true }).lean();
    if (!assistant) return NextResponse.json({ error: "Invalid or inactive token" }, { status: 404 });

    const org = await Organization.findById(assistant.orgId).lean();
    const rosters = await Roster.find({ orgId: assistant.orgId, status: { $ne: "draft" } })
        .sort({ year: -1, month: -1 })
        .lean();

    return NextResponse.json({
        assistant: { id: assistant._id, name: assistant.name, email: assistant.email },
        org: { id: org?._id, name: org?.name },
        rosters: rosters.map((r) => ({
            id: r._id,
            month: r.month,
            year: r.year,
            status: r.status,
            currentRound: r.currentRound,
        })),
    });
}
