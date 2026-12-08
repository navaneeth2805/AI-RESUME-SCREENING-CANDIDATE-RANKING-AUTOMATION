"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Users,
  Trash2,
  PauseCircle,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { GlassCard, LoadingSkeleton, StatusBadge } from "@/components/ui/GlassCard";
import { useToast } from "@/components/ui/Toast";
import { useAppContext } from "@/components/layout/DemoModeContext";

interface JobRecord {
  id: string;
  jobId: string;
  title: string;
  department: string;
  hiringManager: string;
  location: string;
  employmentType: string;
  description: string;
  status: string;
  mandatorySkills: string[];
  preferredSkills: string[];
  minExperienceYears: number;
  experienceDomain: string | null;
  requiredCertifications: string[];
  optionalRequirements: string[];
  applicationDeadline: string | null;
  weightsJson: Record<string, number>;
  requirementsJson: {
    ambiguities?: Array<{ text: string; reason: string }>;
    compliance_flags?: string[];
    competencies?: string[];
  } | null;
  complianceFlagsJson: string[];
  needsClarification: boolean;
  recruiterOwner: string | null;
  isDemo: boolean;
  createdAt: string;
  _count: { applications: number; interviews: number };
}

const DEFAULT_WEIGHTS = {
  required_skills: 35,
  preferred_skills: 15,
  relevant_experience: 20,
  projects: 15,
  certifications: 5,
  qualifications: 10,
};

export default function JobsPage() {
  const { mode } = useAppContext();
  const { toast } = useToast();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedJob, setSelectedJob] = useState<JobRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [hiringManager, setHiringManager] = useState("");
  const [location, setLocation] = useState("Remote");
  const [employmentType, setEmploymentType] = useState("Full-time");
  const [description, setDescription] = useState("");
  const [responsibilities, setResponsibilities] = useState("");
  const [mandatorySkills, setMandatorySkills] = useState("");
  const [preferredSkills, setPreferredSkills] = useState("");
  const [minExperienceYears, setMinExperienceYears] = useState(3);
  const [experienceDomain, setExperienceDomain] = useState("");
  const [educationLevel, setEducationLevel] = useState("Bachelor");
  const [equivalentExpAllowed, setEquivalentExpAllowed] = useState(true);
  const [requiredCertifications, setRequiredCertifications] = useState("");
  const [optionalRequirements, setOptionalRequirements] = useState("");
  const [deadline, setDeadline] = useState("");
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mode, status: statusFilter });
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/jobs?${params.toString()}`);
      const data = await res.json();
      setJobs(data.jobs || []);
      if (!selectedJob && data.jobs?.length > 0) {
        setSelectedJob(data.jobs[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, [mode, statusFilter]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          department,
          hiringManager,
          location,
          employmentType,
          description,
          responsibilities: responsibilities.split("\n").map((s) => s.trim()).filter(Boolean),
          mandatorySkills: mandatorySkills.split(",").map((s) => s.trim()).filter(Boolean),
          preferredSkills: preferredSkills.split(",").map((s) => s.trim()).filter(Boolean),
          minExperienceYears: Number(minExperienceYears),
          experienceDomain,
          educationRequirements: {
            min_level: educationLevel || null,
            fields: [],
            equivalent_experience_allowed: equivalentExpAllowed,
          },
          requiredCertifications: requiredCertifications.split(",").map((s) => s.trim()).filter(Boolean),
          optionalRequirements: optionalRequirements.split(",").map((s) => s.trim()).filter(Boolean),
          applicationDeadline: deadline || null,
          weights,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Failed to create job", description: data.error, variant: "error" });
        return;
      }
      toast({
        title: `Created ${data.job.jobId}: ${data.job.title}`,
        description: `Requirement analysis: ${data.analysisMethod}. WF08 webhook: ${data.webhookResult.status}.`,
        variant: "success",
      });
      setShowCreate(false);
      setTitle("");
      setDescription("");
      setSelectedJob(data.job);
      await loadJobs();
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (job: JobRecord) => {
    const nextStatus = job.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch(`/api/jobs/${job.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast({ title: `Job ${job.jobId} set to ${nextStatus}`, variant: "info" });
      await loadJobs();
    }
  };

  const archiveJob = async (job: JobRecord) => {
    const res = await fetch(`/api/jobs/${job.id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: `Job ${job.jobId} archived`, variant: "warning" });
      setSelectedJob(null);
      await loadJobs();
    }
  };

  const totalWeight = Object.values(weights).reduce((s, v) => s + Number(v || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Job Openings & Requirement Analysis</h1>
          <p className="text-sm text-slate-400">
            Configure scoring weights, trigger WF08 job analysis, and review fairness compliance flags.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-medium text-white flex items-center gap-2 shadow-glow transition"
        >
          <Plus className="w-4 h-4" />
          {showCreate ? "Close Form" : "Create Job Opening"}
        </button>
      </div>

      {/* Create Job Modal / Expandable Panel */}
      {showCreate && (
        <GlassCard className="p-6 border border-violet-500/30">
          <form onSubmit={handleCreateJob} className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-violet-400" /> New Job Opening & WF08 Analysis
              </h2>
              <span className="text-xs text-slate-400">
                Protected-attribute requirements are automatically flagged for human review
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Job Title *</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Backend Engineer" className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Department *</label>
                <input required value={department} onChange={(e) => setDepartment(e.target.value)} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Hiring Manager *</label>
                <input required value={hiringManager} onChange={(e) => setHiringManager(e.target.value)} placeholder="e.g. David Chen" className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Location *</label>
                <input required value={location} onChange={(e) => setLocation(e.target.value)} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Employment Type</label>
                <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className="glass-input">
                  <option value="Full-time">Full-time</option>
                  <option value="Contract">Contract</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Application Deadline</label>
                <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="glass-input" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Job Description * (min 20 chars)</label>
                <textarea required rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe core role scope, technical stack, and objective criteria..." className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Responsibilities (one per line)</label>
                <textarea rows={4} value={responsibilities} onChange={(e) => setResponsibilities(e.target.value)} placeholder="Architect resilient APIs&#10;Mentor backend engineers" className="glass-input" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Mandatory Skills (comma-separated)</label>
                <input value={mandatorySkills} onChange={(e) => setMandatorySkills(e.target.value)} placeholder="python, postgresql, docker, kubernetes" className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Preferred Skills (comma-separated)</label>
                <input value={preferredSkills} onChange={(e) => setPreferredSkills(e.target.value)} placeholder="aws, redis, terraform" className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Required Certifications</label>
                <input value={requiredCertifications} onChange={(e) => setRequiredCertifications(e.target.value)} placeholder="AWS Solutions Architect" className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Minimum Experience (Years)</label>
                <input type="number" min={0} step={0.5} value={minExperienceYears} onChange={(e) => setMinExperienceYears(Number(e.target.value))} className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Experience Domain</label>
                <input value={experienceDomain} onChange={(e) => setExperienceDomain(e.target.value)} placeholder="backend distributed systems" className="glass-input" />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Minimum Education Level</label>
                <div className="flex gap-2 items-center">
                  <select value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} className="glass-input">
                    <option value="">Not Required</option>
                    <option value="Bachelor">Bachelor</option>
                    <option value="Master">Master</option>
                    <option value="PhD">PhD</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
                    <input type="checkbox" checked={equivalentExpAllowed} onChange={(e) => setEquivalentExpAllowed(e.target.checked)} />
                    Equiv. Exp OK
                  </label>
                </div>
              </div>
            </div>

            {/* Configurable Scoring Weights */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" /> Configurable Scoring Weights (Auto-renormalized if a component has no requirement)
                </span>
                <StatusBadge tone={totalWeight === 100 ? "success" : "warning"}>
                  Sum: {totalWeight}%
                </StatusBadge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {Object.entries(weights).map(([k, v]) => (
                  <div key={k}>
                    <label className="block text-[11px] text-slate-400 capitalize mb-1">
                      {k.replace(/_/g, " ")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={v}
                      onChange={(e) =>
                        setWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                      }
                      className="glass-input py-1.5 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl bg-white/5 text-sm text-slate-300">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 text-sm font-semibold text-white">
                {submitting ? "Saving & Analyzing..." : "Save & Analyze Requirements"}
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadJobs()}
            placeholder="Filter jobs by title, department, or code..."
            className="glass-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="glass-input w-44"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PAUSED">Paused</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {/* Master-Detail Grid */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Job List */}
          <div className="lg:col-span-5 space-y-3">
            {jobs.length === 0 ? (
              <GlassCard className="p-8 text-center text-sm text-slate-400">
                No job openings found. Create one above to begin screening.
              </GlassCard>
            ) : (
              jobs.map((job) => (
                <GlassCard
                  key={job.id}
                  hover
                  className={`p-4 cursor-pointer ${
                    selectedJob?.id === job.id ? "border-violet-500/60 bg-violet-500/10" : ""
                  }`}
                >
                  <div onClick={() => setSelectedJob(job)} className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono text-cyan-300">{job.jobId}</span>
                        <h3 className="text-base font-semibold text-white">{job.title}</h3>
                      </div>
                      <StatusBadge tone={job.status === "ACTIVE" ? "success" : "warning"}>
                        {job.status}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-slate-400">
                      {job.department} · {job.location} · {job.employmentType}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <StatusBadge tone="violet">
                        <Users className="w-3 h-3" /> {job._count.applications} applicants
                      </StatusBadge>
                      {job.isDemo && <StatusBadge tone="warning">Demo</StatusBadge>}
                      {(job.complianceFlagsJson?.length || 0) > 0 && (
                        <StatusBadge tone="danger">
                          <AlertTriangle className="w-3 h-3" /> Compliance Review
                        </StatusBadge>
                      )}
                    </div>
                  </div>
                </GlassCard>
              ))
            )}
          </div>

          {/* Job Detail & Structured Requirements */}
          <div className="lg:col-span-7">
            {selectedJob ? (
              <GlassCard className="p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-cyan-300">{selectedJob.jobId}</span>
                      <StatusBadge tone={selectedJob.status === "ACTIVE" ? "success" : "warning"}>
                        {selectedJob.status}
                      </StatusBadge>
                    </div>
                    <h2 className="text-xl font-bold text-white mt-1">{selectedJob.title}</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Hiring Manager: {selectedJob.hiringManager} · {selectedJob.department} · {selectedJob.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/ranking?jobId=${selectedJob.id}`}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-xs font-medium text-cyan-200"
                    >
                      View Ranking
                    </Link>
                    <button
                      onClick={() => toggleStatus(selectedJob)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
                      title={selectedJob.status === "ACTIVE" ? "Pause Job" : "Activate Job"}
                    >
                      {selectedJob.status === "ACTIVE" ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => archiveJob(selectedJob)}
                      className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-300"
                      title="Archive Job"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {selectedJob.complianceFlagsJson?.length > 0 && (
                  <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-red-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Discriminatory / Protected-Attribute Requirement Flagged
                    </p>
                    <ul className="text-xs text-red-200 list-disc pl-5">
                      {selectedJob.complianceFlagsJson.map((flag, i) => (
                        <li key={i}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Job Description
                  </h4>
                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                    {selectedJob.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2">
                    <h4 className="text-xs font-semibold text-violet-300">Mandatory Skills & Experience</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedJob.mandatorySkills || []).map((s) => (
                        <StatusBadge key={s} tone="violet">{s}</StatusBadge>
                      ))}
                    </div>
                    <p className="text-xs text-slate-400 pt-1">
                      Min Experience: <strong className="text-white">{selectedJob.minExperienceYears} yrs</strong>
                      {selectedJob.experienceDomain ? ` (${selectedJob.experienceDomain})` : ""}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2">
                    <h4 className="text-xs font-semibold text-cyan-300">Preferred Skills & Certifications</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedJob.preferredSkills || []).map((s) => (
                        <StatusBadge key={s} tone="cyan">{s}</StatusBadge>
                      ))}
                    </div>
                    {(selectedJob.requiredCertifications || []).length > 0 && (
                      <p className="text-xs text-slate-400 pt-1">
                        Certs: <strong className="text-white">{selectedJob.requiredCertifications.join(", ")}</strong>
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                  <h4 className="text-xs font-semibold text-slate-300 mb-2">Scoring Weights</h4>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                    {Object.entries(selectedJob.weightsJson || DEFAULT_WEIGHTS).map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-white/[0.04] p-2">
                        <div className="text-[10px] text-slate-400 capitalize">{k.replace(/_/g, " ")}</div>
                        <div className="text-sm font-mono font-bold text-white mt-0.5">{v}%</div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedJob.requirementsJson?.ambiguities && selectedJob.requirementsJson.ambiguities.length > 0 && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-4 space-y-1.5">
                    <h4 className="text-xs font-semibold text-amber-300">Ambiguities Excluded from Mandatory Scoring</h4>
                    {selectedJob.requirementsJson.ambiguities.map((a, idx) => (
                      <p key={idx} className="text-xs text-amber-100">
                        &ldquo;{a.text}&rdquo; — {a.reason}
                      </p>
                    ))}
                  </div>
                )}
              </GlassCard>
            ) : (
              <GlassCard className="p-10 text-center text-sm text-slate-400">
                <Briefcase className="w-8 h-8 mx-auto mb-2 opacity-50" />
                Select a job opening to inspect analyzed requirements and scoring weights.
              </GlassCard>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
