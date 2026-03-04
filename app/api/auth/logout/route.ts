import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest, destroyAdminSession, clearSessionCookie, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
        await destroyAdminSession(token);
    }
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
}
