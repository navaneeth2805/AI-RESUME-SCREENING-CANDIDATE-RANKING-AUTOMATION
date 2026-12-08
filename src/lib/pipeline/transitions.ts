import { PipelineStage } from "@prisma/client";

export const ALL_PIPELINE_STAGES: PipelineStage[] = [
  "APPLICATION_RECEIVED",
  "RESUME_PROCESSING",
  "PROFILE_READY",
  "RECRUITER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_COMPLETED",
  "ASSESSMENT_PENDING",
  "OFFER_STAGE",
  "HIRED",
  "HUMAN_REJECTED",
  "WITHDRAWN",
];

export const STAGE_LABELS: Record<PipelineStage, string> = {
  APPLICATION_RECEIVED: "Application Received",
  RESUME_PROCESSING: "Resume Processing",
  PROFILE_READY: "Profile Ready",
  RECRUITER_REVIEW: "Recruiter Review",
  SHORTLISTED: "Shortlisted",
  INTERVIEW_SCHEDULED: "Interview Scheduled",
  INTERVIEW_COMPLETED: "Interview Completed",
  ASSESSMENT_PENDING: "Assessment Pending",
  OFFER_STAGE: "Offer Stage",
  HIRED: "Hired",
  HUMAN_REJECTED: "Human Rejected",
  WITHDRAWN: "Withdrawn",
};

/**
 * Valid transitions enforced on the backend (matching docs/SETUP.md & TEST_REPORT.md).
 * Notably, illegal jumps such as RECRUITER_REVIEW -> HIRED are strictly blocked.
 */
export const ALLOWED_STAGE_TRANSITIONS: Record<PipelineStage, PipelineStage[]> = {
  APPLICATION_RECEIVED: ["RESUME_PROCESSING", "RECRUITER_REVIEW", "WITHDRAWN"],
  RESUME_PROCESSING: ["PROFILE_READY", "RECRUITER_REVIEW", "WITHDRAWN"],
  PROFILE_READY: ["RECRUITER_REVIEW", "SHORTLISTED", "HUMAN_REJECTED", "WITHDRAWN"],
  RECRUITER_REVIEW: [
    "SHORTLISTED",
    "INTERVIEW_SCHEDULED",
    "ASSESSMENT_PENDING",
    "HUMAN_REJECTED",
    "WITHDRAWN",
  ],
  SHORTLISTED: [
    "RECRUITER_REVIEW",
    "INTERVIEW_SCHEDULED",
    "ASSESSMENT_PENDING",
    "OFFER_STAGE",
    "HUMAN_REJECTED",
    "WITHDRAWN",
  ],
  INTERVIEW_SCHEDULED: [
    "INTERVIEW_COMPLETED",
    "SHORTLISTED",
    "HUMAN_REJECTED",
    "WITHDRAWN",
  ],
  INTERVIEW_COMPLETED: [
    "INTERVIEW_SCHEDULED",
    "ASSESSMENT_PENDING",
    "OFFER_STAGE",
    "SHORTLISTED",
    "HUMAN_REJECTED",
    "WITHDRAWN",
  ],
  ASSESSMENT_PENDING: [
    "INTERVIEW_SCHEDULED",
    "OFFER_STAGE",
    "SHORTLISTED",
    "HUMAN_REJECTED",
    "WITHDRAWN",
  ],
  OFFER_STAGE: ["HIRED", "HUMAN_REJECTED", "WITHDRAWN"],
  HIRED: [],
  HUMAN_REJECTED: ["RECRUITER_REVIEW"],
  WITHDRAWN: ["RECRUITER_REVIEW"],
};

export function validateStageTransition(
  fromStage: PipelineStage,
  toStage: PipelineStage
): { valid: boolean; reason?: string } {
  if (fromStage === toStage) {
    return { valid: true };
  }
  const allowed = ALLOWED_STAGE_TRANSITIONS[fromStage] || [];
  if (!allowed.includes(toStage)) {
    return {
      valid: false,
      reason: `Illegal stage transition from ${fromStage} to ${toStage}. Allowed targets: ${allowed.join(", ") || "none"}.`,
    };
  }
  return { valid: true };
}

export const RECRUITER_ACTIONS = [
  "view",
  "add_note",
  "correct_extraction",
  "mark_review",
  "shortlist",
  "reject",
  "request_info",
  "propose_interview",
  "confirm_interview",
  "move_stage",
  "withdraw",
  "approve_comm",
] as const;

export type RecruiterActionType = (typeof RECRUITER_ACTIONS)[number];
