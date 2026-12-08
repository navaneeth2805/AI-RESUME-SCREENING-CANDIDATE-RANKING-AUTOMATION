"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, ShieldAlert, CheckCircle2, HelpCircle } from "lucide-react";
import { GlassCard, LoadingSkeleton, ScorePill, StatusBadge } from "@/components/ui/GlassCard";
import { useAppContext } from "@/components/layout/DemoModeContext";

export default function AiAnalysisPage() {
  const { mode } = useAppContext();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/applications?mode=${mode}`)
      .then((r) => r.json())
      .then((d) => setApps(d.applications || []))
      .finally(() => setLoading(false));
  }, [mode]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-violet-400" /> AI Analysis & Explainability Explorer
        </h1>
        <p className="text-sm text-slate-400">
          Inspect Claude structured summaries, deterministic `wf08-score-v1` breakdowns, mandatory gaps, and prompt-injection scans.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="space-y-4">
          {apps.map((a) => (
            <GlassCard key={a.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/candidates/${a.candidateId}`} className="text-base font-semibold text-white hover:text-cyan-300">
                    {a.candidateName}
                  </Link>
                  <span className="text-xs text-slate-400 ml-2">· {a.jobTitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  {a.injectionSuspected && (
                    <StatusBadge tone="danger">
                      <ShieldAlert className="w-3 h-3" /> Injection Flagged
                    </StatusBadge>
                  )}
                  <ScorePill score={a.matchScore} />
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {a.summaryDetailed || a.summaryShort || "Summary awaiting processing."}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                <div>
                  <span className="text-emerald-300 font-semibold flex items-center gap-1 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Evidenced Skills ({(a.matchingSkills || []).length})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(a.matchingSkills || []).map((s: string) => (
                      <StatusBadge key={s} tone="success">{s}</StatusBadge>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-amber-300 font-semibold flex items-center gap-1 mb-1">
                    <HelpCircle className="w-3.5 h-3.5" /> Clarifications ({(a.clarificationsJson || []).length})
                  </span>
                  <ul className="text-slate-300 list-disc pl-4 space-y-0.5">
                    {(a.clarificationsJson || []).slice(0, 3).map((q: string, idx: number) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
