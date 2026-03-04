import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Assistant } from "@/lib/models/Assistant";
import { requireAdmin } from "@/lib/auth";
import crypto from "crypto";

const BulkCreateSchema = z.object({
    assistants: z.array(
        z.object({
            name: z.string().min(1),
            email: z.string().email().optional(),
        })
    ).min(1),
});

export async function POST(req: NextRequest) {
    return requireAdmin(req, async (request, admin) => {
        try {
            const body = await request.json();
            const parsed = BulkCreateSchema.safeParse(body);
            if (!parsed.success)
                return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

            await connectDB();

            const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

            const created = await Promise.all(
                parsed.data.assistants.map(async (a) => {
                    const inviteToken = crypto.randomBytes(24).toString("hex");
                    const assistant = await Assistant.create({
                        orgId: admin.orgId,
                        name: a.name,
                        email: a.email,
                        inviteToken,
                    });
                    return {
                        id: assistant._id,
                        name: assistant.name,
                        email: assistant.email,
                        inviteToken,
                        inviteLink: `${BASE_URL}/r?token=${inviteToken}`,
                    };
                })
            );

            return NextResponse.json({ ok: true, assistants: created }, { status: 201 });
        } catch (err) {
            console.error(err);
            return NextResponse.json({ error: "Internal server error" }, { status: 500 });
        }
    });
}

export async function GET(req: NextRequest) {
    return requireAdmin(req, async (_, admin) => {
        await connectDB();
        const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
        const assistants = await Assistant.find({ orgId: admin.orgId }).sort({ createdAt: -1 }).lean();
        return NextResponse.json({
            assistants: assistants.map((a) => ({
                ...a,
                inviteLink: `${BASE_URL}/r?token=${a.inviteToken}`,
            })),
        });
    });
}
