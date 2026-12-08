import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/rbac";
import { dispatchN8nWebhook } from "@/lib/n8n/client";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "ADMIN");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const workflowKey = (body.workflowKey || "wf08-4") as "wf08-1" | "wf08-4" | "wf08-5";

  const result = await dispatchN8nWebhook({
    organizationId: auth.user.organizationId,
    workflowKey,
    payload: {
      test: true,
      source: "TalentAI-WF08-AutomationCenter",
      timestamp: new Date().toISOString(),
    },
  });

  return NextResponse.json(result);
}
