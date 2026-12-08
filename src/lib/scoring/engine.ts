import { CandidateProfile, JobRequirements } from "@/lib/security/fairness";

export interface ScoringWeights {
  required_skills: number;
  preferred_skills: number;
  relevant_experience: number;
  projects: number;
  certifications: number;
  qualifications: number;
}

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  required_skills: 35,
  preferred_skills: 15,
  relevant_experience: 20,
  projects: 15,
  certifications: 5,
  qualifications: 10,
};

export interface SkillEvidence {
  skill: string;
  canonical: string;
  credit: number;
  source: "role_or_project" | "certification" | "education" | "skills_list_only" | "missing";
  verification_needed: boolean;
  snippets: string[];
}

export interface ScoreResult {
  engine_version: "wf08-score-v1";
  match_score: number;
  score_breakdown: Record<keyof ScoringWeights, number | null>;
  effective_weights: Record<keyof ScoringWeights, number>;
  score_explanations: Record<keyof ScoringWeights, string>;
  matching_skills: string[];
  missing_required: string[];
  missing_preferred: string[];
  evidence: SkillEvidence[];
  mandatory_gaps: string[];
  clarifications: string[];
  experience_months: number;
  experience_verified_dates: boolean;
  review_required: true;
  protected_attributes_used: false;
}

const SKILL_ALIASES: Record<string, string> = {
  js: "javascript",
  "javascript (es6+)": "javascript",
  es6: "javascript",
  ts: "typescript",
  py: "python",
  python3: "python",
  k8s: "kubernetes",
  kube: "kubernetes",
  reactjs: "react",
  "react.js": "react",
  nextjs: "next.js",
  "next js": "next.js",
  nodejs: "node.js",
  "node js": "node.js",
  node: "node.js",
  postgres: "postgresql",
  psql: "postgresql",
  mongo: "mongodb",
  "aws": "amazon web services",
  gcp: "google cloud",
  "google cloud platform": "google cloud",
  ml: "machine learning",
  ai: "artificial intelligence",
  dl: "deep learning",
  nlp: "natural language processing",
  tf: "tensorflow",
  "ci/cd": "cicd",
  "ci cd": "cicd",
  "c#": "csharp",
  "c++": "cpp",
  "tailwind": "tailwind css",
  "tailwindcss": "tailwind css",
  "rest": "rest api",
  "restful": "rest api",
  "restful apis": "rest api",
  "rest apis": "rest api",
  "graphql api": "graphql",
  "sql server": "mssql",
  "docker compose": "docker",
};

export function canonicalizeSkill(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
  return SKILL_ALIASES[cleaned] || cleaned;
}

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0 && !["certified", "certification", "certificate", "in", "of", "the", "and"].includes(t));
}

function textContainsSkill(haystack: string, canonicalSkill: string): boolean {
  if (!haystack) return false;
  const lower = haystack.toLowerCase();
  // Check canonical skill and any alias pointing to it
  const variants = new Set<string>([canonicalSkill]);
  for (const [alias, canon] of Object.entries(SKILL_ALIASES)) {
    if (canon === canonicalSkill) {
      variants.add(alias);
    }
  }
  for (const variant of variants) {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i");
    if (regex.test(lower)) {
      return true;
    }
  }
  return false;
}

function evaluateSkillEvidence(skillName: string, profile: CandidateProfile): SkillEvidence {
  const canonical = canonicalizeSkill(skillName);
  const snippets: string[] = [];

  // 1. Role or project evidence (1.0)
  for (const role of profile.roles || []) {
    const combined = `${role.title} ${role.description || ""} ${(role.technologies || []).join(" ")}`;
    if (textContainsSkill(combined, canonical)) {
      snippets.push(`Role: ${role.title}${role.company ? ` @ ${role.company}` : ""}`);
    }
  }
  for (const proj of profile.projects || []) {
    const combined = `${proj.name} ${proj.description || ""} ${proj.responsibilities || ""} ${(proj.technologies || []).join(" ")}`;
    if (textContainsSkill(combined, canonical)) {
      snippets.push(`Project: ${proj.name}`);
    }
  }
  if (snippets.length > 0) {
    return {
      skill: skillName,
      canonical,
      credit: 1.0,
      source: "role_or_project",
      verification_needed: false,
      snippets: snippets.slice(0, 3),
    };
  }

  // 2. Certification evidence (0.9)
  for (const cert of profile.certifications || []) {
    const combined = `${cert.name} ${cert.issuer || ""}`;
    if (textContainsSkill(combined, canonical)) {
      return {
        skill: skillName,
        canonical,
        credit: 0.9,
        source: "certification",
        verification_needed: false,
        snippets: [`Certification: ${cert.name}`],
      };
    }
  }

  // 3. Education evidence (0.7)
  for (const edu of profile.education || []) {
    const combined = `${edu.degree || ""} ${edu.field || ""} ${(edu.coursework || []).join(" ")}`;
    if (textContainsSkill(combined, canonical)) {
      return {
        skill: skillName,
        canonical,
        credit: 0.7,
        source: "education",
        verification_needed: false,
        snippets: [`Education: ${edu.degree || edu.field || "Coursework"}`],
      };
    }
  }

  // 4. Skills-list-only evidence (0.6) -> flagged for verification
  const listedSkills = (profile.skills || []).map((s) => canonicalizeSkill(s.name));
  if (listedSkills.includes(canonical)) {
    return {
      skill: skillName,
      canonical,
      credit: 0.6,
      source: "skills_list_only",
      verification_needed: true,
      snippets: ["Listed in skills section only (unverified in role/project history)"],
    };
  }

  return {
    skill: skillName,
    canonical,
    credit: 0,
    source: "missing",
    verification_needed: false,
    snippets: [],
  };
}

function parseMonthDate(dateStr: string | null | undefined, isEnd = false): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim().toLowerCase();
  if (["present", "current", "now", "ongoing"].includes(trimmed)) {
    const now = new Date();
    return now.getFullYear() * 12 + now.getMonth();
  }
  const ym = trimmed.match(/^(\d{4})[-/](\d{1,2})/);
  if (ym) {
    return parseInt(ym[1], 10) * 12 + (parseInt(ym[2], 10) - 1);
  }
  const my = trimmed.match(/^([a-z]{3,9})\s+(\d{4})$/);
  if (my) {
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const idx = months.findIndex((m) => my[1].startsWith(m));
    if (idx >= 0) {
      return parseInt(my[2], 10) * 12 + idx;
    }
  }
  const y = trimmed.match(/^(\d{4})$/);
  if (y) {
    return parseInt(y[1], 10) * 12 + (isEnd ? 11 : 0);
  }
  return null;
}

/**
 * Calculate total months across roles after merging overlapping intervals.
 * Employment gaps are NEVER penalized.
 */
function calculateMergedExperienceMonths(
  profile: CandidateProfile,
  domainKeywords: string[]
): { months: number; verifiedDates: boolean } {
  const intervals: Array<[number, number]> = [];

  for (const role of profile.roles || []) {
    const start = parseMonthDate(role.start_date, false);
    const end = parseMonthDate(role.end_date || "present", true);
    if (start !== null && end !== null && end >= start) {
      // Check domain relevance if domainKeywords provided, otherwise count all professional roles
      if (domainKeywords.length === 0) {
        intervals.push([start, end + 1]);
      } else {
        const roleBlob = `${role.title} ${role.description || ""} ${role.industry || ""} ${(role.technologies || []).join(" ")}`.toLowerCase();
        const isRelevant = domainKeywords.some((kw) => roleBlob.includes(kw));
        if (isRelevant || intervals.length === 0) {
          intervals.push([start, end + 1]);
        }
      }
    }
  }

  if (intervals.length === 0) {
    const claimed = profile.total_experience_years;
    if (typeof claimed === "number" && claimed > 0) {
      return { months: Math.round(claimed * 12), verifiedDates: false };
    }
    return { months: 0, verifiedDates: false };
  }

  intervals.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const last = merged[merged.length - 1];
    const curr = intervals[i];
    if (curr[0] <= last[1]) {
      last[1] = Math.max(last[1], curr[1]);
    } else {
      merged.push(curr);
    }
  }

  const totalMonths = merged.reduce((sum, [s, e]) => sum + Math.max(1, e - s), 0);
  return { months: totalMonths, verifiedDates: true };
}

const EDUCATION_RANK: Record<string, number> = {
  high_school: 1,
  diploma: 2,
  associate: 2,
  bachelor: 3,
  bachelors: 3,
  bs: 3,
  ba: 3,
  btech: 3,
  be: 3,
  master: 4,
  masters: 4,
  ms: 4,
  ma: 4,
  mtech: 4,
  mba: 4,
  phd: 5,
  doctorate: 5,
};

function getEducationLevelRank(levelStr: string | null | undefined): number {
  if (!levelStr) return 0;
  const cleaned = levelStr.toLowerCase().replace(/[^a-z]/g, "");
  for (const [k, rank] of Object.entries(EDUCATION_RANK)) {
    if (cleaned.includes(k)) return rank;
  }
  return 0;
}

export function scoreCandidateDeterministic(
  profile: CandidateProfile,
  requirements: JobRequirements,
  customWeights?: Partial<ScoringWeights>
): ScoreResult {
  const baseWeights: ScoringWeights = {
    ...DEFAULT_SCORING_WEIGHTS,
    ...(customWeights || {}),
  };

  const requiredSkills = requirements.mandatory?.skills || [];
  const preferredSkills = requirements.preferred?.skills || [];
  const minExpYears = requirements.mandatory?.experience_years ?? 0;
  const reqCerts = requirements.mandatory?.certifications || [];
  const prefCerts = requirements.preferred?.certifications || [];
  const eduReq = requirements.mandatory?.education;
  const allJobSkills = Array.from(
    new Set([...requiredSkills, ...preferredSkills, ...(requirements.technologies || [])].map(canonicalizeSkill))
  ).filter(Boolean);

  const evidenceMap = new Map<string, SkillEvidence>();
  const mandatoryGaps: string[] = [];
  const clarifications: string[] = [];

  // 1. Required Skills
  let requiredSkillsScore: number | null = null;
  const matchingSkills: string[] = [];
  const missingRequired: string[] = [];

  if (requiredSkills.length > 0) {
    let totalCredit = 0;
    for (const sk of requiredSkills) {
      const ev = evaluateSkillEvidence(sk, profile);
      evidenceMap.set(ev.canonical, ev);
      totalCredit += ev.credit;
      if (ev.credit > 0) {
        matchingSkills.push(sk);
        if (ev.verification_needed) {
          clarifications.push(
            `Verify practical depth in "${sk}" (listed in skills section without role or project evidence).`
          );
        }
      } else {
        missingRequired.push(sk);
        mandatoryGaps.push(`Missing required skill: ${sk}`);
        clarifications.push(`Does the candidate have hands-on experience with mandatory skill "${sk}" not reflected on the resume?`);
      }
    }
    requiredSkillsScore = Math.round((totalCredit / requiredSkills.length) * 100);
  }

  // 2. Preferred Skills
  let preferredSkillsScore: number | null = null;
  const missingPreferred: string[] = [];
  if (preferredSkills.length > 0) {
    let totalCredit = 0;
    for (const sk of preferredSkills) {
      const ev = evaluateSkillEvidence(sk, profile);
      if (!evidenceMap.has(ev.canonical)) {
        evidenceMap.set(ev.canonical, ev);
      }
      totalCredit += ev.credit;
      if (ev.credit > 0) {
        if (!matchingSkills.includes(sk)) matchingSkills.push(sk);
      } else {
        missingPreferred.push(sk);
      }
    }
    preferredSkillsScore = Math.round((totalCredit / preferredSkills.length) * 100);
  }

  // 3. Relevant Experience
  const domainKeywords = (requirements.mandatory?.experience_domain || "")
    .toLowerCase()
    .split(/[\s,/]+/)
    .filter((w) => w.length > 2);
  const expStats = calculateMergedExperienceMonths(profile, domainKeywords);
  let experienceScore: number | null = null;
  if (minExpYears > 0) {
    const requiredMonths = minExpYears * 12;
    const ratio = Math.min(1, expStats.months / requiredMonths);
    experienceScore = Math.round(ratio * 100);
    if (!expStats.verifiedDates && expStats.months > 0) {
      clarifications.push(
        `Resume states ~${(expStats.months / 12).toFixed(1)} years experience without dated role intervals; confirm exact employment dates.`
      );
    }
    if (expStats.months < requiredMonths) {
      const gapMonths = requiredMonths - expStats.months;
      mandatoryGaps.push(
        `Relevant experience (${(expStats.months / 12).toFixed(1)} yrs) is ${gapMonths} months below minimum (${minExpYears} yrs).`
      );
      clarifications.push(
        `Confirm total relevant experience in ${requirements.mandatory?.experience_domain || "target domain"} (minimum ${minExpYears} years).`
      );
    }
  } else if ((profile.roles || []).length > 0) {
    // No minimum specified; still compute experience context without requiring it if weights omit
    experienceScore = null;
  }

  // 4. Projects (target = half of the job's skills demonstrated in projects)
  let projectsScore: number | null = null;
  if (allJobSkills.length > 0) {
    const projectBlob = (profile.projects || [])
      .map((p) => `${p.name} ${p.description || ""} ${p.responsibilities || ""} ${p.outcomes || ""} ${(p.technologies || []).join(" ")}`)
      .join(" ");
    const demonstrated = allJobSkills.filter((sk) => textContainsSkill(projectBlob, sk));
    const target = Math.max(1, Math.ceil(allJobSkills.length / 2));
    projectsScore = Math.round(Math.min(1, demonstrated.length / target) * 100);
  }

  // 5. Certifications (required first, otherwise preferred)
  let certificationsScore: number | null = null;
  const targetCerts = reqCerts.length > 0 ? reqCerts : prefCerts;
  if (targetCerts.length > 0) {
    const candidateCertTexts = (profile.certifications || []).map((c) => normalizeTokens(`${c.name} ${c.issuer || ""}`));
    let matched = 0;
    for (const reqCert of targetCerts) {
      const reqTokens = normalizeTokens(reqCert);
      const isMatch = candidateCertTexts.some(
        (candTokens) =>
          reqTokens.length > 0 &&
          reqTokens.filter((t) => candTokens.includes(t)).length >= Math.max(1, Math.ceil(reqTokens.length * 0.6))
      );
      if (isMatch) {
        matched++;
      } else if (reqCerts.includes(reqCert)) {
        mandatoryGaps.push(`Missing required certification: ${reqCert}`);
        clarifications.push(`Does the candidate hold an active "${reqCert}" certification?`);
      }
    }
    certificationsScore = Math.round((matched / targetCerts.length) * 100);
  }

  // 6. Qualifications (only when job genuinely requires education; accept equivalent experience if allowed)
  let qualificationsScore: number | null = null;
  if (eduReq?.min_level) {
    const minRank = getEducationLevelRank(eduReq.min_level);
    const highestCandidateRank = Math.max(
      0,
      ...(profile.education || []).map((e) => getEducationLevelRank(e.level || e.degree))
    );
    const fieldMatch =
      (eduReq.fields || []).length === 0 ||
      (profile.education || []).some((e) =>
        (eduReq.fields || []).some((f) =>
          `${e.field || ""} ${e.degree || ""}`.toLowerCase().includes(f.toLowerCase())
        )
      );

    if (highestCandidateRank >= minRank && fieldMatch) {
      qualificationsScore = 100;
    } else if (highestCandidateRank >= minRank) {
      qualificationsScore = 80;
    } else if (
      eduReq.equivalent_experience_allowed &&
      expStats.months >= Math.max(36, (minExpYears || 3) * 12)
    ) {
      qualificationsScore = 85;
      clarifications.push(
        `Education requirement (${eduReq.min_level}) evaluated under equivalent practical experience policy (${(expStats.months / 12).toFixed(1)} yrs).`
      );
    } else {
      qualificationsScore = highestCandidateRank > 0 ? 40 : 0;
      mandatoryGaps.push(`Education requirement not clearly evidenced: ${eduReq.min_level}`);
      clarifications.push(`Clarify formal degree or equivalent experience toward ${eduReq.min_level} requirement.`);
    }
  }

  // Renormalize active weights
  const rawBreakdown: Record<keyof ScoringWeights, number | null> = {
    required_skills: requiredSkillsScore,
    preferred_skills: preferredSkillsScore,
    relevant_experience: experienceScore,
    projects: projectsScore,
    certifications: certificationsScore,
    qualifications: qualificationsScore,
  };

  const activeWeightSum = (Object.keys(rawBreakdown) as Array<keyof ScoringWeights>).reduce(
    (sum, key) => (rawBreakdown[key] !== null ? sum + Math.max(0, baseWeights[key]) : sum),
    0
  );

  const effectiveWeights: Record<keyof ScoringWeights, number> = {
    required_skills: 0,
    preferred_skills: 0,
    relevant_experience: 0,
    projects: 0,
    certifications: 0,
    qualifications: 0,
  };

  let weightedScore = 0;
  for (const key of Object.keys(rawBreakdown) as Array<keyof ScoringWeights>) {
    const componentScore = rawBreakdown[key];
    if (componentScore !== null && activeWeightSum > 0) {
      const normalizedWeight = (Math.max(0, baseWeights[key]) / activeWeightSum) * 100;
      effectiveWeights[key] = Number(normalizedWeight.toFixed(1));
      weightedScore += (componentScore * normalizedWeight) / 100;
    }
  }

  const finalScore = Math.round(Math.min(100, Math.max(0, weightedScore)));

  const scoreExplanations: Record<keyof ScoringWeights, string> = {
    required_skills:
      requiredSkillsScore !== null
        ? `${matchingSkills.filter((s) => requiredSkills.includes(s)).length}/${requiredSkills.length} mandatory skills matched with tiered evidence credit.`
        : "No mandatory skills specified; weight renormalized across active components.",
    preferred_skills:
      preferredSkillsScore !== null
        ? `${preferredSkills.length - missingPreferred.length}/${preferredSkills.length} preferred skills evidenced.`
        : "No preferred skills specified; weight renormalized.",
    relevant_experience:
      experienceScore !== null
        ? `${(expStats.months / 12).toFixed(1)} relevant years (${expStats.months} merged months, gaps not penalized) vs ${minExpYears} yr target.`
        : "No minimum experience threshold configured; weight renormalized.",
    projects:
      projectsScore !== null
        ? `Projects demonstrate job technologies toward ${Math.max(1, Math.ceil(allJobSkills.length / 2))}-skill benchmark.`
        : "No target technology list specified; weight renormalized.",
    certifications:
      certificationsScore !== null
        ? `${targetCerts.length} target certification(s) checked via normalized token matching.`
        : "No certifications required or preferred; weight renormalized.",
    qualifications:
      qualificationsScore !== null
        ? `Evaluated against ${eduReq?.min_level} requirement (equivalent experience ${eduReq?.equivalent_experience_allowed ? "accepted" : "not specified"}).`
        : "No formal degree requirement specified; weight renormalized.",
  };

  return {
    engine_version: "wf08-score-v1",
    match_score: finalScore,
    score_breakdown: rawBreakdown,
    effective_weights: effectiveWeights,
    score_explanations: scoreExplanations,
    matching_skills: matchingSkills,
    missing_required: missingRequired,
    missing_preferred: missingPreferred,
    evidence: Array.from(evidenceMap.values()),
    mandatory_gaps: mandatoryGaps,
    clarifications: Array.from(new Set(clarifications)).slice(0, 6),
    experience_months: expStats.months,
    experience_verified_dates: expStats.verifiedDates,
    review_required: true,
    protected_attributes_used: false,
  };
}

export function getMatchDescriptor(score: number | null | undefined): {
  label: string;
  tone: "success" | "cyan" | "warning" | "danger";
} {
  if (score === null || score === undefined) {
    return { label: "Pending Scoring", tone: "warning" };
  }
  if (score >= 85) return { label: "Strong evidence match", tone: "success" };
  if (score >= 70) return { label: "Good evidence match", tone: "cyan" };
  if (score >= 50) return { label: "Partial evidence match", tone: "warning" };
  return { label: "Limited evidence match", tone: "danger" };
}
