import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { getN8nConfig, WF08_WORKFLOWS } from "@/lib/n8n/client";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const orgId = auth.user.organizationId;
  const [n8n, executions, errors] = await Promise.all([
    getN8nConfig(orgId),
    prisma.workflowExecution.findMany({
      where: { organizationId: orgId },
      orderBy: { startedAt: "desc" },
      take: 200,
    }),
    prisma.errorLog.findMany({
      where: { organizationId: orgId, resolved: false },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  const workflows = WF08_WORKFLOWS.map((wf) => {
    const wfExecs = executions.filter((e) => e.workflowKey === wf.key);
    const latest = wfExecs[0] || null;
    const successCount = wfExecs.filter((e) => e.status === "SUCCESS").length;
    const failureCount = wfExecs.filter((e) => e.status === "FAILED").length;

    const connectionStatus = !n8n.configured
      ? "NOT_CONFIGURED"
      : latest?.status === "SUCCESS"
        ? "CONNECTED"
        : latest?.status === "FAILED"
          ? "ERROR"
          : "UNKNOWN";

    return {
      ...wf,
      connectionStatus,
      lastExecution: latest?.startedAt || null,
      executionStatus: latest?.status || (n8n.configured ? "UNKNOWN" : "NOT_CONFIGURED"),
      successCount,
      failureCount,
      lastError: wfExecs.find((e) => e.errorMessage)?.errorMessage || null,
      recentExecutions: wfExecs.slice(0, 8),
    };
  });

  return NextResponse.json({
    n8nConfigured: n8n.configured,
    n8nBaseUrl: n8n.baseUrl || null,
    packageNotice:
      "WF08 package contains documentation and prompts; exported workflow JSON files are not bundled and must be imported/connected via configured webhook URLs.",
    workflows,
    unresolvedErrors: errors,
  });
}
