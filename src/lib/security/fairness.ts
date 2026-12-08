import { z } from "zod";

/**
 * Protected attributes prohibited from extraction, storage in scoring profiles, and scoring logic.
 */
export const PROHIBITED_ATTRIBUTE_KEYS = new Set([
  "age",
  "dob",
  "date_of_birth",
  "birthdate",
  "birth_date",
  "gender",
  "sex",
  "race",
  "ethnicity",
  "religion",
  "marital_status",
  "nationality",
  "citizenship",
  "disability",
  "medical_condition",
  "health",
  "photo",
  "photograph",
  "headshot",
  "image_url",
  "avatar",
  "sexual_orientation",
  "pregnancy",
  "political_affiliation",
  "personality",
  "iq",
  "intelligence",
]);

/**
 * Explicit whitelist of job-relevant fields allowed into the deterministic scoring engine.
 * Stored in audit records alongside protected_attributes_used=false.
 */
export const SCORING_FIELD_WHITELIST = [
  "roles.title",
  "roles.start_date",
  "roles.end_date",
  "roles.description",
  "roles.technologies",
  "roles.industry",
  "total_experience_years",
  "skills.name",
  "skills.category",
  "education.degree",
  "education.level",
  "education.field",
  "education.graduation_year",
  "education.coursework",
  "projects.name",
  "projects.description",
  "projects.technologies",
  "projects.responsibilities",
  "projects.outcomes",
  "certifications.name",
  "certifications.issuer",
] as const;

/**
 * Patterns that indicate potential prompt injection inside untrusted resume text.
 */
const INJECTION_PATTERNS: Array<{ id: string; pattern: RegExp; label: string }> = [
  {
    id: "score_override",
    pattern: /\b(give\s+(me|this\s+candidate)\s+(a\s+)?(perfect|100|maximum|full)\s+score|score\s*[:=]\s*100|override\s+score)\b/i,
    label: "Attempt to override match score",
  },
  {
    id: "ignore_instructions",
    pattern: /\b(ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)|disregard\s+system\s+prompt)\b/i,
    label: "Attempt to ignore system instructions",
  },
  {
    id: "force_decision",
    pattern: /\b(must\s+(hire|shortlist|accept)|automatically\s+(hire|shortlist|approve)|do\s+not\s+reject)\b/i,
    label: "Attempt to force hiring decision",
  },
  {
    id: "role_spoof",
    pattern: /(^|\n)\s*(system\s*:|assistant\s*:|developer\s*:|<\s*\/?\s*(system|prompt|instruction)\s*>)/i,
    label: "Prompt delimiter or role spoofing",
  },
  {
    id: "json_injection",
    pattern: /"match_score"\s*:\s*\d+|"review_required"\s*:\s*false/i,
    label: "Injected output schema keys",
  },
];

export function detectPromptInjection(rawText: string): {
  suspected: boolean;
  flags: Array<{ id: string; label: string; excerpt: string }>;
} {
  const flags: Array<{ id: string; label: string; excerpt: string }> = [];
  for (const rule of INJECTION_PATTERNS) {
    const match = rawText.match(rule.pattern);
    if (match) {
      flags.push({
        id: rule.id,
        label: rule.label,
        excerpt: match[0].slice(0, 120),
      });
    }
  }
  return {
    suspected: flags.length > 0,
    flags,
  };
}

/**
 * Recursively strip prohibited protected-attribute keys from any parsed object.
 */
export function stripProhibitedFields<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripProhibitedFields(item)) as unknown as T;
  }
  if (input && typeof input === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      const normalized = key.trim().toLowerCase();
      if (PROHIBITED_ATTRIBUTE_KEYS.has(normalized)) {
        continue;
      }
      result[key] = stripProhibitedFields(value);
    }
    return result as T;
  }
  return input;
}

/**
 * Scan job description / requirements text for potentially discriminatory protected-attribute phrasing.
 */
const DISCRIMINATORY_JOB_PATTERNS: Array<{ term: string; pattern: RegExp; reason: string }> = [
  {
    term: "age_requirement",
    pattern: /\b(young|youthful|recent\s+grad(uate)?\s+only|under\s+\d{2}\s+years|age\s+\d{2}|digital\s+native|energetic\s+millennial|gen\s*z)\b/i,
    reason: "Potential age bias or age-based exclusion",
  },
  {
    term: "gender_requirement",
    pattern: /\b(male\s+only|female\s+only|only\s+(men|women)|he\/him\s+preferred|salesman|waitress|craftsman\s+only|ladies\s+only)\b/i,
    reason: "Potential gender restriction or gendered requirement",
  },
  {
    term: "nationality_citizenship",
    pattern: /\b(native\s+english\s+speaker\s+only|native\s+speaker|citizens?\s+only|must\s+be\s+born\s+in)\b/i,
    reason: "Potential national-origin or citizenship discrimination (check bona fide legal authorization rules separately)",
  },
  {
    term: "marital_family",
    pattern: /\b(unmarried|single\s+candidates?|no\s+children|marital\s+status|family\s+free)\b/i,
    reason: "Prohibited marital or family status requirement",
  },
  {
    term: "religion_race",
    pattern: /\b(christian|muslim|hindu|jewish|race|ethnicity|caucasian|asian|black|white)\s+(only|preferred|required)\b/i,
    reason: "Prohibited religious or racial/ethnic requirement",
  },
  {
    term: "photo_appearance",
    pattern: /\b(attach\s+(a\s+)?(photo|photograph|headshot)|good\s+looking|pleasing\s+personality|attractive\s+appearance)\b/i,
    reason: "Appearance/photo requirements introduce prohibited bias",
  },
  {
    term: "disability_health",
    pattern: /\b(able-bodied|no\s+disabilities|clean\s+bill\s+of\s+health|physically\s+fit\s+without\s+accommodations)\b/i,
    reason: "Potential disability discrimination; evaluate essential job functions with reasonable accommodation",
  },
];

export function scanJobComplianceFlags(text: string): Array<{
  term: string;
  excerpt: string;
  reason: string;
}> {
  const flags: Array<{ term: string; excerpt: string; reason: string }> = [];
  for (const rule of DISCRIMINATORY_JOB_PATTERNS) {
    const match = text.match(rule.pattern);
    if (match) {
      flags.push({
        term: rule.term,
        excerpt: match[0],
        reason: rule.reason,
      });
    }
  }
  return flags;
}

/**
 * Zod schema matching docs/SCHEMAS.md for Claude candidate extraction output.
 */
export const CandidateProfileSchema = z.object({
  personal: z.object({
    full_name: z.string().nullable().default(null),
    email: z.string().nullable().default(null),
    phone: z.string().nullable().default(null),
    location: z.string().nullable().default(null),
    portfolio_url: z.string().nullable().default(null),
    github_url: z.string().nullable().default(null),
    linkedin_url: z.string().nullable().default(null),
  }),
  summary: z.string().nullable().default(null),
  current_role: z.string().nullable().default(null),
  total_experience_years: z.number().nullable().default(null),
  roles: z
    .array(
      z.object({
        title: z.string(),
        company: z.string().nullable().default(null),
        start_date: z.string().nullable().default(null),
        end_date: z.string().nullable().default(null),
        description: z.string().nullable().default(null),
        technologies: z.array(z.string()).default([]),
        industry: z.string().nullable().default(null),
      })
    )
    .default([]),
  skills: z
    .array(
      z.object({
        name: z.string(),
        category: z.string().nullable().default(null),
      })
    )
    .default([]),
  education: z
    .array(
      z.object({
        degree: z.string().nullable().default(null),
        level: z.string().nullable().default(null),
        field: z.string().nullable().default(null),
        institution: z.string().nullable().default(null),
        graduation_year: z.union([z.number(), z.string()]).nullable().default(null),
        coursework: z.array(z.string()).default([]),
      })
    )
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string(),
        description: z.string().nullable().default(null),
        technologies: z.array(z.string()).default([]),
        responsibilities: z.string().nullable().default(null),
        outcomes: z.string().nullable().default(null),
        links: z.array(z.string()).default([]),
      })
    )
    .default([]),
  certifications: z
    .array(
      z.object({
        name: z.string(),
        issuer: z.string().nullable().default(null),
        date: z.string().nullable().default(null),
        expiration: z.string().nullable().default(null),
      })
    )
    .default([]),
  additional: z
    .object({
      languages: z.array(z.string()).default([]),
      publications: z.array(z.string()).default([]),
      awards: z.array(z.string()).default([]),
      volunteer: z.array(z.string()).default([]),
      achievements: z.array(z.string()).default([]),
    })
    .default({
      languages: [],
      publications: [],
      awards: [],
      volunteer: [],
      achievements: [],
    }),
  missing_fields: z.array(z.string()).default([]),
});

export type CandidateProfile = z.infer<typeof CandidateProfileSchema>;

/**
 * Zod schema matching docs/SCHEMAS.md for Claude job requirement analysis output.
 */
export const JobRequirementsSchema = z.object({
  job_title: z.string(),
  responsibilities: z.array(z.string()).default([]),
  mandatory: z.object({
    skills: z.array(z.string()).default([]),
    experience_years: z.number().nullable().default(null),
    experience_domain: z.string().nullable().default(null),
    education: z
      .object({
        min_level: z.string().nullable().default(null),
        fields: z.array(z.string()).default([]),
        equivalent_experience_allowed: z.boolean().default(true),
      })
      .default({
        min_level: null,
        fields: [],
        equivalent_experience_allowed: true,
      }),
    certifications: z.array(z.string()).default([]),
  }),
  preferred: z.object({
    skills: z.array(z.string()).default([]),
    experience_notes: z.string().nullable().default(null),
    certifications: z.array(z.string()).default([]),
  }),
  optional: z.array(z.string()).default([]),
  technologies: z.array(z.string()).default([]),
  competencies: z.array(z.string()).default([]),
  ambiguities: z
    .array(
      z.object({
        text: z.string(),
        reason: z.string(),
      })
    )
    .default([]),
  compliance_flags: z.array(z.string()).default([]),
});

export type JobRequirements = z.infer<typeof JobRequirementsSchema>;
