import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { AdminUser } from "@/lib/models/AdminUser";
import { Organization } from "@/lib/models/Organization";
import { createAdminSession, setSessionCookie } from "@/lib/auth";

const RegisterSchema = z.object({
    orgName: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(8),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = RegisterSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const { orgName, email, password } = parsed.data;

        await connectDB();

        const existing = await AdminUser.findOne({ email }).lean();
        if (existing) {
            return NextResponse.json({ error: "Email already registered" }, { status: 409 });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        // Create org with a temp placeholder for createdByAdminId
        const tempId = new mongoose.Types.ObjectId();
        const org = new Organization({ name: orgName, createdByAdminId: tempId });
        await org.save();

        // Create admin
        const admin = await AdminUser.create({ orgId: org._id, email, passwordHash });

        // Link org back to the actual admin
        org.createdByAdminId = admin._id as mongoose.Types.ObjectId;
        await org.save();

        // Create session
        const token = await createAdminSession(admin._id.toString());
        const res = NextResponse.json({
            ok: true,
            admin: { id: admin._id, email: admin.email, orgId: org._id, orgName: org.name },
        });
        setSessionCookie(res, token);
        return res;
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
