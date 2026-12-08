import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import prisma from "@/lib/db/prisma";

export const SESSION_COOKIE_NAME = "wf08_session";

export interface SessionUser {
  userId: string;
  organizationId: string;
  organizationName: string;
  email: string;
  name: string;
  role: UserRole;
}

function getAuthSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || "wf08-development-secret-change-in-production-32ch";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    userId: user.userId,
    organizationId: user.organizationId,
    organizationName: user.organizationName,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (!payload.userId || !payload.organizationId || !payload.email || !payload.role) {
      return null;
    }
    return {
      userId: String(payload.userId),
      organizationId: String(payload.organizationId),
      organizationName: String(payload.organizationName || "WF08 Recruitment"),
      email: String(payload.email),
      name: String(payload.name || payload.email),
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  // Verify user still exists and is active
  const dbUser = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: { id: true, isActive: true, role: true, name: true, email: true, organizationId: true },
  });
  if (!dbUser || !dbUser.isActive) return null;

  return {
    ...parsed,
    role: dbUser.role,
    name: dbUser.name,
    email: dbUser.email,
  };
}

export async function getSessionFromRequest(req: NextRequest): Promise<SessionUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: { id: true, isActive: true, role: true, name: true, email: true, organizationId: true },
  });
  if (!dbUser || !dbUser.isActive) return null;

  return {
    ...parsed,
    role: dbUser.role,
    name: dbUser.name,
    email: dbUser.email,
  };
}
