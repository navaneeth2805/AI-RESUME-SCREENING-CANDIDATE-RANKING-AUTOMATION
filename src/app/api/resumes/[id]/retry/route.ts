import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { processResumeApplication } from "@/services/resume.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const resume = await prisma.resume.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { resumeId: id }] },
    include: { applications: true },
  });

  if (!resume || resume.applications.length === 0) {
    return NextResponse.json({ error: "Resume or linked application not found." }, { status: 404 });
  }

  for (const app of resume.applications) {
    await processResumeApplication(app.id);
  }

  return NextResponse.json({ ok: true, retriedApplications: resume.applications.length });
}
