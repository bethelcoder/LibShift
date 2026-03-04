import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest } from "@/lib/auth";
import { Organization } from "@/lib/models/Organization";
import { connectDB } from "@/lib/db";

export async function GET(req: NextRequest) {
    const admin = await getAdminFromRequest(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const org = await Organization.findById(admin.orgId).lean();

    return NextResponse.json({
        admin: { id: admin._id, email: admin.email, orgId: admin.orgId, orgName: org?.name },
    });
}
