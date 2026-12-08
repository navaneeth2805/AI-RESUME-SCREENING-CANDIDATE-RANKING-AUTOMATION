import crypto from "node:crypto";
import prisma from "@/lib/db/prisma";
import { DuplicateStatus, Prisma } from "@prisma/client";
import {
  extractTextFromResumeBuffer,
  saveResumeFile,
  validateResumeFile,
} from "@/lib/storage/files";
import { sha256Hex } from "@/lib/security/encryption";
import {
  CandidateProfileSchema,
  detectPromptInjection,
  JobRequirements,
  JobRequirementsSchema,
  SCORING_FIELD_WHITELIST,
  stripProhibitedFields,
} from "@/lib/security/fairness";
import {
  extractCandidateProfileWithClaude,
  generateCandidateSummaryWithClaude,
} from "@/lib/ai/claude";
import { getAnthropicCredentials } from "@/lib/ai/credentials";
import {
  DEFAULT_SCORING_WEIGHTS,
  scoreCandidateDeterministic,
  ScoringWeights,
} from "@/lib/scoring/engine";
import { dispatchN8nWebhook } from "@/lib/n8n/client";
import { recordAnalyticsEvent, recordAudit } from "@/services/audit.service";
import { createNotification } from "@/services/notification.service";

function buildIdentityKey(email?: string | null, phone?: string | null, fullName?: string | null): string {
  if (email && email.trim()) {
    return `email:${email.trim().toLowerCase()}`;
  }
  if (phone && phone.replace(/\D/g, "").length >= 7) {
    return `phone:${phone.replace(/\D/g, "")}`;
  }
  if (fullName && fullName.trim()) {
    return `name:${fullName.trim().toLowerCase().replace(/\s+/g, "_")}`;
  }
  return `anon:${crypto.randomUUID().slice(0, 12)}`;
}

export async function intakeResumeUpload(params: {
  organizationId: string;
  actor: { userId: string; name: string; email: string };
  jobDbId: string | null;
  filename: string;
  mimeType: string;
  buffer: Buffer;
  candidateEmail?: string | null;
  candidateName?: string | null;
  sourceChannel?: string;
  recruiterOwner?: string | null;
}) {
  const { organizationId, actor, buffer, filename, mimeType } = params;

  // 1. Validate file extension & size
  const validation = validateResumeFile(filename, buffer.length);
  if (!validation.valid) {
    await prisma.errorLog.create({
      data: {
        organizationId,
        workflowName: "WF08 Resume Intake & Validation",
        stage: "FILE_VALIDATION",
        severity: "WARNING",
        message: validation.error || "Invalid file upload",
        detailsJson: { filename, sizeBytes: buffer.length },
        retryable: false,
      },
    });
    await recordAnalyticsEvent({
      organizationId,
      eventType: "INTAKE_REJECTED_FILE",
      metadata: { filename, reason: validation.error },
    });
    throw new Error(validation.error);
  }

  // 2. Compute file hash & save original file securely first
  const fileHash = sha256Hex(buffer);
  const storageRef = await saveResumeFile(organizationId, fileHash, filename, buffer);

  const job = params.jobDbId
    ? await prisma.job.findFirst({
        where: { id: params.jobDbId, organizationId },
      })
    : null;

  const jobCode = job ? job.jobId : "UNASSIGNED";
  const deterministicAppId = `APP-${fileHash.slice(0, 12).toUpperCase()}-${jobCode}`;

  // 3. Check exact duplicate (same file + same job)
  if (job) {
    const existingApp = await prisma.application.findUnique({
      where: {
        organizationId_applicationId: {
          organizationId,
          applicationId: deterministicAppId,
        },
      },
      include: { candidate: true, resume: true },
    });
    if (existingApp) {
      await recordAudit({
        organizationId,
        actorId: actor.userId,
        actorName: actor.name,
        actorEmail: actor.email,
        entityType: "APPLICATION",
        entityId: existingApp.applicationId,
        action: "DUPLICATE_SKIPPED",
        details: { fileHash, filename, jobId: job.jobId },
      });
      await recordAnalyticsEvent({
        organizationId,
        eventType: "DUPLICATE_SKIPPED",
        jobId: job.id,
        applicationId: existingApp.id,
      });
      return {
        duplicateSkipped: true,
        application: existingApp,
        message: "Identical resume already submitted for this job opening; skipped duplicate.",
      };
    }
  }

  // 4. Determine candidate & duplicate status (MULTIPLE_APPLICATION / UPDATED_RESUME / POSSIBLE_DUPLICATE_IDENTITY / NEW)
  let duplicateStatus: DuplicateStatus = "NEW";
  let duplicateOf: string | null = null;
  let identityReviewFlag = false;

  const cleanEmail = params.candidateEmail?.trim().toLowerCase() || null;
  const cleanName = params.candidateName?.trim() || null;

  // Check same file in a different job
  const sameFileResume = await prisma.resume.findFirst({
    where: { organizationId, fileHash },
    include: { candidate: true },
  });

  let candidate = sameFileResume?.candidate || null;
  if (candidate) {
    duplicateStatus = "MULTIPLE_APPLICATION";
    duplicateOf = sameFileResume?.resumeId || null;
  } else if (cleanEmail) {
    candidate = await prisma.candidate.findFirst({
      where: { organizationId, email: cleanEmail },
    });
    if (candidate) {
      duplicateStatus = "UPDATED_RESUME";
      duplicateOf = candidate.latestResumeHash;
    }
  } else if (cleanName) {
    const possibleMatch = await prisma.candidate.findFirst({
      where: {
        organizationId,
        fullName: { equals: cleanName, mode: "insensitive" },
      },
    });
    if (possibleMatch) {
      duplicateStatus = "POSSIBLE_DUPLICATE_IDENTITY";
      duplicateOf = possibleMatch.candidateId;
      identityReviewFlag = true;
      // Never auto-merge uncertain name-only identities!
    }
  }

  if (!candidate) {
    const candCount = await prisma.candidate.count({ where: { organizationId } });
    const candCode = `CAN-${String(candCount + 1).padStart(4, "0")}-${fileHash.slice(0, 4).toUpperCase()}`;
    candidate = await prisma.candidate.create({
      data: {
        candidateId: candCode,
        organizationId,
        identityKey: buildIdentityKey(cleanEmail, null, cleanName || filename),
        fullName: cleanName || filename.replace(/\.[^.]+$/, ""),
        email: cleanEmail,
        latestResumeHash: fileHash,
        resumeVersionCount: 1,
        applicationCount: 1,
        identityReviewFlag,
      },
    });
  } else {
    await prisma.candidate.update({
      where: { id: candidate.id },
      data: {
        latestResumeHash: fileHash,
        resumeVersionCount:
          duplicateStatus === "UPDATED_RESUME"
            ? { increment: 1 }
            : candidate.resumeVersionCount,
        applicationCount: { increment: 1 },
      },
    });
  }

  const resumeCode = `RES-${fileHash.slice(0, 10).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
  const resume = await prisma.resume.create({
    data: {
      resumeId: resumeCode,
      organizationId,
      candidateId: candidate.id,
      fileHash,
      filename,
      mimeType,
      sizeBytes: buffer.length,
      sourceChannel: params.sourceChannel || "MANUAL_UPLOAD",
      storageRef,
      extractionStatus: "PENDING",
      versionNo: duplicateStatus === "UPDATED_RESUME" ? candidate.resumeVersionCount + 1 : 1,
    },
  });

  const uniqueAppId = job
    ? deterministicAppId
    : `APP-${fileHash.slice(0, 12).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

  const application = await prisma.application.create({
    data: {
      applicationId: uniqueAppId,
      organizationId,
      candidateId: candidate.id,
      candidateName: candidate.fullName,
      jobId: job ? job.id : (await ensureUnassignedFallbackJob(organizationId)).id,
      jobTitle: job ? job.title : "Unassigned Job (Needs Assignment)",
      resumeId: resume.id,
      stage: "APPLICATION_RECEIVED",
      processingStatus: job ? "QUEUED" : "NEEDS_JOB_ASSIGNMENT",
      reviewRequired: true,
      duplicateStatus,
      duplicateOf,
      sourceChannel: params.sourceChannel || "MANUAL_UPLOAD",
      recruiterOwner: params.recruiterOwner || actor.email,
    },
  });

  await prisma.stageHistory.create({
    data: {
      organizationId,
      applicationId: application.id,
      fromStage: null,
      toStage: "APPLICATION_RECEIVED",
      changedByName: actor.name,
      changedByEmail: actor.email,
      reason: `Resume uploaded via ${params.sourceChannel || "MANUAL_UPLOAD"}`,
    },
  });

  // Trigger optional WF08 Resume Intake webhook
  void dispatchN8nWebhook({
    organizationId,
    workflowKey: "wf08-1",
    idempotencyKey: `resume-${resume.id}`,
    payload: {
      application_id: application.applicationId,
      resume_id: resume.resumeId,
      job_id: job?.jobId || null,
      candidate_email: candidate.email,
      filename,
      file_hash: fileHash,
      source_channel: resume.sourceChannel,
    },
  }).catch(() => {});

  // Launch non-blocking background processing
  setTimeout(() => {
    void processResumeApplication(application.id, validation.ext, buffer).catch(() => {});
  }, 50);

  return {
    duplicateSkipped: false,
    application,
    resume,
    candidate,
  };
}

async function ensureUnassignedFallbackJob(organizationId: string) {
  const existing = await prisma.job.findUnique({
    where: { organizationId_jobId: { organizationId, jobId: "JOB-UNASSIGNED" } },
  });
  if (existing) return existing;
  return prisma.job.create({
    data: {
      jobId: "JOB-UNASSIGNED",
      organizationId,
      title: "Unassigned / General Talent Pool",
      department: "Talent Operations",
      hiringManager: "Recruiting Lead",
      location: "Remote",
      employmentType: "Full-time",
      description: "Holding pool for resumes received without a specified job ID.",
      status: "PAUSED",
      source: "system",
    },
  });
}

export async function processResumeApplication(
  applicationDbId: string,
  ext?: string,
  preloadedBuffer?: Buffer
) {
  const app = await prisma.application.findUnique({
    where: { id: applicationDbId },
    include: { resume: true, candidate: true, job: true },
  });
  if (!app) return;

  const organizationId = app.organizationId;
  const creds = await getAnthropicCredentials(organizationId);

  try {
    await prisma.application.update({
      where: { id: app.id },
      data: { processingStatus: "PROCESSING", stage: "RESUME_PROCESSING" },
    });
    await prisma.resume.update({
      where: { id: app.resumeId },
      data: { extractionStatus: "PROCESSING" },
    });

    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const buffer = preloadedBuffer || (await fs.readFile(app.resume.storageRef));
    const fileExt = ext || path.extname(app.resume.filename).toLowerCase();

    // Step 1: Extract raw text
    const extractedText = await extractTextFromResumeBuffer(buffer, fileExt, {
      anthropicApiKey: creds.apiKey,
      model: creds.model,
    });

    // Step 2: Prompt injection check
    const injection = detectPromptInjection(extractedText.text);

    // Step 3: Structured profile extraction (Claude or deterministic fallback)
    const extraction = await extractCandidateProfileWithClaude(extractedText.text, creds);
    const cleanProfile = CandidateProfileSchema.parse(stripProhibitedFields(extraction.profile));

    // Update resume record
    await prisma.resume.update({
      where: { id: app.resumeId },
      data: {
        rawText: extractedText.text,
        textHash: extractedText.textHash,
        extractionMethod: `${extractedText.method}+${extraction.method}`,
        extractionStatus: "COMPLETED",
        processedAt: new Date(),
      },
    });

    // Update candidate contact & profile safely (never auto-merge uncertain identities)
    const nextEmail = app.candidate.email || cleanProfile.personal.email || null;
    const nextName =
      cleanProfile.personal.full_name &&
      (app.candidate.fullName === app.resume.filename.replace(/\.[^.]+$/, "") || !app.candidate.fullName)
        ? cleanProfile.personal.full_name
        : app.candidate.fullName;

    // Check if extracted email reveals a possible duplicate candidate
    let identityReviewFlag = app.candidate.identityReviewFlag;
    let duplicateStatus = app.duplicateStatus;
    let duplicateOf = app.duplicateOf;
    if (nextEmail && !app.candidate.email) {
      const otherCand = await prisma.candidate.findFirst({
        where: { organizationId, email: nextEmail.toLowerCase(), id: { not: app.candidateId } },
      });
      if (otherCand) {
        duplicateStatus = "UPDATED_RESUME";
        duplicateOf = otherCand.candidateId;
        identityReviewFlag = true;
      }
    }

    await prisma.candidate.update({
      where: { id: app.candidateId },
      data: {
        fullName: nextName,
        email: nextEmail ? nextEmail.toLowerCase() : null,
        phone: app.candidate.phone || cleanProfile.personal.phone || null,
        location: app.candidate.location || cleanProfile.personal.location || null,
        linkedinUrl: app.candidate.linkedinUrl || cleanProfile.personal.linkedin_url || null,
        githubUrl: app.candidate.githubUrl || cleanProfile.personal.github_url || null,
        portfolioUrl: app.candidate.portfolioUrl || cleanProfile.personal.portfolio_url || null,
        profileJson: cleanProfile as unknown as Prisma.InputJsonValue,
        identityReviewFlag,
      },
    });

    // Step 4: Deterministic Scoring (wf08-score-v1)
    if (app.job.jobId === "JOB-UNASSIGNED") {
      await prisma.application.update({
        where: { id: app.id },
        data: {
          candidateName: nextName,
          processingStatus: "NEEDS_JOB_ASSIGNMENT",
          stage: "PROFILE_READY",
          injectionSuspected: injection.suspected,
          injectionFlagsJson: injection.flags,
          duplicateStatus,
          duplicateOf,
          reviewRequired: true,
        },
      });
      return;
    }

    const reqParsed = JobRequirementsSchema.safeParse(app.job.requirementsJson);
    const jobReqs: JobRequirements = reqParsed.success
      ? reqParsed.data
      : {
          job_title: app.job.title,
          responsibilities: (app.job.responsibilitiesJson as string[]) || [],
          mandatory: {
            skills: (app.job.mandatorySkills as string[]) || [],
            experience_years: app.job.minExperienceYears || null,
            experience_domain: app.job.experienceDomain || null,
            education: {
              min_level: null,
              fields: [],
              equivalent_experience_allowed: true,
            },
            certifications: (app.job.requiredCertifications as string[]) || [],
          },
          preferred: {
            skills: (app.job.preferredSkills as string[]) || [],
            experience_notes: null,
            certifications: [],
          },
          optional: [],
          technologies: [],
          competencies: [],
          ambiguities: [],
          compliance_flags: [],
        };

    const weights = {
      ...DEFAULT_SCORING_WEIGHTS,
      ...((app.job.weightsJson as Partial<ScoringWeights>) || {}),
    };

    const scoreResult = scoreCandidateDeterministic(cleanProfile, jobReqs, weights);

    // Step 5: Neutral recruiter summary (candidate name never sent)
    const summaryRes = await generateCandidateSummaryWithClaude(
      cleanProfile,
      scoreResult,
      app.job.title,
      creds
    );

    const mergedClarifications = Array.from(
      new Set([...scoreResult.clarifications, ...summaryRes.summary.clarification_questions])
    ).slice(0, 6);

    await prisma.application.update({
      where: { id: app.id },
      data: {
        candidateName: nextName,
        stage: "RECRUITER_REVIEW",
        processingStatus: "SCORED",
        matchScore: scoreResult.match_score,
        scoreBreakdownJson: scoreResult.score_breakdown as unknown as Prisma.InputJsonValue,
        scoreExplanationsJson: {
          ...scoreResult.score_explanations,
          effective_weights: scoreResult.effective_weights,
          experience_months: scoreResult.experience_months,
          experience_verified_dates: scoreResult.experience_verified_dates,
          engine_version: scoreResult.engine_version,
        } as unknown as Prisma.InputJsonValue,
        matchingSkills: scoreResult.matching_skills,
        missingRequired: scoreResult.missing_required,
        evidenceJson: scoreResult.evidence as unknown as Prisma.InputJsonValue,
        clarificationsJson: mergedClarifications,
        mandatoryGaps: scoreResult.mandatory_gaps,
        reviewRequired: true,
        summaryShort: summaryRes.summary.short_summary,
        summaryDetailed: summaryRes.summary.detailed_summary,
        summaryJobSpecific: summaryRes.summary.job_specific_summary,
        injectionSuspected: injection.suspected,
        injectionFlagsJson: injection.flags,
        duplicateStatus,
        duplicateOf,
      },
    });

    await prisma.stageHistory.create({
      data: {
        organizationId,
        applicationId: app.id,
        fromStage: "RESUME_PROCESSING",
        toStage: "RECRUITER_REVIEW",
        changedByName: "WF08 Scoring Engine",
        changedByEmail: "system@wf08.local",
        reason: `Scored ${scoreResult.match_score}% (${scoreResult.engine_version}). Human review required.`,
      },
    });

    await recordAudit({
      organizationId,
      actorName: "WF08 Resume Processor",
      actorEmail: "system@wf08.local",
      entityType: "APPLICATION",
      entityId: app.applicationId,
      action: "RESUME_SCORED",
      protectedAttributesUsed: false,
      details: {
        engine_version: scoreResult.engine_version,
        match_score: scoreResult.match_score,
        extraction_method: `${extractedText.method}+${extraction.method}`,
        summary_method: summaryRes.method,
        injection_suspected: injection.suspected,
        whitelisted_fields: SCORING_FIELD_WHITELIST,
        protected_attributes_used: false,
      },
    });

    await recordAnalyticsEvent({
      organizationId,
      eventType: "APPLICATION_SCORED",
      jobId: app.jobId,
      applicationId: app.id,
      metadata: { matchScore: scoreResult.match_score },
    });

    await createNotification({
      organizationId,
      type: scoreResult.match_score >= 85 ? "HIGH_MATCH" : "REVIEW_REQUIRED",
      title:
        scoreResult.match_score >= 85
          ? `Strong Evidence Match (${scoreResult.match_score}%)`
          : `Candidate Ready for Review (${scoreResult.match_score}%)`,
      message: `${nextName} processed for ${app.job.title}. Advisory score: ${scoreResult.match_score}%.${injection.suspected ? " Prompt injection pattern flagged for inspection." : ""}`,
      link: `/candidates/${app.candidateId}?applicationId=${app.id}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    await prisma.resume.update({
      where: { id: app.resumeId },
      data: {
        extractionStatus: "FAILED",
        errorMessage: message,
      },
    });

    await prisma.application.update({
      where: { id: app.id },
      data: {
        processingStatus: "EXTRACTION_FAILED",
        stage: "RECRUITER_REVIEW",
        reviewRequired: true,
      },
    });

    await prisma.errorLog.create({
      data: {
        organizationId,
        workflowName: "WF08 Resume Processor",
        stage: "EXTRACTION_OR_SCORING",
        severity: "ERROR",
        message,
        applicationId: app.id,
        resumeId: app.resumeId,
        retryable: true,
      },
    });

    await createNotification({
      organizationId,
      type: "EXTRACTION_ERROR",
      title: "Resume Extraction Failed (Manual Review Available)",
      message: `Original resume "${app.resume.filename}" preserved safely, but extraction failed: ${message}`,
      link: `/resumes`,
    });
  }
}
