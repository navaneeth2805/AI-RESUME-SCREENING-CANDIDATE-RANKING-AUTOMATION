import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const q = new URL(req.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ jobs: [], candidates: [], applications: [] });
  }

  const orgId = auth.user.organizationId;
  const [jobs, candidates, applications] = await Promise.all([
    prisma.job.findMany({
      where: {
        organizationId: orgId,
        jobId: { not: "JOB-UNASSIGNED" },
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { jobId: { contains: q, mode: "insensitive" } },
          { department: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, jobId: true, title: true, department: true, status: true },
    }),
    prisma.candidate.findMany({
      where: {
        organizationId: orgId,
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { candidateId: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, candidateId: true, fullName: true, email: true },
    }),
    prisma.application.findMany({
      where: {
        organizationId: orgId,
        OR: [
          { candidateName: { contains: q, mode: "insensitive" } },
          { jobTitle: { contains: q, mode: "insensitive" } },
          { applicationId: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, applicationId: true, candidateId: true, candidateName: true, jobTitle: true, matchScore: true },
    }),
  ]);

  return NextResponse.json({ jobs, candidates, applications });
}
