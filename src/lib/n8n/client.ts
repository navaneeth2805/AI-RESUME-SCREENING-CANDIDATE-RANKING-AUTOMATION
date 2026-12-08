import crypto from "node:crypto";
import prisma from "@/lib/db/prisma";
import { decryptSecrets } from "@/lib/security/encryption";

export interface WF08WorkflowDefinition {
  key: string;
  number: number;
  workflowId: string;
  name: string;
  description: string;
  webhookPath?: string;
}

export const WF08_WORKFLOWS: WF08WorkflowDefinition[] = [
  {
    key: "wf08-1",
    number: 1,
    workflowId: "GpyNXtlOdn9h2Z5C",
    name: "WF08 Resume Intake & Validation",
    description: "Gmail / Drive / webhook / manual intake, validation, hashing, and dispatch loop.",
    webhookPath: "/webhook/wf08-resume-upload",
  },
  {
    key: "wf08-2",
    number: 2,
    workflowId: "tlgPPLLc9Td4ac0E",
    name: "WF08 Resume Processor (Extract, Match, Score)",
    description: "Text extraction / Claude vision OCR, profile extraction, duplicate checks, deterministic scoring, summaries.",
  },
  {
    key: "wf08-3",
    number: 3,
    workflowId: "GWXIt1uPBvinL4nd",
    name: "WF08 Persist, ATS Sync & Notify",
    description: "Record persistence, audit trail, ATS sync, pending comms queue, recruiter notifications.",
  },
  {
    key: "wf08-4",
    number: 4,
    workflowId: "BQdcv3b8sPaLbIev",
    name: "WF08 Job Intake & Requirement Analysis",
    description: "Job submission webhook + Claude requirement extraction and compliance flag detection.",
    webhookPath: "/webhook/wf08-job-submit",
  },
  {
    key: "wf08-5",
    number: 5,
    workflowId: "ecgk3YSqqJyhzDXT",
    name: "WF08 Recruiter Review & Pipeline Actions",
    description: "Review webhook: view, notes, stage moves, interview scheduling, communication approvals.",
    webhookPath: "/webhook/wf08-review-action",
  },
  {
    key: "wf08-6",
    number: 6,
    workflowId: "Yr7eqqRNiNrYO47A",
    name: "WF08 Recruitment Analytics Reports",
    description: "Scheduled and on-demand daily, weekly, and monthly recruitment analytics reports.",
  },
  {
    key: "wf08-7",
    number: 7,
    workflowId: "pEgErPH2kQ8nrUEh",
    name: "WF08 Error Handler",
    description: "Central workflow error logging and administrator alerting.",
  },
];

export async function getN8nConfig(organizationId: string) {
  const integration = await prisma.integrationConfig.findUnique({
    where: {
      organizationId_provider: { organizationId, provider: "N8N" },
    },
  });

  const config = (integration?.configJson || {}) as Record<string, string>;
  const secrets = decryptSecrets(integration?.encryptedSecrets);

  const baseUrl = (config.baseUrl || process.env.N8N_BASE_URL || "").replace(/\/+$/, "");
  const headerName = config.headerName || process.env.N8N_WEBHOOK_HEADER_NAME || "X-WF08-API-Key";
  const apiKey = secrets.apiKey || process.env.N8N_WEBHOOK_API_KEY || "";

  return {
    configured: Boolean(baseUrl && apiKey),
    enabled: integration?.enabled ?? Boolean(baseUrl && apiKey),
    baseUrl,
    headerName,
    apiKey,
    paths: {
      jobSubmit: config.jobSubmitPath || process.env.N8N_JOB_SUBMIT_PATH || "/webhook/wf08-job-submit",
      resumeUpload: config.resumeUploadPath || process.env.N8N_RESUME_UPLOAD_PATH || "/webhook/wf08-resume-upload",
      reviewAction: config.reviewActionPath || process.env.N8N_REVIEW_ACTION_PATH || "/webhook/wf08-review-action",
    },
  };
}

export async function dispatchN8nWebhook(params: {
  organizationId: string;
  workflowKey: "wf08-1" | "wf08-4" | "wf08-5";
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}): Promise<{
  dispatched: boolean;
  status: "SUCCESS" | "FAILED" | "NOT_CONFIGURED";
  executionId?: string;
  responseBody?: unknown;
  error?: string;
}> {
  const wf = WF08_WORKFLOWS.find((w) => w.key === params.workflowKey)!;
  const n8n = await getN8nConfig(params.organizationId);
  const path =
    params.workflowKey === "wf08-4"
      ? n8n.paths.jobSubmit
      : params.workflowKey === "wf08-1"
        ? n8n.paths.resumeUpload
        : n8n.paths.reviewAction;

  const startedAt = new Date();
  if (!n8n.configured || !n8n.enabled) {
    await prisma.workflowExecution.create({
      data: {
        organizationId: params.organizationId,
        workflowKey: wf.key,
        workflowId: wf.workflowId,
        workflowName: wf.name,
        triggerSource: "APP_WEBHOOK",
        status: "NOT_CONFIGURED",
        payloadSummary: { idempotencyKey: params.idempotencyKey || null, note: "n8n webhook URL or API key not configured" },
        startedAt,
        finishedAt: new Date(),
      },
    });
    return {
      dispatched: false,
      status: "NOT_CONFIGURED",
      error: "n8n webhook URL or authentication credential is not configured.",
    };
  }

  const url = `${n8n.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const idempotencyKey = params.idempotencyKey || crypto.randomUUID();
  let lastError = "";

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [n8n.headerName]: n8n.apiKey,
          "X-Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(params.payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const text = await res.text();
      let parsed: unknown = text;
      try {
        parsed = JSON.parse(text);
      } catch {
        // non-JSON response
      }

      if (!res.ok) {
        lastError = `HTTP ${res.status}: ${typeof parsed === "string" ? parsed.slice(0, 300) : JSON.stringify(parsed).slice(0, 300)}`;
        continue;
      }

      const executionId =
        parsed && typeof parsed === "object" && "executionId" in parsed
          ? String((parsed as Record<string, unknown>).executionId)
          : undefined;

      await prisma.workflowExecution.create({
        data: {
          organizationId: params.organizationId,
          workflowKey: wf.key,
          workflowId: wf.workflowId,
          workflowName: wf.name,
          executionId,
          triggerSource: "APP_WEBHOOK",
          status: "SUCCESS",
          durationMs: Date.now() - startedAt.getTime(),
          payloadSummary: { idempotencyKey, url },
          startedAt,
          finishedAt: new Date(),
        },
      });

      return {
        dispatched: true,
        status: "SUCCESS",
        executionId,
        responseBody: parsed,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  await prisma.workflowExecution.create({
    data: {
      organizationId: params.organizationId,
      workflowKey: wf.key,
      workflowId: wf.workflowId,
      workflowName: wf.name,
      triggerSource: "APP_WEBHOOK",
      status: "FAILED",
      durationMs: Date.now() - startedAt.getTime(),
      payloadSummary: { idempotencyKey, url },
      errorMessage: lastError,
      retryable: true,
      startedAt,
      finishedAt: new Date(),
    },
  });

  await prisma.errorLog.create({
    data: {
      organizationId: params.organizationId,
      workflowName: wf.name,
      stage: "N8N_WEBHOOK_DISPATCH",
      severity: "ERROR",
      message: `Webhook dispatch to ${url} failed: ${lastError}`,
      detailsJson: { workflowKey: wf.key, idempotencyKey },
      retryable: true,
    },
  });

  return {
    dispatched: false,
    status: "FAILED",
    error: lastError,
  };
}
