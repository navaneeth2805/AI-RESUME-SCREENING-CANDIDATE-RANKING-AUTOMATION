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
  const { searchParams } = new URL(req.url);
  const ids = (searchParams.get("ids") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
  };
  if (id !== "all") {
    const job = await prisma.job.findFirst({
      where: { organizationId: auth.user.organizationId, OR: [{ id }, { jobId: id }] },
    });
    if (job) where.jobId = job.id;
  }
  if (ids.length > 0) {
    where.id = { in: ids };
  }

  const applications = await prisma.application.findMany({
    where,
    take: 5,
    orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    include: {
      candidate: true,
      job: true,
      resume: { select: { filename: true, extractionStatus: true, extractionMethod: true } },
    },
  });

  return NextResponse.json({ applications });
}
