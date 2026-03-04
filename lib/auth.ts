import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { AdminSession } from "@/lib/models/AdminSession";
import { AdminUser, IAdminUser } from "@/lib/models/AdminUser";
import crypto from "crypto";

export const SESSION_COOKIE = "sf_session";
export const SESSION_DURATION_DAYS = 7;

/**
 * Creates a new admin session and returns the session token.
 */
export async function createAdminSession(adminId: string): Promise<string> {
    await connectDB();
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);
    await AdminSession.create({ adminId, sessionToken: token, expiresAt });
    return token;
}

/**
 * Destroys a session by token.
 */
export async function destroyAdminSession(token: string): Promise<void> {
    await connectDB();
    await AdminSession.deleteOne({ sessionToken: token });
}

/**
 * Resolves the current admin from the session cookie.
 * Returns null if not authenticated or session expired.
 */
export async function getAdminFromRequest(
    req: NextRequest
): Promise<IAdminUser | null> {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    return resolveAdminToken(token);
}

export async function resolveAdminToken(token: string): Promise<IAdminUser | null> {
    await connectDB();
    const session = await AdminSession.findOne({
        sessionToken: token,
        expiresAt: { $gt: new Date() },
    }).lean();
    if (!session) return null;
    const admin = await AdminUser.findById(session.adminId).lean();
    return admin || null;
}

/**
 * Server-component helper — reads cookie from next/headers.
 */
export async function getAdminFromCookies(): Promise<IAdminUser | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    return resolveAdminToken(token);
}

/**
 * Route handler middleware. Returns 401 or calls next.
 */
export async function requireAdmin(
    req: NextRequest,
    handler: (req: NextRequest, admin: IAdminUser) => Promise<NextResponse>
): Promise<NextResponse> {
    const admin = await getAdminFromRequest(req);
    if (!admin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return handler(req, admin);
}

/**
 * Sets session cookie on a NextResponse.
 */
export function setSessionCookie(res: NextResponse, token: string): void {
    res.cookies.set(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60,
        secure: process.env.NODE_ENV === "production",
    });
}

/**
 * Clears session cookie on a NextResponse.
 */
export function clearSessionCookie(res: NextResponse): void {
    res.cookies.set(SESSION_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });
}
