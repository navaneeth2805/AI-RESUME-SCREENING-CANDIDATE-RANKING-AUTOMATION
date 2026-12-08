"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Star,
  Users,
  Calendar,
  Activity,
  ShieldAlert,
  ArrowUpRight,
  Workflow,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { useAppContext } from "@/components/layout/DemoModeContext";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";

interface DashboardPayload {
  kpis: {
    totalJobs: number;
    activeJobs: number;
    totalCandidates: number;
    resumesReceived: number;
    resumesProcessed: number;
    awaitingReview: number;
    shortlistedCount: number;
    interviewsScheduled: number;
  };
  charts: {
    applicationsOverTime: Array<{ date: string; applications: number; processed: number }>;
    scoreDistribution: Array<{ range: string; count: number }>;
    pipelineFunnel: Array<{ stage: string; count: number }>;
    jobDistribution: Array<{ job: string; count: number; avgScore: number }>;
  };
  recentApplications: Array<{
    id: string;
    applicationId: string;
    candidateId: string;
    candidateName: string;
    jobTitle: string;
    stage: string;
    matchScore: number | null;
    isDemo: boolean;
    createdAt: string;
  }>;
  recentJobs: Array<{
    id: string;
    jobId: string;
    title: string;
    department: string;
    status: string;
    isDemo: boolean;
    _count: { applications: number };
  }>;
  topMatches: Array<{
    id: string;
    candidateId: string;
    candidateName: string;
    jobTitle: string;
    matchScore: number | null;
    stage: string;
  }>;
  pendingReviews: Array<{
    id: string;
    candidateId: string;
    candidateName: string;
    jobTitle: string;
    processingStatus: string;
    matchScore: number | null;
  }>;
  upcomingInterviews: Array<{
    id: string;
    interviewDate: string;
    startTime: string;
    endTime: string;
    interviewType: string;
    status: string;
    candidate: { fullName: string };
    job: { title: string };
  }>;
  recentExecutions: Array<{
    id: string;
    workflowName: string;
    status: string;
    startedAt: string;
  }>;
  systemHealth: {
    database: string;
    unresolvedErrors: number;
    integrations: Array<{ provider: string; displayName: string; status: string }>;
  };
}

const SCORE_COLORS = ["#EF4444", "#F59E0B", "#06B6D4", "#22C55E"];

export default function DashboardPage() {
  const { mode } = useAppContext();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/analytics/dashboard?mode=${mode}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  const kpiCards = [
    { label: "Total Jobs", value: data.kpis.totalJobs, icon: Briefcase, color: "text-violet-400" },
    { label: "Active Openings", value: data.kpis.activeJobs, icon: Activity, color: "text-cyan-400" },
    { label: "Total Candidates", value: data.kpis.totalCandidates, icon: Users, color: "text-violet-300" },
    { label: "Resumes Received", value: data.kpis.resumesReceived, icon: Inbox, color: "text-sky-400" },
    { label: "Resumes Processed", value: data.kpis.resumesProcessed, icon: CheckCircle2, color: "text-emerald-400" },
    { label: "Awaiting Review", value: data.kpis.awaitingReview, icon: Clock, color: "text-amber-400" },
    { label: "Shortlisted", value: data.kpis.shortlistedCount, icon: Star, color: "text-emerald-300" },
    { label: "Interviews Scheduled", value: data.kpis.interviewsScheduled, icon: Calendar, color: "text-cyan-300" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Recruitment Operations Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Live database metrics across WF08 screening, deterministic scoring, and human reviews.
          </p>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
            >
              <GlassCard hover className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                  <Icon className={`w-4 h-4 ${kpi.color}`} />
                </div>
                <div className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono text-white">
                  {kpi.value}
                </div>
              </GlassCard>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Applications & Processing Activity Over Time
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Daily intake vs completed deterministic scoring runs
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.applicationsOverTime}>
                <defs>
                  <linearGradient id="gradApps" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradProc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#11182A",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Area type="monotone" dataKey="applications" stroke="#8B5CF6" fill="url(#gradApps)" name="Received" />
                <Area type="monotone" dataKey="processed" stroke="#06B6D4" fill="url(#gradProc)" name="Scored" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Candidate Match Score Distribution
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Advisory relevance bands (never auto-rejecting)
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.scoreDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="range" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#11182A",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} name="Candidates">
                  {data.charts.scoreDistribution.map((_, idx) => (
                    <Cell key={idx} fill={SCORE_COLORS[idx % SCORE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Recruitment Pipeline Funnel
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Current stage distribution across applications
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.pipelineFunnel} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis type="number" stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <YAxis type="category" dataKey="stage" stroke="#94A3B8" fontSize={10} width={135} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#11182A",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="#8B5CF6" radius={[0, 6, 6, 0]} name="Applications" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-1">
            Job-Wise Candidate Distribution
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Volume & average match score per opening
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.jobDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="job" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#11182A",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="#06B6D4" radius={[6, 6, 0, 0]} name="Applicants" />
                <Bar dataKey="avgScore" fill="#8B5CF6" radius={[6, 6, 0, 0]} name="Avg Score %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top Job Matches */}
        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Top Evidence Matches</h3>
            <Link href="/ranking" className="text-xs text-cyan-400 hover:underline flex items-center gap-0.5">
              Ranking <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.topMatches.map((m) => (
              <Link
                key={m.id}
                href={`/candidates/${m.candidateId}`}
                className="block rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 p-3 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-white truncate">{m.candidateName}</span>
                  <ScorePill score={m.matchScore} />
                </div>
                <p className="text-xs text-slate-400 mt-1 truncate">{m.jobTitle}</p>
              </Link>
            ))}
          </div>
        </GlassCard>

        {/* Pending Recruiter Reviews */}
        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Pending Recruiter Reviews</h3>
            <Link href="/pipeline" className="text-xs text-cyan-400 hover:underline flex items-center gap-0.5">
              Pipeline <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.pendingReviews.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">All applications reviewed.</p>
            ) : (
              data.pendingReviews.map((r) => (
                <Link
                  key={r.id}
                  href={`/candidates/${r.candidateId}`}
                  className="block rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 p-3 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white truncate">{r.candidateName}</span>
                    <StatusBadge tone={r.processingStatus === "EXTRACTION_FAILED" ? "danger" : "warning"}>
                      {r.processingStatus === "EXTRACTION_FAILED" ? "Extraction Failed" : "Review Needed"}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 truncate">{r.jobTitle}</p>
                </Link>
              ))
            )}
          </div>
        </GlassCard>

        {/* Upcoming Interviews */}
        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Upcoming Interviews</h3>
            <Link href="/interviews" className="text-xs text-cyan-400 hover:underline flex items-center gap-0.5">
              Schedule <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.upcomingInterviews.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No upcoming interviews.</p>
            ) : (
              data.upcomingInterviews.map((iv) => (
                <div
                  key={iv.id}
                  className="rounded-xl bg-white/[0.03] border border-white/5 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white truncate">
                      {iv.candidate.fullName}
                    </span>
                    <StatusBadge tone={iv.status === "CONFIRMED" ? "success" : "cyan"}>
                      {iv.status}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {iv.job.title} · {new Date(iv.interviewDate).toLocaleDateString()} {iv.startTime}
                  </p>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>

      {/* Bottom Row: Recent Jobs, Recent Applications, Automation & System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Recently Created Jobs</h3>
            <Link href="/jobs" className="text-xs text-cyan-400 hover:underline">Manage</Link>
          </div>
          <div className="space-y-2">
            {data.recentJobs.map((j) => (
              <Link
                key={j.id}
                href={`/jobs?selected=${j.id}`}
                className="flex items-center justify-between rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{j.title}</p>
                  <p className="text-slate-400">{j.jobId} · {j.department}</p>
                </div>
                <StatusBadge tone="violet">{j._count.applications} apps</StatusBadge>
              </Link>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Recent Applications</h3>
            <Link href="/candidates" className="text-xs text-cyan-400 hover:underline">View all</Link>
          </div>
          <div className="space-y-2">
            {data.recentApplications.map((a) => (
              <Link
                key={a.id}
                href={`/candidates/${a.candidateId}`}
                className="flex items-center justify-between rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{a.candidateName}</p>
                  <p className="text-slate-400 truncate">{a.jobTitle}</p>
                </div>
                <StatusBadge tone="neutral">{a.stage.replace(/_/g, " ")}</StatusBadge>
              </Link>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">System Health & Automation</h3>
            <Link href="/automation" className="text-xs text-cyan-400 hover:underline">WF08 Center</Link>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
              <span className="flex items-center gap-2 text-slate-300">
                <FileText className="w-3.5 h-3.5 text-emerald-400" /> PostgreSQL Database
              </span>
              <StatusBadge tone="success">{data.systemHealth.database}</StatusBadge>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
              <span className="flex items-center gap-2 text-slate-300">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" /> Unresolved Errors
              </span>
              <StatusBadge tone={data.systemHealth.unresolvedErrors > 0 ? "danger" : "success"}>
                {data.systemHealth.unresolvedErrors}
              </StatusBadge>
            </div>
            <div className="pt-1">
              <p className="text-[11px] text-slate-400 mb-1.5 flex items-center gap-1">
                <Workflow className="w-3 h-3" /> Recent WF08 Executions
              </p>
              {data.recentExecutions.length === 0 ? (
                <p className="text-slate-500 italic">No webhook executions recorded yet.</p>
              ) : (
                data.recentExecutions.slice(0, 3).map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between py-1 text-[11px]">
                    <span className="text-slate-300 truncate">{ex.workflowName}</span>
                    <StatusBadge
                      tone={
                        ex.status === "SUCCESS"
                          ? "success"
                          : ex.status === "FAILED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {ex.status}
                    </StatusBadge>
                  </div>
                ))
              )}
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
