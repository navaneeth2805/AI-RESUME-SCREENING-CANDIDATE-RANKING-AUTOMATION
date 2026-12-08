import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode"); // "demo" | "production" | "all"
  const demoFilter =
    mode === "demo" ? { isDemo: true } : mode === "production" ? { isDemo: false } : {};

  const orgId = auth.user.organizationId;

  const [
    totalJobs,
    activeJobs,
    totalCandidates,
    resumesReceived,
    resumesProcessed,
    awaitingReview,
    shortlistedCount,
    interviewsScheduled,
    applications,
    recentJobs,
    upcomingInterviews,
    recentExecutions,
    integrations,
    unresolvedErrors,
  ] = await Promise.all([
    prisma.job.count({ where: { organizationId: orgId, jobId: { not: "JOB-UNASSIGNED" }, ...demoFilter } }),
    prisma.job.count({ where: { organizationId: orgId, status: "ACTIVE", jobId: { not: "JOB-UNASSIGNED" }, ...demoFilter } }),
    prisma.candidate.count({ where: { organizationId: orgId, ...demoFilter } }),
    prisma.resume.count({ where: { organizationId: orgId, ...demoFilter } }),
    prisma.resume.count({ where: { organizationId: orgId, extractionStatus: "COMPLETED", ...demoFilter } }),
    prisma.application.count({ where: { organizationId: orgId, stage: "RECRUITER_REVIEW", ...demoFilter } }),
    prisma.application.count({ where: { organizationId: orgId, stage: "SHORTLISTED", ...demoFilter } }),
    prisma.interview.count({ where: { organizationId: orgId, status: { in: ["PROPOSED", "CONFIRMED"] }, ...demoFilter } }),
    prisma.application.findMany({
      where: { organizationId: orgId, ...demoFilter },
      orderBy: { createdAt: "desc" },
      include: {
        job: { select: { title: true, jobId: true } },
        candidate: { select: { id: true, fullName: true, email: true } },
      },
    }),
    prisma.job.findMany({
      where: { organizationId: orgId, jobId: { not: "JOB-UNASSIGNED" }, ...demoFilter },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { _count: { select: { applications: true } } },
    }),
    prisma.interview.findMany({
      where: { organizationId: orgId, status: { in: ["PROPOSED", "CONFIRMED"] }, ...demoFilter },
      orderBy: { interviewDate: "asc" },
      take: 5,
      include: {
        candidate: { select: { fullName: true } },
        job: { select: { title: true } },
      },
    }),
    prisma.workflowExecution.findMany({
      where: { organizationId: orgId },
      orderBy: { startedAt: "desc" },
      take: 6,
    }),
    prisma.integrationConfig.findMany({
      where: { organizationId: orgId },
      select: { provider: true, displayName: true, status: true, enabled: true },
    }),
    prisma.errorLog.count({ where: { organizationId: orgId, resolved: false } }),
  ]);

  // Build real chart series from database records
  const byDateMap = new Map<string, { date: string; applications: number; processed: number }>();
  for (const app of applications) {
    const day = app.createdAt.toISOString().slice(0, 10);
    const entry = byDateMap.get(day) || { date: day, applications: 0, processed: 0 };
    entry.applications += 1;
    if (app.processingStatus === "SCORED") entry.processed += 1;
    byDateMap.set(day, entry);
  }
  const applicationsOverTime = Array.from(byDateMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Score distribution buckets
  const scoreBuckets = [
    { range: "0-49%", count: 0 },
    { range: "50-69%", count: 0 },
    { range: "70-84%", count: 0 },
    { range: "85-100%", count: 0 },
  ];
  for (const app of applications) {
    if (app.matchScore === null) continue;
    if (app.matchScore < 50) scoreBuckets[0].count += 1;
    else if (app.matchScore < 70) scoreBuckets[1].count += 1;
    else if (app.matchScore < 85) scoreBuckets[2].count += 1;
    else scoreBuckets[3].count += 1;
  }

  // Stage funnel
  const stageCountsMap = new Map<string, number>();
  for (const app of applications) {
    stageCountsMap.set(app.stage, (stageCountsMap.get(app.stage) || 0) + 1);
  }
  const pipelineFunnel = Array.from(stageCountsMap.entries()).map(([stage, count]) => ({
    stage,
    count,
  }));

  // Job-wise distribution
  const jobDistMap = new Map<string, { job: string; count: number; avgScore: number; sum: number; scored: number }>();
  for (const app of applications) {
    const key = app.job?.jobId || app.jobTitle;
    const entry = jobDistMap.get(key) || {
      job: app.jobTitle.length > 22 ? `${app.jobTitle.slice(0, 20)}…` : app.jobTitle,
      count: 0,
      avgScore: 0,
      sum: 0,
      scored: 0,
    };
    entry.count += 1;
    if (app.matchScore !== null) {
      entry.sum += app.matchScore;
      entry.scored += 1;
      entry.avgScore = Math.round(entry.sum / entry.scored);
    }
    jobDistMap.set(key, entry);
  }

  const topMatches = [...applications]
    .filter((a) => a.matchScore !== null)
    .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0))
    .slice(0, 5);

  const pendingReviews = applications
    .filter((a) => a.stage === "RECRUITER_REVIEW" || a.processingStatus === "EXTRACTION_FAILED")
    .slice(0, 6);

  return NextResponse.json({
    kpis: {
      totalJobs,
      activeJobs,
      totalCandidates,
      resumesReceived,
      resumesProcessed,
      awaitingReview,
      shortlistedCount,
      interviewsScheduled,
    },
    charts: {
      applicationsOverTime,
      scoreDistribution: scoreBuckets,
      pipelineFunnel,
      jobDistribution: Array.from(jobDistMap.values()),
    },
    recentApplications: applications.slice(0, 6),
    recentJobs,
    topMatches,
    pendingReviews,
    upcomingInterviews,
    recentExecutions,
    systemHealth: {
      database: "CONNECTED",
      unresolvedErrors,
      integrations,
    },
  });
}
