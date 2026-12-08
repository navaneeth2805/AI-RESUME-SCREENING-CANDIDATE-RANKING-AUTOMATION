import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const entityType = searchParams.get("entityType");
  const search = searchParams.get("search")?.trim();
  const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") || 100)));

  const where: Record<string, unknown> = { organizationId: auth.user.organizationId };
  if (entityType && entityType !== "ALL") where.entityType = entityType;
  if (search) {
    where.OR = [
      { actorName: { contains: search, mode: "insensitive" } },
      { action: { contains: search, mode: "insensitive" } },
      { entityId: { contains: search, mode: "insensitive" } },
    ];
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { timestamp: "desc" },
    take: limit,
  });

  return NextResponse.json({ logs });
}
