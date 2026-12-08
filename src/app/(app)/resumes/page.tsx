"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  Mail,
  HardDrive,
  Webhook,
  ShieldAlert,
} from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";

interface ResumeRow {
  id: string;
  resumeId: string;
  filename: string;
  sizeBytes: number;
  fileHash: string;
  sourceChannel: string;
  extractionMethod: string | null;
  extractionStatus: string;
  errorMessage: string | null;
  isDemo: boolean;
  receivedAt: string;
  candidate: { id: string; candidateId: string; fullName: string; email: string | null } | null;
  applications: Array<{
    id: string;
    applicationId: string;
    jobTitle: string;
    stage: string;
    processingStatus: string;
    matchScore: number | null;
    duplicateStatus: string;
    injectionSuspected: boolean;
  }>;
}

export default function ResumesInboxPage() {
  const { mode } = useAppContext();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; jobId: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(false);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [jobId, setJobId] = useState("UNASSIGNED");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [sourceChannel, setSourceChannel] = useState("MANUAL_UPLOAD");
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [resRes, jobRes] = await Promise.all([
        fetch(`/api/resumes?mode=${mode}`),
        fetch(`/api/jobs?mode=${mode}&status=ACTIVE`),
      ]);
      const resJson = await resRes.json();
      const jobJson = await jobRes.json();
      setResumes(resJson.resumes || []);
      setJobs(jobJson.jobs || []);
      if (jobJson.jobs?.length > 0 && jobId === "UNASSIGNED") {
        setJobId(jobJson.jobs[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [mode]);

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList) return;
    setSelectedFiles((prev) => [...prev, ...Array.from(fileList)]);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      toast({ title: "Select at least one resume file", variant: "warning" });
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("jobId", jobId);
      fd.append("sourceChannel", sourceChannel);
      if (candidateEmail.trim()) fd.append("candidateEmail", candidateEmail.trim());
      if (candidateName.trim()) fd.append("candidateName", candidateName.trim());
      for (const f of selectedFiles) {
        fd.append("files", f);
      }

      const res = await fetch("/api/resumes/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Upload failed", description: data.error || "Check file types and size.", variant: "error" });
        return;
      }

      const okCount = (data.results || []).filter((r: { ok: boolean }) => r.ok).length;
      const failCount = (data.results || []).length - okCount;
      toast({
        title: `Processed ${okCount} upload(s)${failCount > 0 ? `, ${failCount} failed` : ""}`,
        description: "Background extraction and deterministic scoring running.",
        variant: failCount > 0 ? "warning" : "success",
      });
      setSelectedFiles([]);
      setCandidateEmail("");
      setCandidateName("");

      await loadData();
      // Poll once after 2.5s to pick up completed background scoring
      setTimeout(() => {
        void loadData();
      }, 2500);
    } finally {
      setUploading(false);
    }
  };

  const handleRetry = async (resumeId: string) => {
    const res = await fetch(`/api/resumes/${resumeId}/retry`, { method: "POST" });
    if (res.ok) {
      toast({ title: "Re-processed resume", variant: "success" });
      await loadData();
    } else {
      const d = await res.json();
      toast({ title: "Retry failed", description: d.error, variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Resume Intake & Processing Inbox</h1>
        <p className="text-sm text-slate-400">
          Upload PDF, DOCX, TXT, or scanned images (OCR requires Claude API key). Files are hashed, deduplicated, and never lost if AI extraction fails.
        </p>
      </div>

      {/* Supported Channels Info */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Manual Upload", icon: Upload, status: "Active" },
          { label: "Gmail Intake", icon: Mail, status: "Configure in Integrations" },
          { label: "Google Drive", icon: HardDrive, status: "Configure in Integrations" },
          { label: "Webhook / API", icon: Webhook, status: "/webhook/wf08-resume-upload" },
        ].map((ch) => {
          const Icon = ch.icon;
          return (
            <GlassCard key={ch.label} className="p-3.5 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-white/5 text-cyan-300">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">{ch.label}</p>
                <p className="text-[11px] text-slate-400 truncate">{ch.status}</p>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Upload Form */}
      <GlassCard className="p-6">
        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Target Job Opening</label>
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="glass-input">
                <option value="UNASSIGNED">Unassigned (Hold for Recruiter)</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.jobId} — {j.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Source Channel</label>
              <select value={sourceChannel} onChange={(e) => setSourceChannel(e.target.value)} className="glass-input">
                <option value="MANUAL_UPLOAD">Manual Upload</option>
                <option value="GMAIL">Gmail Integration</option>
                <option value="GOOGLE_DRIVE">Google Drive</option>
                <option value="WEBHOOK_API">Webhook / API</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Candidate Name (optional)</label>
              <input value={candidateName} onChange={(e) => setCandidateName(e.target.value)} placeholder="Auto-extracted if blank" className="glass-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Candidate Email (optional)</label>
              <input type="email" value={candidateEmail} onChange={(e) => setCandidateEmail(e.target.value)} placeholder="Auto-extracted if blank" className="glass-input" />
            </div>
          </div>

          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFilesAdded(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragging
                ? "border-cyan-400 bg-cyan-500/10"
                : "border-white/15 bg-white/[0.02] hover:border-violet-400/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => handleFilesAdded(e.target.files)}
            />
            <Upload className="w-8 h-8 text-violet-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-white">
              Drag & drop resumes here, or click to browse
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Supports PDF, DOCX, TXT, PNG/JPG (max 10 MB). Legacy .doc and executables are rejected.
            </p>
          </div>

          {selectedFiles.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3 border border-white/10">
              <div className="flex flex-wrap gap-2">
                {selectedFiles.map((f, i) => (
                  <StatusBadge key={i} tone="violet">
                    <FileText className="w-3 h-3" /> {f.name} ({(f.size / 1024).toFixed(0)} KB)
                  </StatusBadge>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFiles([])}
                  className="px-3 py-1.5 rounded-xl bg-white/5 text-xs text-slate-300"
                >
                  Clear
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 text-xs font-semibold text-white"
                >
                  {uploading ? "Uploading & Processing..." : `Submit ${selectedFiles.length} Resume(s)`}
                </button>
              </div>
            </div>
          )}
        </form>
      </GlassCard>

      {/* Resume Table */}
      <GlassCard className="p-5 overflow-x-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Ingested Resumes ({resumes.length})</h3>
          <button
            onClick={() => void loadData()}
            className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2.5 pr-3">File / ID</th>
                <th className="py-2.5 pr-3">Candidate</th>
                <th className="py-2.5 pr-3">Job & Score</th>
                <th className="py-2.5 pr-3">Channel</th>
                <th className="py-2.5 pr-3">Extraction Status</th>
                <th className="py-2.5 pr-3">Duplicate / Flags</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {resumes.map((r) => {
                const app = r.applications[0];
                return (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 pr-3">
                      <div className="font-medium text-white">{r.filename}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {r.resumeId} · {(r.sizeBytes / 1024).toFixed(0)} KB
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      {r.candidate ? (
                        <Link href={`/candidates/${r.candidate.id}`} className="text-cyan-300 hover:underline font-medium">
                          {r.candidate.fullName}
                        </Link>
                      ) : (
                        <span className="text-slate-400">Unlinked</span>
                      )}
                      {r.candidate?.email && (
                        <div className="text-[11px] text-slate-400">{r.candidate.email}</div>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      {app ? (
                        <div className="space-y-1">
                          <div className="text-slate-200">{app.jobTitle}</div>
                          <ScorePill score={app.matchScore} />
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge tone="neutral">{r.sourceChannel}</StatusBadge>
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge
                        tone={
                          r.extractionStatus === "COMPLETED"
                            ? "success"
                            : r.extractionStatus === "FAILED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {r.extractionStatus === "COMPLETED" ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {r.extractionStatus}
                      </StatusBadge>
                      {r.errorMessage && (
                        <p className="text-[10px] text-red-300 mt-1 max-w-xs truncate" title={r.errorMessage}>
                          {r.errorMessage}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 space-y-1">
                      {app && app.duplicateStatus !== "NEW" && (
                        <StatusBadge tone="warning">{app.duplicateStatus}</StatusBadge>
                      )}
                      {app?.injectionSuspected && (
                        <StatusBadge tone="danger">
                          <ShieldAlert className="w-3 h-3" /> Prompt Injection Flag
                        </StatusBadge>
                      )}
                      {r.isDemo && <StatusBadge tone="neutral">Demo</StatusBadge>}
                    </td>
                    <td className="py-3 text-right space-x-2">
                      <a
                        href={`/api/resumes/${r.id}?download=true`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200"
                      >
                        <Download className="w-3 h-3" /> File
                      </a>
                      {r.extractionStatus === "FAILED" && (
                        <button
                          onClick={() => handleRetry(r.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                        >
                          <RefreshCw className="w-3 h-3" /> Retry
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </GlassCard>
    </div>
  );
}
