import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";
import { scanJobComplianceFlags } from "@/lib/security/fairness";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const job = await prisma.job.findFirst({
    where: {
      organizationId: auth.user.organizationId,
      OR: [{ id }, { jobId: id }],
    },
    include: {
      applications: {
        orderBy: [{ matchScore: "desc" }, { createdAt: "desc" }],
        include: { candidate: true, resume: true },
      },
      _count: { select: { applications: true, interviews: true } },
    },
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.job.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { jobId: id }] },
  });
  if (!existing) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};
  const editable = [
    "title",
    "department",
    "hiringManager",
    "location",
    "employmentType",
    "description",
    "status",
    "recruiterOwner",
    "minExperienceYears",
    "experienceDomain",
    "mandatorySkills",
    "preferredSkills",
    "requiredCertifications",
    "optionalRequirements",
    "responsibilitiesJson",
    "weightsJson",
    "requirementsJson",
    "needsClarification",
  ];

  for (const key of editable) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  if (body.applicationDeadline !== undefined) {
    data.applicationDeadline = body.applicationDeadline ? new Date(body.applicationDeadline) : null;
  }
  if (typeof body.description === "string" || typeof body.title === "string") {
    const flags = scanJobComplianceFlags(`${body.title || existing.title}\n${body.description || existing.description}`);
    data.complianceFlagsJson = flags.map((f) => `${f.term}: "${f.excerpt}" (${f.reason})`);
  }

  const updated = await prisma.job.update({
    where: { id: existing.id },
    data,
  });

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "JOB",
    entityId: updated.jobId,
    action: "JOB_UPDATED",
    details: { updatedFields: Object.keys(data) },
  });

  return NextResponse.json({ job: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "HR_MANAGER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.job.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { jobId: id }] },
  });
  if (!existing) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  // Soft-archive by default unless hard=true
  const hard = new URL(req.url).searchParams.get("hard") === "true";
  if (hard) {
    await prisma.job.delete({ where: { id: existing.id } });
  } else {
    await prisma.job.update({
      where: { id: existing.id },
      data: { status: "ARCHIVED" },
    });
  }

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "JOB",
    entityId: existing.jobId,
    action: hard ? "JOB_DELETED" : "JOB_ARCHIVED",
  });

  return NextResponse.json({ ok: true, archived: !hard });
}
