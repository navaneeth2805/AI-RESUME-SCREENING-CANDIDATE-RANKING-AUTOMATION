import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const mode = searchParams.get("mode");

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
  };
  if (status && status !== "ALL") where.extractionStatus = status;
  if (mode === "demo") where.isDemo = true;
  if (mode === "production") where.isDemo = false;

  const resumes = await prisma.resume.findMany({
    where,
    orderBy: { receivedAt: "desc" },
    include: {
      candidate: { select: { id: true, candidateId: true, fullName: true, email: true } },
      applications: {
        select: {
          id: true,
          applicationId: true,
          jobId: true,
          jobTitle: true,
          stage: true,
          processingStatus: true,
          matchScore: true,
          duplicateStatus: true,
          injectionSuspected: true,
        },
      },
    },
  });

  return NextResponse.json({ resumes });
}
