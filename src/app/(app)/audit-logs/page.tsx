"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Search } from "lucide-react";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";

interface AuditRow {
  id: string;
  actorName: string;
  actorEmail: string | null;
  entityType: string;
  entityId: string;
  action: string;
  protectedAttributesUsed: boolean;
  detailsJson: Record<string, unknown>;
  timestamp: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState("ALL");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ entityType });
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/audit-logs?${params.toString()}`);
      const data = await res.json();
      setLogs(data.logs || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [entityType]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" /> Audit Logs & Fairness Ledger
        </h1>
        <p className="text-sm text-slate-400">
          Immutable trail of logins, job creations, scoring runs (`protected_attributes_used=false`), corrections, and stage moves.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search actor, action, or entity ID..."
            className="glass-input pl-10"
          />
        </div>
        <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="glass-input w-48">
          <option value="ALL">All Entities</option>
          <option value="APPLICATION">Applications</option>
          <option value="JOB">Jobs</option>
          <option value="CANDIDATE">Candidates</option>
          <option value="INTERVIEW">Interviews</option>
          <option value="INTEGRATION">Integrations</option>
          <option value="USER">Users</option>
        </select>
      </div>

      <GlassCard className="p-5 overflow-x-auto">
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2.5 pr-3">Timestamp</th>
                <th className="py-2.5 pr-3">Actor</th>
                <th className="py-2.5 pr-3">Entity</th>
                <th className="py-2.5 pr-3">Action</th>
                <th className="py-2.5 pr-3">Protected Attr Used</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-white/[0.03]">
                  <td className="py-3 pr-3 font-mono text-slate-400 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="text-white font-medium">{log.actorName}</div>
                    <div className="text-[11px] text-slate-400">{log.actorEmail}</div>
                  </td>
                  <td className="py-3 pr-3 font-mono text-cyan-300">
                    {log.entityType}:{log.entityId}
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge tone="violet">{log.action}</StatusBadge>
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge tone={log.protectedAttributesUsed ? "danger" : "success"}>
                      {String(log.protectedAttributesUsed)}
                    </StatusBadge>
                  </td>
                  <td className="py-3 font-mono text-[11px] text-slate-400 max-w-md truncate">
                    {JSON.stringify(log.detailsJson)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </GlassCard>
    </div>
  );
}
