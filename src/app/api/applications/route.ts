import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const stage = searchParams.get("stage");
  const jobId = searchParams.get("jobId");
  const status = searchParams.get("processingStatus");
  const mode = searchParams.get("mode");
  const search = searchParams.get("search")?.trim();

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
  };
  if (stage && stage !== "ALL") where.stage = stage;
  if (jobId && jobId !== "ALL") where.jobId = jobId;
  if (status && status !== "ALL") where.processingStatus = status;
  if (mode === "demo") where.isDemo = true;
  if (mode === "production") where.isDemo = false;
  if (search) {
    where.OR = [
      { candidateName: { contains: search, mode: "insensitive" } },
      { jobTitle: { contains: search, mode: "insensitive" } },
      { applicationId: { contains: search, mode: "insensitive" } },
    ];
  }

  const applications = await prisma.application.findMany({
    where,
    orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    include: {
      candidate: { select: { id: true, candidateId: true, fullName: true, email: true, location: true } },
      job: { select: { id: true, jobId: true, title: true, department: true } },
      resume: { select: { id: true, filename: true, extractionStatus: true } },
    },
  });

  return NextResponse.json({ applications });
}
