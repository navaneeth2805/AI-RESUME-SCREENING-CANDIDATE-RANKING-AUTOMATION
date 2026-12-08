"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Users, AlertTriangle, ArrowRight, Mail, MapPin } from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { useAppContext } from "@/components/layout/DemoModeContext";

interface CandidateRow {
  id: string;
  candidateId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  identityReviewFlag: boolean;
  isDemo: boolean;
  applications: Array<{
    id: string;
    jobTitle: string;
    stage: string;
    matchScore: number | null;
    duplicateStatus: string;
    injectionSuspected: boolean;
  }>;
}

export default function CandidatesPage() {
  const { mode } = useAppContext();
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mode });
      if (search.trim()) params.set("search", search.trim());
      if (flaggedOnly) params.set("flagged", "true");
      const res = await fetch(`/api/candidates?${params.toString()}`);
      const data = await res.json();
      setCandidates(data.candidates || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [mode, flaggedOnly]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Candidates Directory</h1>
          <p className="text-sm text-slate-400">
            Inspect extracted profiles, duplicate identity flags, and multi-job application history.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300 glass-panel px-3 py-2 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={flaggedOnly}
            onChange={(e) => setFlaggedOnly(e.target.checked)}
          />
          Identity Review Flagged Only
        </label>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
          placeholder="Search by name, email, location, or CAN ID..."
          className="glass-input pl-10"
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : candidates.length === 0 ? (
        <GlassCard className="p-10 text-center text-sm text-slate-400">
          <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
          No candidates match your current filter.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {candidates.map((c) => {
            const latestApp = c.applications[0];
            return (
              <Link key={c.id} href={`/candidates/${c.id}`}>
                <GlassCard hover className="p-5 h-full flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono text-violet-300">{c.candidateId}</span>
                        <h3 className="text-base font-semibold text-white">{c.fullName}</h3>
                      </div>
                      {c.isDemo && <StatusBadge tone="warning">Demo</StatusBadge>}
                    </div>

                    <div className="space-y-1 text-xs text-slate-400">
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                        {c.email || "Missing email (clarification needed)"}
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        {c.location || "Location not stated"}
                      </p>
                    </div>

                    {c.identityReviewFlag && (
                      <StatusBadge tone="warning">
                        <AlertTriangle className="w-3 h-3" /> Possible Duplicate Identity
                      </StatusBadge>
                    )}
                    {latestApp?.injectionSuspected && (
                      <StatusBadge tone="danger">
                        <AlertTriangle className="w-3 h-3" /> Prompt Injection Flagged
                      </StatusBadge>
                    )}
                  </div>

                  {latestApp && (
                    <div className="pt-3 border-t border-white/10 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-300 truncate">{latestApp.jobTitle}</span>
                        <StatusBadge tone="neutral">{latestApp.stage.replace(/_/g, " ")}</StatusBadge>
                      </div>
                      <div className="flex items-center justify-between">
                        <ScorePill score={latestApp.matchScore} />
                        <span className="text-xs text-cyan-400 flex items-center gap-1">
                          Profile <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  )}
                </GlassCard>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
