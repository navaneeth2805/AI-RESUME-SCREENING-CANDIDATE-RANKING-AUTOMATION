import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get("jobId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const mode = searchParams.get("mode");

  const orgId = auth.user.organizationId;
  const appWhere: Record<string, unknown> = { organizationId: orgId };
  if (jobId && jobId !== "ALL") appWhere.jobId = jobId;
  if (mode === "demo") appWhere.isDemo = true;
  if (mode === "production") appWhere.isDemo = false;
  if (from || to) {
    appWhere.createdAt = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    };
  }

  const [applications, resumes, interviews, reviewLogs, executions, jobs] = await Promise.all([
    prisma.application.findMany({
      where: appWhere,
      include: { job: { select: { title: true, jobId: true } } },
    }),
    prisma.resume.findMany({
      where: {
        organizationId: orgId,
        ...(mode === "demo" ? { isDemo: true } : mode === "production" ? { isDemo: false } : {}),
      },
    }),
    prisma.interview.findMany({
      where: {
        organizationId: orgId,
        ...(jobId && jobId !== "ALL" ? { jobId } : {}),
      },
    }),
    prisma.reviewLog.findMany({
      where: { organizationId: orgId },
      orderBy: { timestamp: "desc" },
      take: 200,
    }),
    prisma.workflowExecution.findMany({
      where: { organizationId: orgId },
      orderBy: { startedAt: "desc" },
      take: 200,
    }),
    prisma.job.findMany({
      where: { organizationId: orgId, jobId: { not: "JOB-UNASSIGNED" } },
      select: { id: true, jobId: true, title: true },
    }),
  ]);

  const byDate = new Map<string, number>();
  const byJob = new Map<string, number>();
  const byStage = new Map<string, number>();
  const bySource = new Map<string, number>();
  const scoreBuckets = [
    { bucket: "0-49", count: 0 },
    { bucket: "50-69", count: 0 },
    { bucket: "70-84", count: 0 },
    { bucket: "85-100", count: 0 },
  ];

  for (const a of applications) {
    const d = a.createdAt.toISOString().slice(0, 10);
    byDate.set(d, (byDate.get(d) || 0) + 1);
    byJob.set(a.jobTitle, (byJob.get(a.jobTitle) || 0) + 1);
    byStage.set(a.stage, (byStage.get(a.stage) || 0) + 1);
    bySource.set(a.sourceChannel, (bySource.get(a.sourceChannel) || 0) + 1);
    if (a.matchScore !== null) {
      if (a.matchScore < 50) scoreBuckets[0].count += 1;
      else if (a.matchScore < 70) scoreBuckets[1].count += 1;
      else if (a.matchScore < 85) scoreBuckets[2].count += 1;
      else scoreBuckets[3].count += 1;
    }
  }

  const processingBreakdown = {
    COMPLETED: resumes.filter((r) => r.extractionStatus === "COMPLETED").length,
    FAILED: resumes.filter((r) => r.extractionStatus === "FAILED").length,
    PENDING: resumes.filter((r) => r.extractionStatus === "PENDING" || r.extractionStatus === "PROCESSING").length,
  };

  const recruiterActivityMap = new Map<string, number>();
  for (const log of reviewLogs) {
    recruiterActivityMap.set(log.reviewerName, (recruiterActivityMap.get(log.reviewerName) || 0) + 1);
  }

  const automationStats = {
    SUCCESS: executions.filter((e) => e.status === "SUCCESS").length,
    FAILED: executions.filter((e) => e.status === "FAILED").length,
    NOT_CONFIGURED: executions.filter((e) => e.status === "NOT_CONFIGURED").length,
  };

  return NextResponse.json({
    summary: {
      totalApplications: applications.length,
      avgMatchScore:
        applications.filter((a) => a.matchScore !== null).length > 0
          ? Math.round(
              applications.reduce((s, a) => s + (a.matchScore || 0), 0) /
                applications.filter((a) => a.matchScore !== null).length
            )
          : 0,
      totalInterviews: interviews.length,
      reviewActions: reviewLogs.length,
    },
    charts: {
      applicationsByDate: Array.from(byDate.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count })),
      applicationsByJob: Array.from(byJob.entries()).map(([job, count]) => ({ job, count })),
      stageDistribution: Array.from(byStage.entries()).map(([stage, count]) => ({ stage, count })),
      sourceDistribution: Array.from(bySource.entries()).map(([source, count]) => ({ source, count })),
      processingBreakdown: Object.entries(processingBreakdown).map(([status, count]) => ({ status, count })),
      scoreDistribution: scoreBuckets,
      recruiterActivity: Array.from(recruiterActivityMap.entries()).map(([recruiter, actions]) => ({
        recruiter,
        actions,
      })),
      automationStats,
    },
    jobs,
  });
}
