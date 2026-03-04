import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { AdminUser } from "@/lib/models/AdminUser";
import { Organization } from "@/lib/models/Organization";
import { createAdminSession, setSessionCookie } from "@/lib/auth";

const LoginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = LoginSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }
        const { email, password } = parsed.data;

        await connectDB();

        const admin = await AdminUser.findOne({ email }).lean();
        if (!admin) {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        const valid = await bcrypt.compare(password, admin.passwordHash);
        if (!valid) {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        const org = await Organization.findById(admin.orgId).lean();
        const token = await createAdminSession(admin._id.toString());

        const res = NextResponse.json({
            ok: true,
            admin: { id: admin._id, email: admin.email, orgId: admin.orgId, orgName: org?.name },
        });
        setSessionCookie(res, token);
        return res;
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
