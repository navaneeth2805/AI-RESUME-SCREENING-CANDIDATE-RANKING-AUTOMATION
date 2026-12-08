import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { hashPassword } from "@/lib/auth/session";
import { recordAudit } from "@/services/audit.service";
import { Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const [organization, users] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: auth.user.organizationId },
    }),
    prisma.user.findMany({
      where: { organizationId: auth.user.organizationId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return NextResponse.json({ organization, users });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, "ADMIN");
  if (!auth.ok) return auth.response;

  const body = await req.json();

  if (body.createUser) {
    const { email, name, password, role, department } = body.createUser;
    const newUser = await prisma.user.create({
      data: {
        organizationId: auth.user.organizationId,
        email: String(email).trim().toLowerCase(),
        name,
        passwordHash: await hashPassword(password || "ChangeMe123!"),
        role: role || "RECRUITER",
        department: department || "Talent Acquisition",
      },
      select: { id: true, email: true, name: true, role: true, department: true, isActive: true },
    });

    await recordAudit({
      organizationId: auth.user.organizationId,
      actorId: auth.user.userId,
      actorName: auth.user.name,
      actorEmail: auth.user.email,
      entityType: "USER",
      entityId: newUser.id,
      action: "USER_CREATED",
      details: { email: newUser.email, role: newUser.role },
    });

    return NextResponse.json({ user: newUser }, { status: 201 });
  }

  if (body.updateUser) {
    const { id, role, isActive } = body.updateUser;
    const updatedUser = await prisma.user.update({
      where: { id, organizationId: auth.user.organizationId },
      data: {
        ...(role ? { role } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });
    await recordAudit({
      organizationId: auth.user.organizationId,
      actorId: auth.user.userId,
      actorName: auth.user.name,
      actorEmail: auth.user.email,
      entityType: "USER",
      entityId: updatedUser.id,
      action: "USER_UPDATED",
      details: { role: updatedUser.role, isActive: updatedUser.isActive },
    });
    return NextResponse.json({ user: updatedUser });
  }

  const org = await prisma.organization.findUnique({
    where: { id: auth.user.organizationId },
  });
  const mergedSettings = {
    ...((org?.settingsJson as Record<string, unknown>) || {}),
    ...(body.settingsJson || {}),
  };

  const updatedOrg = await prisma.organization.update({
    where: { id: auth.user.organizationId },
    data: {
      name: body.name || org?.name,
      settingsJson: mergedSettings as Prisma.InputJsonValue,
    },
  });

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "ORGANIZATION",
    entityId: updatedOrg.id,
    action: "SETTINGS_UPDATED",
    details: { updatedKeys: Object.keys(body.settingsJson || {}) },
  });

  return NextResponse.json({ organization: updatedOrg });
}
