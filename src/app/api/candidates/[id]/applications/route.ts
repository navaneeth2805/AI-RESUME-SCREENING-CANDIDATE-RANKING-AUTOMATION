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
  const candidate = await prisma.candidate.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { candidateId: id }] },
  });
  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
  }

  const applications = await prisma.application.findMany({
    where: { candidateId: candidate.id, organizationId: auth.user.organizationId },
    orderBy: { createdAt: "desc" },
    include: { job: true, resume: true },
  });

  return NextResponse.json({ applications });
}
