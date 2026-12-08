import prisma from "@/lib/db/prisma";
import { JobStatus, Prisma } from "@prisma/client";
import { analyzeJobRequirementsWithClaude } from "@/lib/ai/claude";
import { getAnthropicCredentials } from "@/lib/ai/credentials";
import { DEFAULT_SCORING_WEIGHTS, ScoringWeights } from "@/lib/scoring/engine";
import { dispatchN8nWebhook } from "@/lib/n8n/client";
import { recordAnalyticsEvent, recordAudit } from "@/services/audit.service";
import { scanJobComplianceFlags } from "@/lib/security/fairness";

export interface CreateJobInput {
  jobId?: string;
  title: string;
  department: string;
  hiringManager: string;
  location: string;
  employmentType: string;
  description: string;
  responsibilities: string[];
  mandatorySkills: string[];
  preferredSkills: string[];
  minExperienceYears: number;
  experienceDomain?: string;
  educationRequirements?: {
    min_level?: string | null;
    fields?: string[];
    equivalent_experience_allowed?: boolean;
  };
  requiredCertifications: string[];
  optionalRequirements: string[];
  applicationDeadline?: string | null;
  weights?: Partial<ScoringWeights>;
  recruiterOwner?: string;
  status?: JobStatus;
}

export async function createAndAnalyzeJob(params: {
  organizationId: string;
  actor: { userId: string; name: string; email: string };
  input: CreateJobInput;
}) {
  const { organizationId, actor, input } = params;

  const existingCount = await prisma.job.count({ where: { organizationId } });
  const generatedJobId =
    input.jobId?.trim() || `JOB-${String(existingCount + 1).padStart(3, "0")}`;

  const weights: ScoringWeights = {
    ...DEFAULT_SCORING_WEIGHTS,
    ...(input.weights || {}),
  };

  // Run Claude or structured fallback analysis + local compliance scan
  const creds = await getAnthropicCredentials(organizationId);
  const analysis = await analyzeJobRequirementsWithClaude(
    {
      title: input.title,
      description: input.description,
      responsibilities: input.responsibilities,
      mandatory_skills: input.mandatorySkills,
      preferred_skills: input.preferredSkills,
      min_experience_years: input.minExperienceYears,
      experience_domain: input.experienceDomain,
      education_requirements: input.educationRequirements?.min_level || undefined,
      required_certifications: input.requiredCertifications,
    },
    creds
  );

  const localFlags = scanJobComplianceFlags(
    `${input.title}\n${input.description}\n${input.responsibilities.join("\n")}`
  );
  const allFlags = Array.from(
    new Set([
      ...analysis.requirements.compliance_flags,
      ...localFlags.map((f) => `${f.term}: "${f.excerpt}" (${f.reason})`),
    ])
  );

  const needsClarification =
    allFlags.length > 0 || (analysis.requirements.ambiguities || []).length > 0;

  const job = await prisma.job.create({
    data: {
      jobId: generatedJobId,
      organizationId,
      title: input.title,
      department: input.department,
      hiringManager: input.hiringManager,
      location: input.location,
      employmentType: input.employmentType || "Full-time",
      description: input.description,
      responsibilitiesJson: input.responsibilities,
      mandatorySkills: analysis.requirements.mandatory.skills,
      preferredSkills: analysis.requirements.preferred.skills,
      minExperienceYears: input.minExperienceYears ?? 0,
      experienceDomain: input.experienceDomain || null,
      educationRequirementsJson: (input.educationRequirements ||
        analysis.requirements.mandatory.education) as Prisma.InputJsonValue,
      requiredCertifications: input.requiredCertifications,
      optionalRequirements: input.optionalRequirements,
      status: input.status || "ACTIVE",
      applicationDeadline: input.applicationDeadline ? new Date(input.applicationDeadline) : null,
      requirementsJson: analysis.requirements as unknown as Prisma.InputJsonValue,
      weightsJson: weights as unknown as Prisma.InputJsonValue,
      needsClarification,
      complianceFlagsJson: allFlags,
      source: "web_portal",
      recruiterOwner: input.recruiterOwner || actor.email,
      isDemo: false,
    },
  });

  // Trigger WF08 Job Intake webhook (non-blocking if n8n not configured)
  const webhookResult = await dispatchN8nWebhook({
    organizationId,
    workflowKey: "wf08-4",
    idempotencyKey: `job-${job.id}`,
    payload: {
      job_id: job.jobId,
      title: job.title,
      department: job.department,
      hiring_manager: job.hiringManager,
      location: job.location,
      employment_type: job.employmentType,
      description: job.description,
      required_skills: job.mandatorySkills,
      preferred_skills: job.preferredSkills,
      weights,
      requirements_json: job.requirementsJson,
    },
  });

  await recordAudit({
    organizationId,
    actorId: actor.userId,
    actorName: actor.name,
    actorEmail: actor.email,
    entityType: "JOB",
    entityId: job.jobId,
    action: "JOB_CREATED",
    details: {
      analysis_method: analysis.method,
      compliance_flags_count: allFlags.length,
      n8n_status: webhookResult.status,
    },
  });

  await recordAnalyticsEvent({
    organizationId,
    eventType: "JOB_CREATED",
    jobId: job.id,
    metadata: { jobId: job.jobId, department: job.department },
  });

  return {
    job,
    analysisMethod: analysis.method,
    analysisWarning: analysis.warning,
    webhookResult,
  };
}
