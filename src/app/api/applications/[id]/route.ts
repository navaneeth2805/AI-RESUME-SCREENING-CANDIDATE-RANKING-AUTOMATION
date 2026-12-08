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
    include: {
      candidate: true,
      job: true,
      resume: true,
      stageHistory: { orderBy: { timestamp: "desc" } },
      reviewLogs: { orderBy: { timestamp: "desc" } },
      commsQueue: { orderBy: { createdAt: "desc" } },
      interviews: { orderBy: { interviewDate: "asc" } },
    },
  });

  if (!application) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  return NextResponse.json({ application });
}
