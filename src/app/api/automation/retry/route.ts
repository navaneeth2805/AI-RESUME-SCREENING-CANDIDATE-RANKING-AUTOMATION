import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { processResumeApplication } from "@/services/resume.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const { errorLogId } = await req.json();
  const errLog = await prisma.errorLog.findFirst({
    where: { id: errorLogId, organizationId: auth.user.organizationId },
  });

  if (!errLog) {
    return NextResponse.json({ error: "Error record not found." }, { status: 404 });
  }
  if (!errLog.retryable) {
    return NextResponse.json({ error: "This error is not eligible for automatic retry." }, { status: 422 });
  }

  if (errLog.applicationId) {
    await processResumeApplication(errLog.applicationId);
  }

  const updated = await prisma.errorLog.update({
    where: { id: errLog.id },
    data: {
      retryCount: { increment: 1 },
      resolved: true,
      resolvedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true, errorLog: updated });
}
