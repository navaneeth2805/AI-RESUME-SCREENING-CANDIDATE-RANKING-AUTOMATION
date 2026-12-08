"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Download,
  GitCompare,
  Search,
  Star,
  AlertTriangle,
  Info,
  X,
} from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";

interface RankedCandidate {
  rank: number;
  id: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  stage: string;
  processingStatus: string;
  matchScore: number | null;
  scoreBreakdownJson: Record<string, number | null> | null;
  scoreExplanationsJson: { experience_months?: number } | null;
  matchingSkills: string[];
  missingRequired: string[];
  mandatoryGaps: string[];
  descriptor: { label: string; tone: string };
  candidate: { email: string | null };
}

export default function RankingPage() {
  const { mode } = useAppContext();
  const { toast } = useToast();

  const [jobs, setJobs] = useState<Array<{ id: string; jobId: string; title: string }>>([]);
  const [selectedJobId, setSelectedJobId] = useState("all");
  const [skillFilter, setSkillFilter] = useState("");
  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<RankedCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const loadJobs = async () => {
    const res = await fetch(`/api/jobs?mode=${mode}`);
    const data = await res.json();
    setJobs(data.jobs || []);
  };

  const loadRanking = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (skillFilter.trim()) params.set("skill", skillFilter.trim());
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/jobs/${selectedJobId}/ranking?${params.toString()}`);
      const data = await res.json();
      setCandidates(data.candidates || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, [mode]);

  useEffect(() => {
    void loadRanking();
  }, [selectedJobId]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
          ? [...prev, id]
          : prev
    );
  };

  const handleShortlist = async (appId: string, name: string) => {
    const res = await fetch("/api/reviews/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationDbId: appId,
        action: "shortlist",
        comments: "Shortlisted from Candidate Ranking view",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Cannot shortlist", description: data.error, variant: "error" });
      return;
    }
    toast({ title: `Shortlisted ${name}`, variant: "success" });
    await loadRanking();
  };

  const exportCsv = () => {
    const header = ["Rank", "Candidate", "Email", "Job", "Match Score %", "Descriptor", "Stage", "Missing Required"];
    const rows = candidates.map((c) => [
      c.rank,
      `"${c.candidateName}"`,
      `"${c.candidate.email || ""}"`,
      `"${c.jobTitle}"`,
      c.matchScore ?? "",
      `"${c.descriptor.label}"`,
      c.stage,
      `"${(c.missingRequired || []).join("; ")}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wf08-candidate-ranking-${selectedJobId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const comparedItems = candidates.filter((c) => compareIds.includes(c.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" /> Candidate Ranking & Comparison
          </h1>
          <p className="text-sm text-slate-400">
            Deterministic, explainable evidence scores. High scores never auto-shortlist; low scores never auto-reject.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {compareIds.length >= 2 && (
            <button
              onClick={() => setShowCompare(true)}
              className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <GitCompare className="w-4 h-4" /> Compare ({compareIds.length})
            </button>
          )}
          <button
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 flex items-center gap-1.5"
          >
            <Download className="w-4 h-4 text-cyan-400" /> Export CSV
          </button>
        </div>
      </div>

      <div className="glass-panel rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-cyan-200 border border-cyan-500/20">
        <Info className="w-4 h-4 shrink-0 text-cyan-400" />
        <span>
          Score bands (e.g. 92% Strong evidence match) are descriptive interface labels based on resume evidence — not hiring decisions or job-performance predictions.
        </span>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <select
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          className="glass-input"
        >
          <option value="all">All Job Openings</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.jobId} — {j.title}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadRanking()}
            placeholder="Search candidate..."
            className="glass-input pl-10"
          />
        </div>

        <input
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadRanking()}
          placeholder="Filter by skill (e.g. kubernetes)"
          className="glass-input"
        />

        <button
          onClick={() => void loadRanking()}
          className="px-4 py-2 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-xs font-semibold text-white"
        >
          Apply Ranking Filters
        </button>
      </div>

      {/* Ranking Table */}
      <GlassCard className="p-5 overflow-x-auto">
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2.5 pr-2">Compare</th>
                <th className="py-2.5 pr-3">Rank</th>
                <th className="py-2.5 pr-3">Candidate</th>
                <th className="py-2.5 pr-3">Job Applied</th>
                <th className="py-2.5 pr-3">Match Score</th>
                <th className="py-2.5 pr-3">Req Skills</th>
                <th className="py-2.5 pr-3">Experience</th>
                <th className="py-2.5 pr-3">Projects / Certs</th>
                <th className="py-2.5 pr-3">Missing Req</th>
                <th className="py-2.5 pr-3">Stage</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {candidates.map((c) => {
                const bd = c.scoreBreakdownJson || {};
                const expMonths = c.scoreExplanationsJson?.experience_months || 0;
                return (
                  <tr key={c.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 pr-2">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(c.id)}
                        onChange={() => toggleCompare(c.id)}
                      />
                    </td>
                    <td className="py-3 pr-3 font-mono font-bold text-slate-300">#{c.rank}</td>
                    <td className="py-3 pr-3">
                      <Link href={`/candidates/${c.candidateId}`} className="font-semibold text-white hover:text-cyan-300">
                        {c.candidateName}
                      </Link>
                      <div className="text-[11px] text-slate-400">{c.candidate.email || "No email"}</div>
                    </td>
                    <td className="py-3 pr-3 text-slate-300">{c.jobTitle}</td>
                    <td className="py-3 pr-3">
                      <ScorePill score={c.matchScore} />
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-200">
                      {bd.required_skills !== null && bd.required_skills !== undefined ? `${bd.required_skills}%` : "N/A"}
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-200">
                      {(expMonths / 12).toFixed(1)} yrs
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-300">
                      {bd.projects ?? "—"}% / {bd.certifications ?? "—"}%
                    </td>
                    <td className="py-3 pr-3">
                      {(c.missingRequired || []).length > 0 ? (
                        <span className="text-amber-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          {c.missingRequired.slice(0, 2).join(", ")}
                          {c.missingRequired.length > 2 ? ` +${c.missingRequired.length - 2}` : ""}
                        </span>
                      ) : (
                        <span className="text-emerald-400">None</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge tone="neutral">{c.stage.replace(/_/g, " ")}</StatusBadge>
                    </td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      <Link
                        href={`/candidates/${c.candidateId}`}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200"
                      >
                        Evidence
                      </Link>
                      {c.stage !== "SHORTLISTED" && c.stage !== "HIRED" && (
                        <button
                          onClick={() => handleShortlist(c.id, c.candidateName)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 inline-flex items-center gap-1"
                        >
                          <Star className="w-3 h-3" /> Shortlist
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

      {/* Side-by-Side Comparison Modal */}
      {showCompare && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-panel bg-[#0F1629] rounded-2xl max-w-5xl w-full p-6 border border-white/15 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Side-by-Side Candidate Evidence Comparison</h3>
              <button onClick={() => setShowCompare(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {comparedItems.map((item) => (
                <div key={item.id} className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-white text-sm">{item.candidateName}</p>
                    <p className="text-slate-400">{item.jobTitle}</p>
                  </div>
                  <ScorePill score={item.matchScore} />
                  <div className="space-y-1 pt-2 border-t border-white/10">
                    {Object.entries(item.scoreBreakdownJson || {}).map(([k, v]) => (
                      <div key={k} className="flex justify-between">
                        <span className="text-slate-400 capitalize">{k.replace(/_/g, " ")}</span>
                        <span className="font-mono text-white">{v === null ? "N/A" : `${v}%`}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-white/10">
                    <p className="text-slate-400 mb-1">Matched Skills</p>
                    <div className="flex flex-wrap gap-1">
                      {(item.matchingSkills || []).map((s) => (
                        <StatusBadge key={s} tone="success">{s}</StatusBadge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-slate-400 mb-1">Missing Mandatory</p>
                    <p className="text-amber-300">{item.missingRequired?.join(", ") || "None"}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
