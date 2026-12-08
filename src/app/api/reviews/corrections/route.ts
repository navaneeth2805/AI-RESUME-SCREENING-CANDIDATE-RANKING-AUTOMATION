import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/rbac";
import { executeRecruiterAction } from "@/services/review.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  try {
    const { applicationDbId, corrections, comments } = await req.json();
    const result = await executeRecruiterAction({
      organizationId: auth.user.organizationId,
      actor: { userId: auth.user.userId, name: auth.user.name, email: auth.user.email },
      payload: {
        applicationDbId,
        action: "correct_extraction",
        corrections,
        comments: comments || "Recruiter corrected extracted candidate contact details",
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save correction." },
      { status: 400 }
    );
  }
}
