import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/rbac";
import { executeRecruiterAction } from "@/services/review.service";
import { RECRUITER_ACTIONS } from "@/lib/pipeline/transitions";

const ActionSchema = z.object({
  applicationDbId: z.string().min(1),
  action: z.enum(RECRUITER_ACTIONS),
  comments: z.string().optional(),
  targetStage: z
    .enum([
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
    ])
    .optional(),
  recruiterOwner: z.string().optional(),
  corrections: z
    .object({
      fullName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      location: z.string().optional(),
      linkedinUrl: z.string().optional(),
      githubUrl: z.string().optional(),
      portfolioUrl: z.string().optional(),
    })
    .optional(),
  interview: z
    .object({
      interviewerName: z.string(),
      interviewerEmail: z.string().email(),
      interviewDate: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      interviewType: z.string().optional(),
      locationOrLink: z.string().optional(),
      availabilityConfirmed: z.boolean().optional(),
      notes: z.string().optional(),
    })
    .optional(),
  commApproval: z
    .object({
      commId: z.string(),
      decision: z.enum(["APPROVED", "REJECTED"]),
    })
    .optional(),
  requestInfoMessage: z
    .object({
      subject: z.string(),
      body: z.string(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = ActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid recruiter action payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await executeRecruiterAction({
      organizationId: auth.user.organizationId,
      actor: {
        userId: auth.user.userId,
        name: auth.user.name,
        email: auth.user.email,
      },
      payload: parsed.data,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to execute action";
    const status =
      msg.includes("Illegal stage transition") ||
      msg.includes("requires") ||
      msg.includes("cannot be empty")
        ? 422
        : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
