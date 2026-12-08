import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const status = new URL(req.url).searchParams.get("status");
  const where: Record<string, unknown> = { organizationId: auth.user.organizationId };
  if (status && status !== "ALL") where.status = status;

  const comms = await prisma.commsQueue.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      candidate: { select: { id: true, fullName: true, email: true } },
      application: { select: { id: true, applicationId: true, jobTitle: true } },
    },
  });

  return NextResponse.json({ comms });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  const { id, decision } = await req.json();
  if (!id || !["APPROVED", "REJECTED"].includes(decision)) {
    return NextResponse.json({ error: "Invalid communication decision." }, { status: 400 });
  }

  const comm = await prisma.commsQueue.findFirst({
    where: { id, organizationId: auth.user.organizationId },
  });
  if (!comm) {
    return NextResponse.json({ error: "Communication item not found." }, { status: 404 });
  }

  const updated = await prisma.commsQueue.update({
    where: { id: comm.id },
    data: {
      status: decision,
      approvedBy: auth.user.email,
      approvedAt: new Date(),
    },
  });

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "COMMS_QUEUE",
    entityId: comm.id,
    action: `COMM_${decision}`,
    details: { recipientEmail: comm.recipientEmail, commType: comm.commType },
  });

  return NextResponse.json({ comm: updated });
}
