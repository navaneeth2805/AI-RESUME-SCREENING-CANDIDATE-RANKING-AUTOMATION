import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";
import { stripProhibitedFields } from "@/lib/security/fairness";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const candidate = await prisma.candidate.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { candidateId: id }] },
    include: {
      resumes: { orderBy: { receivedAt: "desc" } },
      applications: {
        orderBy: { createdAt: "desc" },
        include: {
          job: true,
          resume: true,
          stageHistory: { orderBy: { timestamp: "desc" } },
          reviewLogs: { orderBy: { timestamp: "desc" } },
          commsQueue: { orderBy: { createdAt: "desc" } },
          interviews: { orderBy: { interviewDate: "asc" } },
        },
      },
    },
  });

  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
  }

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      organizationId: auth.user.organizationId,
      OR: [
        { entityId: candidate.candidateId },
        { entityId: { in: candidate.applications.map((a) => a.applicationId) } },
      ],
    },
    orderBy: { timestamp: "desc" },
    take: 50,
  });

  return NextResponse.json({ candidate, auditLogs });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const candidate = await prisma.candidate.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { candidateId: id }] },
  });
  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.fullName !== undefined) data.fullName = body.fullName;
  if (body.email !== undefined) data.email = body.email ? String(body.email).toLowerCase() : null;
  if (body.phone !== undefined) data.phone = body.phone;
  if (body.location !== undefined) data.location = body.location;
  if (body.linkedinUrl !== undefined) data.linkedinUrl = body.linkedinUrl;
  if (body.githubUrl !== undefined) data.githubUrl = body.githubUrl;
  if (body.portfolioUrl !== undefined) data.portfolioUrl = body.portfolioUrl;
  if (body.identityReviewFlag !== undefined) data.identityReviewFlag = Boolean(body.identityReviewFlag);
  if (body.profileJson !== undefined) {
    data.profileJson = stripProhibitedFields(body.profileJson);
  }

  const updated = await prisma.candidate.update({
    where: { id: candidate.id },
    data,
  });

  if (body.fullName) {
    await prisma.application.updateMany({
      where: { candidateId: candidate.id },
      data: { candidateName: body.fullName },
    });
  }

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "CANDIDATE",
    entityId: candidate.candidateId,
    action: "CANDIDATE_CORRECTED",
    details: { updatedFields: Object.keys(data) },
  });

  return NextResponse.json({ candidate: updated });
}
