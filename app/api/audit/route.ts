import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { AuditLog } from "@/lib/models/AuditLog";
import { requireAdmin } from "@/lib/auth";
import mongoose from "mongoose";

export async function GET(req: NextRequest) {
    return requireAdmin(req, async (request, admin) => {
        await connectDB();
        const rosterId = request.nextUrl.searchParams.get("rosterId");
        const query: Record<string, unknown> = { orgId: new mongoose.Types.ObjectId(admin.orgId) };
        if (rosterId) query.rosterId = new mongoose.Types.ObjectId(rosterId);
        const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(200).lean();
        return NextResponse.json({ logs });
    });
}
