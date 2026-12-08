import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const workflowKey = new URL(req.url).searchParams.get("workflowKey");
  const where: Record<string, unknown> = { organizationId: auth.user.organizationId };
  if (workflowKey && workflowKey !== "ALL") where.workflowKey = workflowKey;

  const executions = await prisma.workflowExecution.findMany({
    where,
    orderBy: { startedAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ executions });
}
