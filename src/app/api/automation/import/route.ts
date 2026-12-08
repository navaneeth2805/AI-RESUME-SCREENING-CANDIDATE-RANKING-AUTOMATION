import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/rbac";
import { recordAudit } from "@/services/audit.service";
import { WF08_WORKFLOWS } from "@/lib/n8n/client";

const N8nWorkflowExportSchema = z.object({
  name: z.string().min(1),
  nodes: z.array(z.object({ name: z.string(), type: z.string() }).passthrough()).min(1),
  connections: z.record(z.unknown()),
  id: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "ADMIN");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = N8nWorkflowExportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          valid: false,
          error: "Invalid n8n workflow JSON export. Expected name, nodes[], and connections{}.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const matchedWorkflow = WF08_WORKFLOWS.find(
      (wf) =>
        wf.workflowId === parsed.data.id ||
        parsed.data.name.toLowerCase().includes(wf.name.toLowerCase().slice(0, 14))
    );

    const webhookNodes = parsed.data.nodes.filter((n) => n.type.toLowerCase().includes("webhook"));

    await recordAudit({
      organizationId: auth.user.organizationId,
      actorId: auth.user.userId,
      actorName: auth.user.name,
      actorEmail: auth.user.email,
      entityType: "WORKFLOW_EXPORT",
      entityId: parsed.data.id || parsed.data.name,
      action: "WORKFLOW_JSON_VALIDATED",
      details: {
        nodeCount: parsed.data.nodes.length,
        matchedWf08: matchedWorkflow?.key || null,
      },
    });

    return NextResponse.json({
      valid: true,
      name: parsed.data.name,
      nodeCount: parsed.data.nodes.length,
      webhookNodesCount: webhookNodes.length,
      matchedWf08: matchedWorkflow || null,
      message: matchedWorkflow
        ? `Validated export matches ${matchedWorkflow.name} (${matchedWorkflow.workflowId}).`
        : "Validated n8n workflow JSON structure.",
    });
  } catch {
    return NextResponse.json(
      { valid: false, error: "Could not parse workflow JSON file." },
      { status: 400 }
    );
  }
}
