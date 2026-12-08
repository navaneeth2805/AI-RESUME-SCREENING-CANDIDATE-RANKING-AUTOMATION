import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { getMatchDescriptor } from "@/lib/scoring/engine";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const skillFilter = searchParams.get("skill")?.trim().toLowerCase();
  const minExp = Number(searchParams.get("minExp") || 0);
  const processingStatus = searchParams.get("processingStatus");
  const search = searchParams.get("search")?.trim().toLowerCase();

  const job =
    id === "all"
      ? null
      : await prisma.job.findFirst({
          where: { organizationId: auth.user.organizationId, OR: [{ id }, { jobId: id }] },
        });

  if (id !== "all" && !job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
  };
  if (job) where.jobId = job.id;
  if (processingStatus && processingStatus !== "ALL") {
    where.processingStatus = processingStatus;
  }

  const apps = await prisma.application.findMany({
    where,
    orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
    include: {
      candidate: true,
      job: { select: { id: true, jobId: true, title: true, department: true } },
      resume: { select: { id: true, resumeId: true, filename: true, extractionStatus: true } },
    },
  });

  const filtered = apps.filter((a) => {
    if (search) {
      const hay = `${a.candidateName} ${a.candidate.email || ""} ${a.jobTitle}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (skillFilter) {
      const skills = ((a.matchingSkills as string[]) || []).map((s) => s.toLowerCase());
      if (!skills.some((s) => s.includes(skillFilter))) return false;
    }
    if (minExp > 0) {
      const expl = (a.scoreExplanationsJson || {}) as { experience_months?: number };
      const yrs = (expl.experience_months || 0) / 12;
      if (yrs < minExp) return false;
    }
    return true;
  });

  const ranked = filtered.map((app, index) => ({
    rank: index + 1,
    ...app,
    descriptor: getMatchDescriptor(app.matchScore),
  }));

  return NextResponse.json({
    job,
    advisory_notice:
      "Match scores are advisory job-relevance evidence only, not predictions of job performance or hiring decisions.",
    candidates: ranked,
  });
}
