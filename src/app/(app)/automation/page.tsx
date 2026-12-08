"use client";

import React, { useEffect, useState } from "react";
import {
  Workflow,
  Play,
  RefreshCw,
  AlertTriangle,
  Upload,
  CheckCircle2,
  Info,
} from "lucide-react";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";

interface WfItem {
  key: string;
  number: number;
  workflowId: string;
  name: string;
  description: string;
  webhookPath?: string;
  connectionStatus: string;
  lastExecution: string | null;
  executionStatus: string;
  successCount: number;
  failureCount: number;
  lastError: string | null;
}

export default function AutomationPage() {
  const { toast } = useToast();
  const [workflows, setWorkflows] = useState<WfItem[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [errors, setErrors] = useState<any[]>([]);
  const [notice, setNotice] = useState("");
  const [n8nConfigured, setN8nConfigured] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/automation/workflows");
      const data = await res.json();
      setWorkflows(data.workflows || []);
      setErrors(data.unresolvedErrors || []);
      setNotice(data.packageNotice || "");
      setN8nConfigured(Boolean(data.n8nConfigured));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const testWebhook = async (workflowKey: string) => {
    const res = await fetch("/api/automation/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflowKey }),
    });
    const data = await res.json();
    toast({
      title: `Webhook test (${workflowKey}): ${data.status}`,
      description: data.error || "Webhook responded successfully.",
      variant: data.dispatched ? "success" : "warning",
    });
    await load();
  };

  const retryError = async (errorLogId: string) => {
    const res = await fetch("/api/automation/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ errorLogId }),
    });
    const data = await res.json();
    if (res.ok) {
      toast({ title: "Retry executed", variant: "success" });
      await load();
    } else {
      toast({ title: "Retry failed", description: data.error, variant: "error" });
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await fetch("/api/automation/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      const data = await res.json();
      toast({
        title: data.valid ? "Workflow Export Validated" : "Invalid Workflow JSON",
        description: data.message || data.error,
        variant: data.valid ? "success" : "error",
      });
    } catch {
      toast({ title: "Invalid JSON file", variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Workflow className="w-6 h-6 text-cyan-400" /> WF08 Automation Center
          </h1>
          <p className="text-sm text-slate-400">
            Monitor all 7 WF08 n8n workflows, inspect failures, retry eligible jobs, and validate workflow exports.
          </p>
        </div>
        <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 flex items-center gap-1.5">
          <Upload className="w-4 h-4 text-violet-400" /> Import & Validate Workflow JSON
          <input type="file" accept=".json" className="hidden" onChange={handleImportJson} />
        </label>
      </div>

      <div className="glass-panel rounded-xl p-4 border border-amber-500/25 flex items-start gap-3 text-xs text-amber-100">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Package & Connection Transparency</p>
          <p className="text-amber-200/80 mt-0.5">{notice}</p>
          <p className="text-amber-200/80 mt-0.5">
            Current n8n Webhook Status:{" "}
            <strong className="text-white">{n8nConfigured ? "Configured (Ready for Webhook Dispatch)" : "NOT CONFIGURED"}</strong>
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {workflows.map((wf) => (
            <GlassCard key={wf.key} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono text-cyan-300">
                    WF #{wf.number} · ID: {wf.workflowId}
                  </span>
                  <h3 className="text-base font-semibold text-white">{wf.name}</h3>
                </div>
                <StatusBadge
                  tone={
                    wf.connectionStatus === "CONNECTED"
                      ? "success"
                      : wf.connectionStatus === "ERROR"
                        ? "danger"
                        : "warning"
                  }
                >
                  {wf.connectionStatus}
                </StatusBadge>
              </div>
              <p className="text-xs text-slate-400">{wf.description}</p>

              <div className="grid grid-cols-3 gap-2 text-center text-xs bg-white/[0.03] rounded-xl p-2.5">
                <div>
                  <div className="text-slate-400">Success</div>
                  <div className="font-mono font-bold text-emerald-300">{wf.successCount}</div>
                </div>
                <div>
                  <div className="text-slate-400">Failures</div>
                  <div className="font-mono font-bold text-red-300">{wf.failureCount}</div>
                </div>
                <div>
                  <div className="text-slate-400">Last Status</div>
                  <div className="font-mono text-white">{wf.executionStatus}</div>
                </div>
              </div>

              {wf.lastError && (
                <p className="text-[11px] text-red-300 bg-red-500/10 rounded-lg p-2">{wf.lastError}</p>
              )}

              {wf.webhookPath && (
                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                  <code className="text-slate-400">{wf.webhookPath}</code>
                  <button
                    onClick={() => testWebhook(wf.key)}
                    className="px-3 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-violet-200 flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" /> Test Webhook
                  </button>
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      )}

      {/* Unresolved Errors */}
      <GlassCard className="p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" /> Workflow & Processing Errors ({errors.length})
        </h3>
        {errors.length === 0 ? (
          <p className="text-xs text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Zero unresolved workflow errors.
          </p>
        ) : (
          <div className="space-y-2">
            {errors.map((err) => (
              <div key={err.id} className="rounded-xl bg-white/[0.03] border border-red-500/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-red-200">{err.workflowName} · {err.stage}</p>
                  <p className="text-slate-300 mt-0.5">{err.message}</p>
                </div>
                {err.retryable && (
                  <button
                    onClick={() => retryError(err.id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry Eligible Job
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
