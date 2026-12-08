import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const notifications = await prisma.notification.findMany({
    where: {
      organizationId: auth.user.organizationId,
      OR: [{ userId: null }, { userId: auth.user.userId }],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  if (body.markAllRead) {
    await prisma.notification.updateMany({
      where: { organizationId: auth.user.organizationId, read: false },
      data: { read: true },
    });
  } else if (body.id) {
    await prisma.notification.updateMany({
      where: { id: body.id, organizationId: auth.user.organizationId },
      data: { read: true },
    });
  }

  return NextResponse.json({ ok: true });
}
