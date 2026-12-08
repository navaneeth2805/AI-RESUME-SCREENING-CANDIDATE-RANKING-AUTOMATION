import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";
import { createNotification } from "@/services/notification.service";
import { validateStageTransition } from "@/lib/pipeline/transitions";

const CreateInterviewSchema = z.object({
  applicationId: z.string().min(1),
  interviewerName: z.string().min(2),
  interviewerEmail: z.string().email(),
  interviewDate: z.string(),
  startTime: z.string().min(2),
  endTime: z.string().min(2),
  interviewType: z.enum(["VIDEO", "PHONE", "ONSITE", "TECHNICAL", "PANEL"]).default("VIDEO"),
  availabilityConfirmed: z.boolean().default(false),
  locationOrLink: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const mode = searchParams.get("mode");

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
  };
  if (status && status !== "ALL") where.status = status;
  if (mode === "demo") where.isDemo = true;
  if (mode === "production") where.isDemo = false;

  const interviews = await prisma.interview.findMany({
    where,
    orderBy: { interviewDate: "asc" },
    include: {
      candidate: { select: { id: true, candidateId: true, fullName: true, email: true } },
      job: { select: { id: true, jobId: true, title: true, department: true } },
      application: { select: { id: true, applicationId: true, stage: true, matchScore: true } },
    },
  });

  return NextResponse.json({ interviews });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = CreateInterviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid interview data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const app = await prisma.application.findFirst({
      where: { id: parsed.data.applicationId, organizationId: auth.user.organizationId },
      include: { candidate: true, job: true },
    });
    if (!app) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const isConfirm = parsed.data.availabilityConfirmed;
    if (isConfirm) {
      const check = validateStageTransition(app.stage, "INTERVIEW_SCHEDULED");
      if (!check.valid) {
        return NextResponse.json({ error: check.reason }, { status: 422 });
      }
    }

    // Check if Google Calendar integration is connected; never fabricate a real Google event ID
    const gcal = await prisma.integrationConfig.findUnique({
      where: {
        organizationId_provider: {
          organizationId: auth.user.organizationId,
          provider: "GOOGLE_CALENDAR",
        },
      },
    });
    const calendarEventId =
      isConfirm && gcal?.enabled && gcal?.status === "CONNECTED"
        ? `gcal-pending-sync-${Date.now()}`
        : null;

    const interview = await prisma.interview.create({
      data: {
        organizationId: auth.user.organizationId,
        applicationId: app.id,
        candidateId: app.candidateId,
        jobId: app.jobId,
        interviewerName: parsed.data.interviewerName,
        interviewerEmail: parsed.data.interviewerEmail,
        interviewDate: new Date(parsed.data.interviewDate),
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        interviewType: parsed.data.interviewType,
        status: isConfirm ? "CONFIRMED" : "PROPOSED",
        availabilityConfirmed: isConfirm,
        locationOrLink: parsed.data.locationOrLink || null,
        calendarEventId,
        notes: parsed.data.notes || null,
      },
    });

    if (isConfirm && app.stage !== "INTERVIEW_SCHEDULED") {
      await prisma.application.update({
        where: { id: app.id },
        data: { stage: "INTERVIEW_SCHEDULED" },
      });
      await prisma.stageHistory.create({
        data: {
          organizationId: auth.user.organizationId,
          applicationId: app.id,
          fromStage: app.stage,
          toStage: "INTERVIEW_SCHEDULED",
          changedByName: auth.user.name,
          changedByEmail: auth.user.email,
          reason: `Interview confirmed with ${parsed.data.interviewerName}`,
        },
      });
    }

    await recordAudit({
      organizationId: auth.user.organizationId,
      actorId: auth.user.userId,
      actorName: auth.user.name,
      actorEmail: auth.user.email,
      entityType: "INTERVIEW",
      entityId: interview.id,
      action: isConfirm ? "INTERVIEW_CONFIRMED" : "INTERVIEW_PROPOSED",
      details: {
        applicationId: app.applicationId,
        interviewerEmail: parsed.data.interviewerEmail,
        interviewDate: parsed.data.interviewDate,
      },
    });

    await createNotification({
      organizationId: auth.user.organizationId,
      type: "INTERVIEW",
      title: isConfirm ? "Interview Confirmed" : "Interview Proposed",
      message: `${app.candidate.fullName} — ${app.job.title} on ${parsed.data.interviewDate} (${parsed.data.startTime}-${parsed.data.endTime}).`,
      link: `/interviews`,
    });

    return NextResponse.json({ interview }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create interview." },
      { status: 500 }
    );
  }
}
