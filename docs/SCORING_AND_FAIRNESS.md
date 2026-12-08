# Scoring methodology (wf08-score-v1) - node "Score Candidate (Deterministic)"
Claude extracts structured data only; the score is computed by code, so it is repeatable and cannot be changed by text in a resume.

Default weights (configurable globally in Load Config, or per job via weights): required skills 35, preferred skills 15,
relevant experience 20, projects 15, certifications 5, qualifications 10. Components with no applicable requirement are
excluded and the remaining weights are renormalised.

- Skills: matched with aliases (js=javascript, k8s=kubernetes, ...). Evidence credit: role/project 1.0, certification 0.9,
  education 0.7, listed in skills only 0.6, absent 0. Skills-list-only claims are flagged for verification.
- Experience: months in relevant roles, overlaps merged. Employment gaps are never penalised. If no dated roles exist, the resume's claimed years are used and marked unverified.
- Projects: share of job skills demonstrated in projects (target = half of the job's skills).
- Certifications: token match (ignores "certified/certification"). Required first, otherwise preferred.
- Qualifications: only when the job genuinely requires education; equivalent experience accepted if the job allows it.
- Missing mandatory items create "mandatory gaps" and clarification questions; they do not auto-reject.
Output: match_score, score_breakdown, per-component explanations, matching/missing skills, evidence, clarifications. review_required is always true.

# Fairness and safety safeguards
- Protected attributes (age, gender, race, religion, marital status, nationality, disability, photo...) are never requested from Claude; any such keys are stripped from the parsed profile; scoring reads only a whitelisted field list (stored in each audit record, with protected_attributes_used=false).
- Photos are not used; summaries do not use the candidate's name; no personality/intelligence inference; no automatic rejection or rejection message.
- Prompt injection: resume text is delimited and declared untrusted in every prompt; pattern scan flags instruction-like text; flagged resumes are marked for human inspection; output is schema-validated.
- Job postings with protected-attribute requirements are flagged (compliance_flags) and excluded from scoring.
- Every stage change, review, correction and automated step is written to wf08_audit_log / wf08_stage_history / wf08_review_log.
Not a substitute for legal review: check local employment-screening and AI-hiring regulations (e.g. NYC LL144, EU AI Act, GDPR) before production use.
