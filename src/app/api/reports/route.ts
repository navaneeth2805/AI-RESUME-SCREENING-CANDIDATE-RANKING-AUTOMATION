import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const reports = await prisma.report.findMany({
    where: { organizationId: auth.user.organizationId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return NextResponse.json({ reports });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const reportType = String(body.reportType || "WEEKLY");
  const now = new Date();
  const days = reportType === "DAILY" ? 1 : reportType === "MONTHLY" ? 30 : 7;
  const periodStart = new Date(now.getTime() - days * 86_400_000);

  const [applications, jobs, interviews, errors] = await Promise.all([
    prisma.application.findMany({
      where: { organizationId: auth.user.organizationId, createdAt: { gte: periodStart } },
      select: { stage: true, matchScore: true, jobTitle: true, sourceChannel: true, processingStatus: true },
    }),
    prisma.job.count({ where: { organizationId: auth.user.organizationId, status: "ACTIVE" } }),
    prisma.interview.count({ where: { organizationId: auth.user.organizationId, createdAt: { gte: periodStart } } }),
    prisma.errorLog.count({ where: { organizationId: auth.user.organizationId, createdAt: { gte: periodStart } } }),
  ]);

  const payloadJson = {
    generatedAt: now.toISOString(),
    periodDays: days,
    activeJobs: jobs,
    applicationsCount: applications.length,
    interviewsCount: interviews,
    errorsCount: errors,
    avgScore:
      applications.filter((a) => a.matchScore !== null).length > 0
        ? Math.round(
            applications.reduce((s, a) => s + (a.matchScore || 0), 0) /
              applications.filter((a) => a.matchScore !== null).length
          )
        : null,
  };

  const report = await prisma.report.create({
    data: {
      organizationId: auth.user.organizationId,
      reportType,
      title: `${reportType} Recruitment Report (${now.toISOString().slice(0, 10)})`,
      periodStart,
      periodEnd: now,
      payloadJson,
      generatedBy: auth.user.email,
    },
  });

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "REPORT",
    entityId: report.id,
    action: "REPORT_GENERATED",
    details: { reportType },
  });

  return NextResponse.json({ report }, { status: 201 });
}
