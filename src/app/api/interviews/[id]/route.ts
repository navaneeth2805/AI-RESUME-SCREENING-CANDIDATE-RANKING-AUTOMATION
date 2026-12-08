import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.interview.findFirst({
    where: { id, organizationId: auth.user.organizationId },
    include: { application: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Interview not found." }, { status: 404 });
  }

  const body = await req.json();
  if (body.status === "CONFIRMED" && !body.availabilityConfirmed && !existing.availabilityConfirmed) {
    return NextResponse.json(
      { error: "Confirming an interview requires availabilityConfirmed=true." },
      { status: 422 }
    );
  }

  const updated = await prisma.interview.update({
    where: { id: existing.id },
    data: {
      status: body.status ?? existing.status,
      availabilityConfirmed:
        body.availabilityConfirmed !== undefined
          ? Boolean(body.availabilityConfirmed)
          : existing.availabilityConfirmed,
      interviewDate: body.interviewDate ? new Date(body.interviewDate) : existing.interviewDate,
      startTime: body.startTime ?? existing.startTime,
      endTime: body.endTime ?? existing.endTime,
      interviewerName: body.interviewerName ?? existing.interviewerName,
      interviewerEmail: body.interviewerEmail ?? existing.interviewerEmail,
      locationOrLink: body.locationOrLink ?? existing.locationOrLink,
      notes: body.notes !== undefined ? body.notes : existing.notes,
    },
  });

  if (body.status === "COMPLETED" && existing.application.stage === "INTERVIEW_SCHEDULED") {
    await prisma.application.update({
      where: { id: existing.applicationId },
      data: { stage: "INTERVIEW_COMPLETED" },
    });
    await prisma.stageHistory.create({
      data: {
        organizationId: auth.user.organizationId,
        applicationId: existing.applicationId,
        fromStage: "INTERVIEW_SCHEDULED",
        toStage: "INTERVIEW_COMPLETED",
        changedByName: auth.user.name,
        changedByEmail: auth.user.email,
        reason: "Interview marked completed",
      },
    });
  }

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "INTERVIEW",
    entityId: updated.id,
    action: "INTERVIEW_UPDATED",
    details: { status: updated.status },
  });

  return NextResponse.json({ interview: updated });
}
