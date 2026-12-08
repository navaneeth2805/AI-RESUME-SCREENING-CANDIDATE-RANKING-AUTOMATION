"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star, Calendar, ArrowRight } from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { useAppContext } from "@/components/layout/DemoModeContext";

export default function ShortlistedPage() {
  const { mode } = useAppContext();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/applications?stage=SHORTLISTED&mode=${mode}`)
      .then((r) => r.json())
      .then((d) => setApps(d.applications || []))
      .finally(() => setLoading(false));
  }, [mode]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Star className="w-6 h-6 text-emerald-400" /> Shortlisted Candidates
        </h1>
        <p className="text-sm text-slate-400">
          Manually shortlisted by recruiters for technical interviews and hiring manager review.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : apps.length === 0 ? (
        <GlassCard className="p-10 text-center text-sm text-slate-400">
          No shortlisted candidates yet. Review candidates in Ranking or Pipeline to shortlist manually.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {apps.map((a) => (
            <GlassCard key={a.id} hover className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">{a.candidateName}</h3>
                  <p className="text-xs text-slate-400">{a.jobTitle}</p>
                </div>
                <StatusBadge tone="success">Shortlisted</StatusBadge>
              </div>
              <ScorePill score={a.matchScore} />
              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                <Link href={`/interviews`} className="text-cyan-300 hover:underline flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Schedule Interview
                </Link>
                <Link href={`/candidates/${a.candidateId}`} className="text-violet-300 hover:underline flex items-center gap-1">
                  Open Profile <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
