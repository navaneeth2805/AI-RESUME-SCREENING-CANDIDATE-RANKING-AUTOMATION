import { NextRequest, NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getSessionFromRequest, SessionUser } from "./session";

const ROLE_WEIGHT: Record<UserRole, number> = {
  VIEWER: 1,
  RECRUITER: 2,
  HR_MANAGER: 3,
  ADMIN: 4,
};

export function hasMinRole(role: UserRole, minRole: UserRole): boolean {
  return ROLE_WEIGHT[role] >= ROLE_WEIGHT[minRole];
}

export async function requireAuth(
  req: NextRequest,
  minRole: UserRole = "VIEWER"
): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getSessionFromRequest(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  if (!hasMinRole(user.role, minRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Insufficient permissions. Requires ${minRole} role.` },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}

// Simple in-memory sliding window rate limiter for sensitive API routes
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return { allowed: true, remaining: maxRequests - timestamps.length };
}
