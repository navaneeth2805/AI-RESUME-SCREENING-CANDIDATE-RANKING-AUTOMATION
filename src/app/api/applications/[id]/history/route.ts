import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const application = await prisma.application.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { applicationId: id }] },
  });
  if (!application) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  const [stageHistory, reviewLogs, auditLogs] = await Promise.all([
    prisma.stageHistory.findMany({
      where: { applicationId: application.id },
      orderBy: { timestamp: "desc" },
    }),
    prisma.reviewLog.findMany({
      where: { applicationId: application.id },
      orderBy: { timestamp: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { organizationId: auth.user.organizationId, entityId: application.applicationId },
      orderBy: { timestamp: "desc" },
    }),
  ]);

  return NextResponse.json({ stageHistory, reviewLogs, auditLogs });
}
