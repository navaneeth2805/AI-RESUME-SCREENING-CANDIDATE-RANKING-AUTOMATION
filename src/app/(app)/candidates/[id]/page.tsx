"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Github,
  Linkedin,
  Globe,
  CheckCircle2,
  XCircle,
  MessageSquarePlus,
  Calendar,
  FileText,
  ShieldAlert,
  Edit3,
  Send,
  Star,
  AlertTriangle,
} from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { ConfirmActionModal } from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/Toast";
import { ALL_PIPELINE_STAGES, STAGE_LABELS } from "@/lib/pipeline/transitions";

export default function CandidateProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { toast } = useToast();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [candidate, setCandidate] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [noteText, setNoteText] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [showResumeText, setShowResumeText] = useState(false);

  const [editFields, setEditFields] = useState({
    fullName: "",
    email: "",
    phone: "",
    location: "",
  });

  const [interviewForm, setInterviewForm] = useState({
    interviewerName: "",
    interviewerEmail: "",
    interviewDate: new Date(Date.now() + 86_400_000 * 2).toISOString().slice(0, 10),
    startTime: "14:00",
    endTime: "14:45",
    interviewType: "TECHNICAL",
    locationOrLink: "",
    availabilityConfirmed: true,
    notes: "",
  });

  const loadCandidate = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/candidates/${id}`);
      const data = await res.json();
      if (data.candidate) {
        setCandidate(data.candidate);
        setAuditLogs(data.auditLogs || []);
        setEditFields({
          fullName: data.candidate.fullName || "",
          email: data.candidate.email || "",
          phone: data.candidate.phone || "",
          location: data.candidate.location || "",
        });
        if (!selectedAppId && data.candidate.applications?.length > 0) {
          setSelectedAppId(data.candidate.applications[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCandidate();
  }, [id]);

  if (loading || !candidate) {
    return <LoadingSkeleton rows={6} />;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const app = candidate.applications?.find((a: any) => a.id === selectedAppId) || candidate.applications?.[0];
  const profile = candidate.profileJson || {};

  const runAction = async (payload: Record<string, unknown>, successMsg: string) => {
    if (!app) return;
    const res = await fetch("/api/reviews/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationDbId: app.id, ...payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Action blocked", description: data.error, variant: "error" });
      return false;
    }
    toast({ title: successMsg, variant: "success" });
    await loadCandidate();
    return true;
  };

  const handleSaveCorrections = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await runAction(
      {
        action: "correct_extraction",
        corrections: editFields,
        comments: "Recruiter corrected extracted candidate contact details",
      },
      "Candidate information updated & audited"
    );
    if (ok) setShowEditModal(false);
  };

  const handleInterviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await runAction(
      {
        action: interviewForm.availabilityConfirmed ? "confirm_interview" : "propose_interview",
        interview: interviewForm,
      },
      interviewForm.availabilityConfirmed ? "Interview confirmed" : "Interview proposed"
    );
    if (ok) setShowInterviewModal(false);
  };

  const handleApproveComm = async (commId: string, decision: "APPROVED" | "REJECTED") => {
    const res = await fetch("/api/comms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: commId, decision }),
    });
    if (res.ok) {
      toast({ title: `Communication ${decision.toLowerCase()}`, variant: "success" });
      await loadCandidate();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/candidates"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-violet-300">{candidate.candidateId}</span>
              {candidate.isDemo && <StatusBadge tone="warning">Demo Record</StatusBadge>}
              {candidate.identityReviewFlag && (
                <StatusBadge tone="danger">Possible Duplicate Identity</StatusBadge>
              )}
            </div>
            <h1 className="text-2xl font-bold text-white">{candidate.fullName}</h1>
          </div>
        </div>

        {/* Action Bar */}
        {app && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowEditModal(true)}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" /> Correct Info
            </button>
            <button
              onClick={() => runAction({ action: "mark_review" }, "Marked for recruiter review")}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200"
            >
              Mark Review
            </button>
            <button
              onClick={() => runAction({ action: "request_info" }, "Info request queued for approval")}
              className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs text-cyan-200 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Request Info
            </button>
            <button
              onClick={() => setShowInterviewModal(true)}
              className="px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-xs text-violet-200 flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5" /> Propose Interview
            </button>
            <button
              onClick={() =>
                runAction(
                  { action: "shortlist", comments: "Manually shortlisted by recruiter" },
                  "Candidate shortlisted"
                )
              }
              className="px-3.5 py-2 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <Star className="w-3.5 h-3.5" /> Shortlist
            </button>
            <button
              onClick={() => setShowRejectModal(true)}
              className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/35 text-xs font-medium text-red-200 flex items-center gap-1.5"
            >
              <XCircle className="w-3.5 h-3.5" /> Human Reject
            </button>
          </div>
        )}
      </div>

      {/* Application Selector if multiple applications */}
      {candidate.applications?.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {candidate.applications.map((a: { id: string; jobTitle: string; matchScore: number | null }) => (
            <button
              key={a.id}
              onClick={() => setSelectedAppId(a.id)}
              className={`px-3 py-1.5 rounded-xl text-xs border transition ${
                app?.id === a.id
                  ? "bg-violet-600/30 border-violet-500 text-white"
                  : "bg-white/5 border-white/10 text-slate-300"
              }`}
            >
              {a.jobTitle} ({a.matchScore ?? "—"}%)
            </button>
          ))}
        </div>
      )}

      {/* Prompt injection alert */}
      {app?.injectionSuspected && (
        <GlassCard className="p-4 border border-red-500/40 bg-red-500/10 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-red-200">
              Prompt Injection Pattern Detected in Untrusted Resume Text
            </p>
            <p className="text-red-300/90">
              Flagged text was ignored by Claude extraction and deterministic scoring (`wf08-score-v1`). Inspect raw resume before progressing.
            </p>
          </div>
        </GlassCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Overview, Contact, Skills, Education, Projects, Certs, Resume */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1 & 2: Overview & Contact */}
          <GlassCard className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Candidate Overview & Contact</h2>
              {app && (
                <div className="flex items-center gap-2">
                  <select
                    value={app.stage}
                    onChange={(e) =>
                      runAction(
                        { action: "move_stage", targetStage: e.target.value },
                        `Moved stage to ${e.target.value}`
                      )
                    }
                    className="glass-input py-1 px-2.5 text-xs w-auto"
                  >
                    {ALL_PIPELINE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-cyan-400" /> {candidate.email || "Not provided"}
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-cyan-400" /> {candidate.phone || "Not provided"}
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cyan-400" /> {candidate.location || "Not stated"}
              </div>
              <div className="flex items-center gap-3">
                {candidate.linkedinUrl && (
                  <a href={candidate.linkedinUrl} target="_blank" rel="noreferrer" className="text-violet-300 hover:underline flex items-center gap-1">
                    <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                  </a>
                )}
                {candidate.githubUrl && (
                  <a href={candidate.githubUrl} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline flex items-center gap-1">
                    <Github className="w-3.5 h-3.5" /> GitHub
                  </a>
                )}
                {candidate.portfolioUrl && (
                  <a href={candidate.portfolioUrl} target="_blank" rel="noreferrer" className="text-emerald-300 hover:underline flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" /> Portfolio
                  </a>
                )}
              </div>
            </div>

            {/* 3: Professional Summary */}
            <div className="pt-3 border-t border-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                AI Recruiter Summary (Resume-Attributed, Neutral)
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                {app?.summaryDetailed || profile.summary || "No summary extracted yet."}
              </p>
              {app?.summaryJobSpecific && (
                <p className="text-xs text-cyan-300/90 mt-2">{app.summaryJobSpecific}</p>
              )}
            </div>
          </GlassCard>

          {/* 4: Work Experience */}
          <GlassCard className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Work Experience (Gaps Never Penalized)</h2>
            {(profile.roles || []).length === 0 ? (
              <p className="text-xs text-slate-400">No dated roles extracted.</p>
            ) : (
              <div className="space-y-3">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(profile.roles || []).map((r: any, idx: number) => (
                  <div key={idx} className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {r.title} {r.company ? `· ${r.company}` : ""}
                      </span>
                      <span className="text-xs font-mono text-cyan-300">
                        {r.start_date || "?"} – {r.end_date || "Present"}
                      </span>
                    </div>
                    {r.description && <p className="text-xs text-slate-300 mt-1.5">{r.description}</p>}
                    {r.technologies?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {r.technologies.map((t: string) => (
                          <StatusBadge key={t} tone="neutral">{t}</StatusBadge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* 5, 6, 7, 8: Skills, Education, Projects, Certifications */}
          <GlassCard className="p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white mb-2">Extracted Skills</h3>
              <div className="flex flex-wrap gap-1.5">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(profile.skills || []).map((s: any, idx: number) => (
                  <StatusBadge key={idx} tone="violet">{s.name}</StatusBadge>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Education</h3>
                {(profile.education || []).length === 0 ? (
                  <p className="text-xs text-slate-500">None stated</p>
                ) : (
                  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                  (profile.education || []).map((e: any, i: number) => (
                    <div key={i} className="text-xs text-slate-200 mb-1.5">
                      <span className="font-medium">{e.degree || e.level}</span> {e.field ? `in ${e.field}` : ""}
                      <div className="text-slate-400">{e.institution} {e.graduation_year ? `(${e.graduation_year})` : ""}</div>
                    </div>
                  ))
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Certifications</h3>
                {(profile.certifications || []).length === 0 ? (
                  <p className="text-xs text-slate-500">None stated</p>
                ) : (
                  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
                  (profile.certifications || []).map((c: any, i: number) => (
                    <div key={i} className="text-xs text-slate-200 mb-1.5">
                      <span className="font-medium">{c.name}</span>
                      <div className="text-slate-400">{c.issuer} {c.date ? `· ${c.date}` : ""}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Projects</h3>
              {(profile.projects || []).length === 0 ? (
                <p className="text-xs text-slate-500">No projects extracted</p>
              ) : (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(profile.projects || []).map((p: any, i: number) => (
                    <div key={i} className="rounded-xl bg-white/[0.03] border border-white/5 p-3 text-xs">
                      <p className="font-semibold text-white">{p.name}</p>
                      {p.description && <p className="text-slate-300 mt-0.5">{p.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </GlassCard>

          {/* 9: Resume Viewer */}
          {app?.resume && (
            <GlassCard className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-400" /> Resume Document ({app.resume.filename})
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowResumeText((v) => !v)}
                    className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200"
                  >
                    {showResumeText ? "Hide Extracted Text" : "View Extracted Text"}
                  </button>
                  <a
                    href={`/api/resumes/${app.resume.id}?download=true`}
                    className="px-3 py-1 rounded-lg bg-violet-500/20 text-xs text-violet-200"
                  >
                    Download Original
                  </a>
                </div>
              </div>
              {showResumeText && (
                <pre className="rounded-xl bg-[#080B16] border border-white/10 p-4 text-xs font-mono text-slate-300 whitespace-pre-wrap max-h-72 overflow-y-auto">
                  {app.resume.rawText || "No raw text stored."}
                </pre>
              )}
            </GlassCard>
          )}
        </div>

        {/* Right Column: Match Score Breakdown, Missing Requirements, Notes, Comms Queue, History */}
        <div className="lg:col-span-5 space-y-5">
          {/* 11: Job Match Score Breakdown */}
          {app && (
            <GlassCard className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">Deterministic Match Score</h2>
                  <p className="text-[11px] text-slate-400">
                    Computed by backend code (`wf08-score-v1`) · Advisory only
                  </p>
                </div>
                <ScorePill score={app.matchScore} />
              </div>

              <div className="space-y-2.5">
                {Object.entries((app.scoreBreakdownJson || {}) as Record<string, number | null>).map(
                  ([key, val]) => {
                    const expl = (app.scoreExplanationsJson || {})[key];
                    const weight = app.scoreExplanationsJson?.effective_weights?.[key];
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300 capitalize">
                            {key.replace(/_/g, " ")} {weight ? `(${weight}%)` : ""}
                          </span>
                          <span className="font-mono text-white">
                            {val === null ? "N/A (Renormalized)" : `${val}%`}
                          </span>
                        </div>
                        {val !== null && (
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                              style={{ width: `${Math.min(100, val)}%` }}
                            />
                          </div>
                        )}
                        {expl && <p className="text-[11px] text-slate-400">{expl}</p>}
                      </div>
                    );
                  }
                )}
              </div>

              {/* Evidence */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <h3 className="text-xs font-semibold text-slate-300">Skill Evidence Trail</h3>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(app.evidenceJson || []).map((ev: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-white/[0.03] rounded-lg px-2.5 py-1.5">
                      <div>
                        <span className="font-medium text-white">{ev.skill}</span>
                        <span className="text-[11px] text-slate-400 ml-2">
                          {ev.snippets?.[0] || ev.source}
                        </span>
                      </div>
                      <StatusBadge tone={ev.credit >= 0.9 ? "success" : ev.credit >= 0.6 ? "warning" : "danger"}>
                        {ev.credit}x
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>
          )}

          {/* 12: Missing Requirements & Clarification Questions */}
          {app && (
            <GlassCard className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" /> Mandatory Gaps & Clarifications
              </h2>
              {(app.mandatoryGaps || []).length === 0 ? (
                <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> No mandatory requirement gaps detected.
                </p>
              ) : (
                <ul className="text-xs text-amber-200 list-disc pl-5 space-y-1">
                  {(app.mandatoryGaps || []).map((g: string, i: number) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              )}
              {(app.clarificationsJson || []).length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <h4 className="text-xs font-semibold text-slate-300">Suggested Clarification Questions</h4>
                  {(app.clarificationsJson || []).map((q: string, i: number) => (
                    <p key={i} className="text-xs text-slate-300 bg-white/[0.03] rounded-lg p-2">
                      {i + 1}. {q}
                    </p>
                  ))}
                </div>
              )}
            </GlassCard>
          )}

          {/* Pending Candidate Communications Approval */}
          {app?.commsQueue?.length > 0 && (
            <GlassCard className="p-5 space-y-3 border border-cyan-500/25">
              <h2 className="text-sm font-semibold text-white">Candidate Communications Queue</h2>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {app.commsQueue.map((c: any) => (
                <div key={c.id} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-white">{c.subject}</span>
                    <StatusBadge tone={c.status === "APPROVED" ? "success" : c.status === "REJECTED" ? "danger" : "warning"}>
                      {c.status}
                    </StatusBadge>
                  </div>
                  <p className="text-slate-300 whitespace-pre-line">{c.body}</p>
                  {c.status === "PENDING_APPROVAL" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleApproveComm(c.id, "APPROVED")}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs"
                      >
                        Approve Send
                      </button>
                      <button
                        onClick={() => handleApproveComm(c.id, "REJECTED")}
                        className="px-3 py-1 rounded-lg bg-red-600/30 text-red-200 text-xs"
                      >
                        Reject Draft
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </GlassCard>
          )}

          {/* 13: Recruiter Notes */}
          {app && (
            <GlassCard className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Recruiter Notes & Review Log</h2>
              <div className="flex gap-2">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an objective recruiter note..."
                  className="glass-input"
                />
                <button
                  onClick={async () => {
                    if (!noteText.trim()) return;
                    const ok = await runAction(
                      { action: "add_note", comments: noteText.trim() },
                      "Recruiter note recorded"
                    );
                    if (ok) setNoteText("");
                  }}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white shrink-0 flex items-center gap-1"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(app.reviewLogs || []).map((log: any) => (
                  <div key={log.id} className="rounded-xl bg-white/[0.03] border border-white/5 p-2.5 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span className="font-medium text-slate-200">{log.reviewerName} · {log.action}</span>
                      <span>{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                    {log.comments && <p className="text-slate-300 mt-1">{log.comments}</p>}
                  </div>
                ))}
              </div>
            </GlassCard>
          )}

          {/* 14 & 15: Stage History & Audit History */}
          <GlassCard className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Stage & Audit History</h2>
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(app?.stageHistory || []).map((sh: any) => (
                <div key={sh.id} className="flex justify-between gap-2 border-b border-white/5 pb-1.5">
                  <div>
                    <span className="text-cyan-300 font-medium">{sh.toStage.replace(/_/g, " ")}</span>
                    <span className="text-slate-400 ml-1.5">by {sh.changedByName}</span>
                  </div>
                  <span className="text-slate-500">{new Date(sh.timestamp).toLocaleDateString()}</span>
                </div>
              ))}
              {auditLogs.slice(0, 6).map((al) => (
                <div key={al.id} className="flex justify-between gap-2 text-[11px] text-slate-400">
                  <span>[AUDIT] {al.action} · protected_attributes_used={String(al.protectedAttributesUsed)}</span>
                  <span>{new Date(al.timestamp).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Modals */}
      <ConfirmActionModal
        open={showRejectModal}
        title="Confirm Human Rejection"
        description="AI never rejects candidates automatically. Confirming this manual rejection requires an objective job-related reason (minimum 10 characters). No automatic rejection email will be sent."
        confirmLabel="Confirm Human Rejection"
        danger
        requireReason
        minReasonLength={10}
        onCancel={() => setShowRejectModal(false)}
        onConfirm={async (reason) => {
          const ok = await runAction(
            { action: "reject", comments: reason },
            "Application marked HUMAN_REJECTED"
          );
          if (ok) setShowRejectModal(false);
        }}
      />

      {showEditModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form onSubmit={handleSaveCorrections} className="glass-panel rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Correct Extracted Contact Info (Audited)</h3>
            <div className="space-y-3">
              <input value={editFields.fullName} onChange={(e) => setEditFields((p) => ({ ...p, fullName: e.target.value }))} placeholder="Full Name" className="glass-input" />
              <input value={editFields.email} onChange={(e) => setEditFields((p) => ({ ...p, email: e.target.value }))} placeholder="Email" className="glass-input" />
              <input value={editFields.phone} onChange={(e) => setEditFields((p) => ({ ...p, phone: e.target.value }))} placeholder="Phone" className="glass-input" />
              <input value={editFields.location} onChange={(e) => setEditFields((p) => ({ ...p, location: e.target.value }))} placeholder="Location" className="glass-input" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white">Save Corrections</button>
            </div>
          </form>
        </div>
      )}

      {showInterviewModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form onSubmit={handleInterviewSubmit} className="glass-panel rounded-2xl max-w-md w-full p-6 space-y-3">
            <h3 className="text-base font-semibold text-white">Schedule / Propose Interview</h3>
            <input required value={interviewForm.interviewerName} onChange={(e) => setInterviewForm((p) => ({ ...p, interviewerName: e.target.value }))} placeholder="Interviewer Name" className="glass-input" />
            <input required type="email" value={interviewForm.interviewerEmail} onChange={(e) => setInterviewForm((p) => ({ ...p, interviewerEmail: e.target.value }))} placeholder="Interviewer Email" className="glass-input" />
            <div className="grid grid-cols-3 gap-2">
              <input type="date" required value={interviewForm.interviewDate} onChange={(e) => setInterviewForm((p) => ({ ...p, interviewDate: e.target.value }))} className="glass-input" />
              <input type="time" required value={interviewForm.startTime} onChange={(e) => setInterviewForm((p) => ({ ...p, startTime: e.target.value }))} className="glass-input" />
              <input type="time" required value={interviewForm.endTime} onChange={(e) => setInterviewForm((p) => ({ ...p, endTime: e.target.value }))} className="glass-input" />
            </div>
            <select value={interviewForm.interviewType} onChange={(e) => setInterviewForm((p) => ({ ...p, interviewType: e.target.value }))} className="glass-input">
              <option value="VIDEO">Video</option>
              <option value="TECHNICAL">Technical Panel</option>
              <option value="PHONE">Phone Screen</option>
              <option value="ONSITE">Onsite</option>
            </select>
            <input value={interviewForm.locationOrLink} onChange={(e) => setInterviewForm((p) => ({ ...p, locationOrLink: e.target.value }))} placeholder="Meeting link or room" className="glass-input" />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={interviewForm.availabilityConfirmed} onChange={(e) => setInterviewForm((p) => ({ ...p, availabilityConfirmed: e.target.checked }))} />
              Interviewer & candidate availability confirmed (required to confirm)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowInterviewModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white">Save Interview</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
