"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Plus, Clock, CheckCircle2, XCircle, Video } from "lucide-react";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";

interface InterviewRow {
  id: string;
  interviewerName: string;
  interviewerEmail: string;
  interviewDate: string;
  startTime: string;
  endTime: string;
  interviewType: string;
  status: string;
  availabilityConfirmed: boolean;
  locationOrLink: string | null;
  calendarEventId: string | null;
  notes: string | null;
  candidate: { id: string; fullName: string; email: string | null };
  job: { id: string; jobId: string; title: string };
}

export default function InterviewsPage() {
  const { mode } = useAppContext();
  const { toast } = useToast();
  const [interviews, setInterviews] = useState<InterviewRow[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    applicationId: "",
    interviewerName: "",
    interviewerEmail: "",
    interviewDate: new Date(Date.now() + 86_400_000 * 2).toISOString().slice(0, 10),
    startTime: "10:00",
    endTime: "10:45",
    interviewType: "VIDEO",
    availabilityConfirmed: false,
    locationOrLink: "",
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [ivRes, appRes] = await Promise.all([
        fetch(`/api/interviews?mode=${mode}`),
        fetch(`/api/applications?mode=${mode}`),
      ]);
      const ivData = await ivRes.json();
      const appData = await appRes.json();
      setInterviews(ivData.interviews || []);
      setApplications(appData.applications || []);
      if (!form.applicationId && appData.applications?.length > 0) {
        setForm((p) => ({ ...p, applicationId: appData.applications[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [mode]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Could not schedule interview", description: data.error, variant: "error" });
      return;
    }
    toast({
      title: form.availabilityConfirmed ? "Interview confirmed" : "Interview proposed",
      variant: "success",
    });
    setShowCreate(false);
    await loadData();
  };

  const updateInterview = async (id: string, patch: Record<string, unknown>, msg: string) => {
    const res = await fetch(`/api/interviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Update blocked", description: data.error, variant: "error" });
      return;
    }
    toast({ title: msg, variant: "success" });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-cyan-400" /> Recruiter-Driven Interview Management
          </h1>
          <p className="text-sm text-slate-400">
            Propose times, verify availability before confirming, and coordinate Google Calendar sync via WF08.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-medium text-white flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Schedule Interview
        </button>
      </div>

      {showCreate && (
        <GlassCard className="p-6 border border-violet-500/30">
          <form onSubmit={handleSchedule} className="space-y-4">
            <h3 className="text-base font-semibold text-white">New Interview Proposal / Confirmation</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Candidate Application</label>
                <select
                  value={form.applicationId}
                  onChange={(e) => setForm((p) => ({ ...p, applicationId: e.target.value }))}
                  className="glass-input"
                >
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.candidateName} — {a.jobTitle} ({a.stage})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Interviewer Name *</label>
                <input required value={form.interviewerName} onChange={(e) => setForm((p) => ({ ...p, interviewerName: e.target.value }))} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Interviewer Email *</label>
                <input required type="email" value={form.interviewerEmail} onChange={(e) => setForm((p) => ({ ...p, interviewerEmail: e.target.value }))} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Interview Date *</label>
                <input type="date" required value={form.interviewDate} onChange={(e) => setForm((p) => ({ ...p, interviewDate: e.target.value }))} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Start / End Time *</label>
                <div className="flex gap-2">
                  <input type="time" required value={form.startTime} onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))} className="glass-input" />
                  <input type="time" required value={form.endTime} onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))} className="glass-input" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Interview Type</label>
                <select value={form.interviewType} onChange={(e) => setForm((p) => ({ ...p, interviewType: e.target.value }))} className="glass-input">
                  <option value="VIDEO">Video</option>
                  <option value="TECHNICAL">Technical</option>
                  <option value="PANEL">Panel</option>
                  <option value="PHONE">Phone</option>
                  <option value="ONSITE">Onsite</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input value={form.locationOrLink} onChange={(e) => setForm((p) => ({ ...p, locationOrLink: e.target.value }))} placeholder="Meeting URL or room" className="glass-input" />
              <input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Focus notes for interviewer" className="glass-input" />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={form.availabilityConfirmed} onChange={(e) => setForm((p) => ({ ...p, availabilityConfirmed: e.target.checked }))} />
              Availability confirmed by both recruiter and interviewer (creates CONFIRMED event)
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white">Save Schedule</button>
            </div>
          </form>
        </GlassCard>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {interviews.map((iv) => (
            <GlassCard key={iv.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/candidates/${iv.candidate.id}`} className="text-base font-semibold text-white hover:text-cyan-300">
                    {iv.candidate.fullName}
                  </Link>
                  <p className="text-xs text-slate-400">{iv.job.jobId} · {iv.job.title}</p>
                </div>
                <StatusBadge
                  tone={
                    iv.status === "CONFIRMED"
                      ? "success"
                      : iv.status === "COMPLETED"
                        ? "violet"
                        : iv.status === "CANCELLED"
                          ? "danger"
                          : "cyan"
                  }
                >
                  {iv.status}
                </StatusBadge>
              </div>

              <div className="text-xs text-slate-300 space-y-1">
                <p className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  {new Date(iv.interviewDate).toLocaleDateString()} · {iv.startTime} – {iv.endTime} ({iv.interviewType})
                </p>
                <p>Interviewer: <strong className="text-white">{iv.interviewerName}</strong> ({iv.interviewerEmail})</p>
                {iv.locationOrLink && (
                  <p className="flex items-center gap-1.5 text-cyan-300">
                    <Video className="w-3.5 h-3.5" /> {iv.locationOrLink}
                  </p>
                )}
                {iv.notes && <p className="text-slate-400 italic">{iv.notes}</p>}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10 text-xs">
                {iv.status === "PROPOSED" && (
                  <button
                    onClick={() => updateInterview(iv.id, { status: "CONFIRMED", availabilityConfirmed: true }, "Interview confirmed")}
                    className="px-3 py-1 rounded-lg bg-emerald-600/25 text-emerald-200 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Availability
                  </button>
                )}
                {iv.status === "CONFIRMED" && (
                  <button
                    onClick={() => updateInterview(iv.id, { status: "COMPLETED" }, "Marked completed")}
                    className="px-3 py-1 rounded-lg bg-violet-600/25 text-violet-200 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
                  </button>
                )}
                {iv.status !== "CANCELLED" && iv.status !== "COMPLETED" && (
                  <button
                    onClick={() => updateInterview(iv.id, { status: "CANCELLED" }, "Interview cancelled")}
                    className="px-3 py-1 rounded-lg bg-red-600/20 text-red-200 flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
