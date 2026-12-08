"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, FileText, Plus } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";

const PIE_COLORS = ["#8B5CF6", "#06B6D4", "#22C55E", "#F59E0B", "#EF4444", "#A855F7"];

export default function AnalyticsPage() {
  const { mode } = useAppContext();
  const { toast } = useToast();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobId, setJobId] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mode, jobId });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const [aRes, rRes] = await Promise.all([
        fetch(`/api/analytics/recruitment?${params.toString()}`),
        fetch(`/api/reports`),
      ]);
      setData(await aRes.json());
      const rJson = await rRes.json();
      setReports(rJson.reports || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics();
  }, [mode, jobId]);

  const generateReport = async (reportType: string) => {
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportType }),
    });
    if (res.ok) {
      toast({ title: `${reportType} report generated & persisted`, variant: "success" });
      await loadAnalytics();
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["Metric", "Value"],
      ["Total Applications", data.summary.totalApplications],
      ["Average Match Score %", data.summary.avgMatchScore],
      ["Total Interviews", data.summary.totalInterviews],
      ["Review Actions", data.summary.reviewActions],
      [],
      ["Stage", "Count"],
      ...data.charts.stageDistribution.map((s: { stage: string; count: number }) => [s.stage, s.count]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wf08-recruitment-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    if (!data) return;
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Recruitment Summary");
    ws.addRow(["Metric", "Value"]);
    ws.addRow(["Total Applications", data.summary.totalApplications]);
    ws.addRow(["Average Match Score %", data.summary.avgMatchScore]);
    ws.addRow(["Total Interviews", data.summary.totalInterviews]);
    ws.addRow(["Review Actions", data.summary.reviewActions]);
    ws.addRow([]);
    ws.addRow(["Pipeline Stage", "Applications"]);
    for (const s of data.charts.stageDistribution) {
      ws.addRow([s.stage, s.count]);
    }
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wf08-recruitment-analytics.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = async () => {
    if (!data) return;
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("WF08 Recruitment Analytics Report", 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toISOString()}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [["Metric", "Value"]],
      body: [
        ["Total Applications", String(data.summary.totalApplications)],
        ["Average Advisory Match Score", `${data.summary.avgMatchScore}%`],
        ["Interviews Scheduled/Logged", String(data.summary.totalInterviews)],
        ["Recruiter Review Actions", String(data.summary.reviewActions)],
      ],
    });

    autoTable(doc, {
      head: [["Pipeline Stage", "Count"]],
      body: data.charts.stageDistribution.map((s: { stage: string; count: number }) => [
        s.stage,
        String(s.count),
      ]),
    });

    doc.save("wf08-recruitment-analytics.pdf");
  };

  if (loading || !data) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-cyan-400" /> Analytics & Reporting Center
          </h1>
          <p className="text-sm text-slate-400">
            Actual PostgreSQL recruitment telemetry, saved WF08 reports, and CSV / Excel / PDF exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportCsv} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button onClick={exportExcel} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-emerald-300 flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
          </button>
          <button onClick={exportPdf} className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-violet-300 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="glass-input">
          <option value="ALL">All Jobs</option>
          {(data.jobs || []).map((j: { id: string; jobId: string; title: string }) => (
            <option key={j.id} value={j.id}>{j.jobId} — {j.title}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="glass-input" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="glass-input" />
        <button onClick={() => void loadAnalytics()} className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white">
          Apply Date & Job Filter
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <p className="text-xs text-slate-400">Applications</p>
          <p className="text-2xl font-bold font-mono text-white mt-1">{data.summary.totalApplications}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-400">Avg Advisory Score</p>
          <p className="text-2xl font-bold font-mono text-cyan-300 mt-1">{data.summary.avgMatchScore}%</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-400">Interviews</p>
          <p className="text-2xl font-bold font-mono text-violet-300 mt-1">{data.summary.totalInterviews}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-400">Recruiter Review Actions</p>
          <p className="text-2xl font-bold font-mono text-emerald-300 mt-1">{data.summary.reviewActions}</p>
        </GlassCard>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Applications by Job</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.applicationsByJob}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="job" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#11182A", borderRadius: "12px", borderColor: "rgba(255,255,255,0.12)" }} />
                <Bar dataKey="count" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Resume Source Channels</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.charts.sourceDistribution} dataKey="count" nameKey="source" cx="50%" cy="50%" outerRadius={85} label>
                  {data.charts.sourceDistribution.map((_: unknown, i: number) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#11182A", borderRadius: "12px", borderColor: "rgba(255,255,255,0.12)" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Generate & Saved Reports */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">Saved Recruitment Reports (WF08 Analytics)</h3>
          <div className="flex gap-2">
            {["DAILY", "WEEKLY", "MONTHLY"].map((t) => (
              <button
                key={t}
                onClick={() => generateReport(t)}
                className="px-3 py-1.5 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/30 text-xs text-violet-200 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Generate {t}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          {reports.length === 0 ? (
            <p className="text-xs text-slate-400">No reports saved yet. Generate a daily, weekly, or monthly report above.</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-white">{r.title}</p>
                  <p className="text-slate-400">Generated by {r.generatedBy} · {new Date(r.createdAt).toLocaleString()}</p>
                </div>
                <StatusBadge tone="cyan">
                  {r.payloadJson?.applicationsCount ?? 0} apps · Avg {r.payloadJson?.avgScore ?? "—"}%
                </StatusBadge>
              </div>
            ))
          )}
        </div>
      </GlassCard>
    </div>
  );
}
