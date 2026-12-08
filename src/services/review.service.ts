import prisma from "@/lib/db/prisma";
import { PipelineStage, Prisma } from "@prisma/client";
import {
  RecruiterActionType,
  validateStageTransition,
} from "@/lib/pipeline/transitions";
import { dispatchN8nWebhook } from "@/lib/n8n/client";
import { recordAudit } from "@/services/audit.service";
import { createNotification } from "@/services/notification.service";

export interface RecruiterActionPayload {
  applicationDbId: string;
  action: RecruiterActionType;
  comments?: string;
  targetStage?: PipelineStage;
  recruiterOwner?: string;
  corrections?: {
    fullName?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedinUrl?: string;
    githubUrl?: string;
    portfolioUrl?: string;
  };
  interview?: {
    interviewerName: string;
    interviewerEmail: string;
    interviewDate: string;
    startTime: string;
    endTime: string;
    interviewType?: string;
    locationOrLink?: string;
    availabilityConfirmed?: boolean;
    notes?: string;
  };
  commApproval?: {
    commId: string;
    decision: "APPROVED" | "REJECTED";
  };
  requestInfoMessage?: {
    subject: string;
    body: string;
  };
}

export async function executeRecruiterAction(params: {
  organizationId: string;
  actor: { userId: string; name: string; email: string };
  payload: RecruiterActionPayload;
}) {
  const { organizationId, actor, payload } = params;

  const app = await prisma.application.findFirst({
    where: { id: payload.applicationDbId, organizationId },
    include: { candidate: true, job: true },
  });
  if (!app) {
    throw new Error("Application not found.");
  }

  const previousStage = app.stage;
  let nextStage: PipelineStage = app.stage;
  const comments = (payload.comments || "").trim();

  switch (payload.action) {
    case "view": {
      break;
    }

    case "add_note": {
      if (!comments) {
        throw new Error("Note comment cannot be empty.");
      }
      break;
    }

    case "mark_review": {
      nextStage = "RECRUITER_REVIEW";
      break;
    }

    case "shortlist": {
      const check = validateStageTransition(previousStage, "SHORTLISTED");
      if (!check.valid) throw new Error(check.reason);
      nextStage = "SHORTLISTED";
      break;
    }

    case "reject": {
      if (comments.length < 10) {
        throw new Error(
          "Human rejection requires a meaningful reason (at least 10 characters)."
        );
      }
      const check = validateStageTransition(previousStage, "HUMAN_REJECTED");
      if (!check.valid) throw new Error(check.reason);
      nextStage = "HUMAN_REJECTED";
      // Never generate or queue an automated rejection email!
      break;
    }

    case "withdraw": {
      const check = validateStageTransition(previousStage, "WITHDRAWN");
      if (!check.valid) throw new Error(check.reason);
      nextStage = "WITHDRAWN";
      break;
    }

    case "move_stage": {
      if (!payload.targetStage) {
        throw new Error("targetStage is required for move_stage.");
      }
      if (payload.targetStage === "HUMAN_REJECTED" && comments.length < 10) {
        throw new Error(
          "Moving to HUMAN_REJECTED requires a human recruiter reason (at least 10 characters)."
        );
      }
      const check = validateStageTransition(previousStage, payload.targetStage);
      if (!check.valid) throw new Error(check.reason);
      nextStage = payload.targetStage;
      break;
    }

    case "correct_extraction": {
      if (!payload.corrections) {
        throw new Error("Correction fields are required.");
      }
      const c = payload.corrections;
      await prisma.candidate.update({
        where: { id: app.candidateId },
        data: {
          fullName: c.fullName !== undefined ? c.fullName : app.candidate.fullName,
          email: c.email !== undefined ? (c.email ? c.email.toLowerCase() : null) : app.candidate.email,
          phone: c.phone !== undefined ? c.phone : app.candidate.phone,
          location: c.location !== undefined ? c.location : app.candidate.location,
          linkedinUrl: c.linkedinUrl !== undefined ? c.linkedinUrl : app.candidate.linkedinUrl,
          githubUrl: c.githubUrl !== undefined ? c.githubUrl : app.candidate.githubUrl,
          portfolioUrl: c.portfolioUrl !== undefined ? c.portfolioUrl : app.candidate.portfolioUrl,
        },
      });
      if (c.fullName) {
        await prisma.application.update({
          where: { id: app.id },
          data: { candidateName: c.fullName },
        });
      }
      break;
    }

    case "request_info": {
      if (!app.candidate.email) {
        throw new Error("Candidate has no email address on file; add/correct email first.");
      }
      const defaultSubject = `Clarification regarding your application for ${app.jobTitle}`;
      const defaultBody =
        payload.requestInfoMessage?.body ||
        comments ||
        `Hello ${app.candidate.fullName},\n\nThank you for applying for ${app.jobTitle}. Could you please clarify the following items from your application?\n\n${((app.clarificationsJson as string[]) || []).map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\nBest regards,\n${actor.name}`;

      await prisma.commsQueue.create({
        data: {
          organizationId,
          applicationId: app.id,
          candidateId: app.candidateId,
          recipientEmail: app.candidate.email,
          recipientName: app.candidate.fullName,
          commType: "REQUEST_INFO",
          subject: payload.requestInfoMessage?.subject || defaultSubject,
          body: defaultBody,
          status: "PENDING_APPROVAL",
          createdBy: actor.email,
        },
      });

      await createNotification({
        organizationId,
        type: "COMM_PENDING_APPROVAL",
        title: "Communication Queued for Approval",
        message: `Info request for ${app.candidate.fullName} requires recruiter approval before sending.`,
        link: `/candidates/${app.candidateId}?applicationId=${app.id}`,
      });
      break;
    }

    case "propose_interview":
    case "confirm_interview": {
      if (!payload.interview) {
        throw new Error("Interview details are required.");
      }
      const iv = payload.interview;
      const isConfirm = payload.action === "confirm_interview";
      if (isConfirm && (!iv.availabilityConfirmed || !iv.startTime || !iv.endTime)) {
        throw new Error(
          "confirm_interview requires availabilityConfirmed=true plus confirmed startTime and endTime."
        );
      }

      if (isConfirm) {
        const check = validateStageTransition(previousStage, "INTERVIEW_SCHEDULED");
        if (!check.valid) throw new Error(check.reason);
        nextStage = "INTERVIEW_SCHEDULED";
      }

      await prisma.interview.create({
        data: {
          organizationId,
          applicationId: app.id,
          candidateId: app.candidateId,
          jobId: app.jobId,
          interviewerName: iv.interviewerName,
          interviewerEmail: iv.interviewerEmail,
          interviewDate: new Date(iv.interviewDate),
          startTime: iv.startTime,
          endTime: iv.endTime,
          interviewType: iv.interviewType || "VIDEO",
          status: isConfirm ? "CONFIRMED" : "PROPOSED",
          availabilityConfirmed: Boolean(iv.availabilityConfirmed),
          locationOrLink: iv.locationOrLink || null,
          notes: iv.notes || comments || null,
        },
      });
      break;
    }

    case "approve_comm": {
      if (!payload.commApproval) {
        throw new Error("commApproval details are required.");
      }
      const comm = await prisma.commsQueue.findFirst({
        where: { id: payload.commApproval.commId, organizationId },
      });
      if (!comm) throw new Error("Queued communication not found.");

      const decision = payload.commApproval.decision;
      await prisma.commsQueue.update({
        where: { id: comm.id },
        data: {
          status: decision,
          approvedBy: actor.email,
          approvedAt: new Date(),
        },
      });
      break;
    }
  }

  // Update application stage / recruiter owner if changed
  if (nextStage !== previousStage || payload.recruiterOwner) {
    await prisma.application.update({
      where: { id: app.id },
      data: {
        stage: nextStage,
        recruiterOwner: payload.recruiterOwner || app.recruiterOwner || actor.email,
      },
    });
  }

  if (nextStage !== previousStage) {
    await prisma.stageHistory.create({
      data: {
        organizationId,
        applicationId: app.id,
        fromStage: previousStage,
        toStage: nextStage,
        changedByName: actor.name,
        changedByEmail: actor.email,
        reason: comments || `Action: ${payload.action}`,
      },
    });
  }

  const reviewLog = await prisma.reviewLog.create({
    data: {
      organizationId,
      applicationId: app.id,
      reviewerName: actor.name,
      reviewerEmail: actor.email,
      action: payload.action,
      comments: comments || null,
      previousStatus: previousStage,
      newStatus: nextStage,
      metadataJson: (payload.corrections || payload.interview || {}) as Prisma.InputJsonValue,
    },
  });

  await recordAudit({
    organizationId,
    actorId: actor.userId,
    actorName: actor.name,
    actorEmail: actor.email,
    entityType: "APPLICATION",
    entityId: app.applicationId,
    action: `REVIEW_${payload.action.toUpperCase()}`,
    details: {
      previousStage,
      nextStage,
      comments: comments || null,
    },
  });

  // Trigger WF08 Review & Pipeline Actions webhook
  const webhookResult = await dispatchN8nWebhook({
    organizationId,
    workflowKey: "wf08-5",
    idempotencyKey: `review-${reviewLog.id}`,
    payload: {
      application_id: app.applicationId,
      action: payload.action,
      comments,
      previous_stage: previousStage,
      new_stage: nextStage,
      reviewer: { name: actor.name, email: actor.email },
    },
  });

  return {
    applicationId: app.id,
    previousStage,
    newStage: nextStage,
    reviewLog,
    webhookResult,
  };
}
