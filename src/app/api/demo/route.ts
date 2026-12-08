import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "ADMIN");
  if (!auth.ok) return auth.response;

  const { action } = await req.json();
  const orgId = auth.user.organizationId;

  if (action === "clear_demo") {
    await prisma.$transaction([
      prisma.interview.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.commsQueue.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.notification.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.analyticsEvent.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.report.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.application.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.resume.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.candidate.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
      prisma.job.deleteMany({ where: { organizationId: orgId, isDemo: true } }),
    ]);

    await recordAudit({
      organizationId: orgId,
      actorId: auth.user.userId,
      actorName: auth.user.name,
      actorEmail: auth.user.email,
      entityType: "SYSTEM",
      entityId: orgId,
      action: "DEMO_DATA_CLEARED",
    });

    return NextResponse.json({ ok: true, message: "All demo records safely removed." });
  }

  return NextResponse.json({ error: "Unsupported demo action." }, { status: 400 });
}
