import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const resume = await prisma.resume.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { resumeId: id }] },
    select: {
      id: true,
      resumeId: true,
      filename: true,
      extractionStatus: true,
      extractionMethod: true,
      errorMessage: true,
      receivedAt: true,
      processedAt: true,
      applications: {
        select: {
          id: true,
          applicationId: true,
          processingStatus: true,
          matchScore: true,
          stage: true,
          duplicateStatus: true,
        },
      },
    },
  });

  if (!resume) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  return NextResponse.json({ status: resume });
}
