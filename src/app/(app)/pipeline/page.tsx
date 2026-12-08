"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Kanban, MailCheck, GripVertical, UserCheck } from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { ConfirmActionModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";
import { ALL_PIPELINE_STAGES, STAGE_LABELS } from "@/lib/pipeline/transitions";
import { PipelineStage } from "@prisma/client";

interface AppCard {
  id: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  stage: PipelineStage;
  matchScore: number | null;
  recruiterOwner: string | null;
  updatedAt: string;
}

interface CommItem {
  id: string;
  recipientName: string;
  recipientEmail: string;
  commType: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
  application: { jobTitle: string };
}

export default function PipelinePage() {
  const { mode } = useAppContext();
  const { toast } = useToast();

  const [apps, setApps] = useState<AppCard[]>([]);
  const [comms, setComms] = useState<CommItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobFilter, setJobFilter] = useState("ALL");
  const [jobs, setJobs] = useState<Array<{ id: string; jobId: string; title: string }>>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [pendingRejectApp, setPendingRejectApp] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [appRes, jobRes, commRes] = await Promise.all([
        fetch(`/api/applications?mode=${mode}&jobId=${jobFilter}`),
        fetch(`/api/jobs?mode=${mode}`),
        fetch(`/api/comms?status=PENDING_APPROVAL`),
      ]);
      const appData = await appRes.json();
      const jobData = await jobRes.json();
      const commData = await commRes.json();
      setApps(appData.applications || []);
      setJobs(jobData.jobs || []);
      setComms(commData.comms || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [mode, jobFilter]);

  const moveStage = async (appId: string, targetStage: PipelineStage, comments?: string) => {
    if (targetStage === "HUMAN_REJECTED" && !comments) {
      setPendingRejectApp(appId);
      return;
    }

    const res = await fetch("/api/reviews/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationDbId: appId,
        action: targetStage === "HUMAN_REJECTED" ? "reject" : "move_stage",
        targetStage,
        comments,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Stage transition blocked", description: data.error, variant: "error" });
      return;
    }

    toast({ title: `Moved to ${STAGE_LABELS[targetStage]}`, variant: "success" });
    await loadAll();
  };

  const handleCommDecision = async (id: string, decision: "APPROVED" | "REJECTED") => {
    const res = await fetch("/api/comms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision }),
    });
    if (res.ok) {
      toast({ title: `Communication ${decision.toLowerCase()}`, variant: "success" });
      await loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Kanban className="w-6 h-6 text-violet-400" /> Recruitment Pipeline Kanban
          </h1>
          <p className="text-sm text-slate-400">
            12-stage WF08 pipeline. Drag-and-drop transitions are strictly validated on the backend.
          </p>
        </div>
        <select
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          className="glass-input w-64"
        >
          <option value="ALL">All Job Openings</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.jobId} — {j.title}
            </option>
          ))}
        </select>
      </div>

      {/* Pending Communication Approvals */}
      {comms.length > 0 && (
        <GlassCard className="p-4 border border-amber-500/30 space-y-3">
          <h3 className="text-sm font-semibold text-amber-200 flex items-center gap-2">
            <MailCheck className="w-4 h-4" /> Pending Communication Approvals ({comms.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {comms.map((c) => (
              <div key={c.id} className="rounded-xl bg-white/[0.04] border border-white/10 p-3 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-white">{c.recipientName} ({c.recipientEmail})</span>
                  <StatusBadge tone="warning">{c.commType}</StatusBadge>
                </div>
                <p className="text-cyan-300 font-medium">{c.subject}</p>
                <p className="text-slate-300 line-clamp-2">{c.body}</p>
                <div className="flex gap-2">
                  <button onClick={() => handleCommDecision(c.id, "APPROVED")} className="px-3 py-1 rounded-lg bg-emerald-600 text-white">
                    Approve Send
                  </button>
                  <button onClick={() => handleCommDecision(c.id, "REJECTED")} className="px-3 py-1 rounded-lg bg-red-600/30 text-red-200">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Horizontal Kanban Board */}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {ALL_PIPELINE_STAGES.map((stage) => {
            const stageApps = apps.filter((a) => a.stage === stage);
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedId) {
                    void moveStage(draggedId, stage);
                    setDraggedId(null);
                  }
                }}
                className="w-72 shrink-0 glass-panel rounded-2xl p-3 flex flex-col max-h-[72vh]"
              >
                <div className="flex items-center justify-between px-1 pb-2.5 mb-2.5 border-b border-white/10">
                  <span className="text-xs font-semibold text-white truncate">
                    {STAGE_LABELS[stage]}
                  </span>
                  <StatusBadge tone="violet">{stageApps.length}</StatusBadge>
                </div>

                <div className="space-y-2.5 overflow-y-auto flex-1 pr-1">
                  {stageApps.map((a) => (
                    <div
                      key={a.id}
                      draggable
                      onDragStart={() => setDraggedId(a.id)}
                      className="rounded-xl bg-[#11182A]/90 border border-white/10 hover:border-violet-500/40 p-3 space-y-2 cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <Link href={`/candidates/${a.candidateId}`} className="text-xs font-semibold text-white hover:text-cyan-300">
                          {a.candidateName}
                        </Link>
                        <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">{a.jobTitle}</p>
                      <ScorePill score={a.matchScore} />
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                        <span className="flex items-center gap-1 truncate">
                          <UserCheck className="w-3 h-3" /> {a.recruiterOwner || "Unassigned"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingRejectApp)}
        title="Human Rejection Reason Required"
        description="Moving an application to HUMAN_REJECTED requires an explicit recruiter explanation (10+ characters)."
        confirmLabel="Reject Application"
        danger
        requireReason
        minReasonLength={10}
        onCancel={() => setPendingRejectApp(null)}
        onConfirm={async (reason) => {
          if (pendingRejectApp) {
            await moveStage(pendingRejectApp, "HUMAN_REJECTED", reason);
          }
          setPendingRejectApp(null);
        }}
      />
    </div>
  );
}
