# Candidate profile (Claude extraction)
personal{full_name,email,phone,location,portfolio_url,github_url,linkedin_url}, summary, current_role, total_experience_years (only if stated),
roles[{title,company,start_date,end_date,description,technologies[],industry}], skills[{name,category}],
education[{degree,level,field,institution,graduation_year,coursework[]}], projects[{name,description,technologies[],responsibilities,outcomes,links[]}],
certifications[{name,issuer,date,expiration}], additional{languages,publications,awards,volunteer,achievements}, missing_fields[]. Unknown = null.

# Job requirement schema (Claude job analysis)
job_title, responsibilities[], mandatory{skills[],experience_years,experience_domain,education{min_level,fields[],equivalent_experience_allowed},certifications[]},
preferred{skills[],experience_notes,certifications[]}, optional[], technologies[], competencies[], ambiguities[{text,reason}], compliance_flags[].

# Data tables
jobs: job_id,title,department,hiring_manager,location,employment_type,description,status,application_deadline,requirements_json,weights_json,needs_clarification,source,created_at,updated_at
candidates: candidate_id,identity_key,full_name,email,phone,location,linkedin_url,github_url,portfolio_url,profile_json,latest_resume_hash,resume_version_count,application_count,identity_review_flag,ats_status,ats_ref,created_at,updated_at
resumes: resume_id,candidate_id,file_hash,text_hash,filename,mime_type,size_bytes,source_channel,source_ref,storage_ref,extraction_method,extraction_status,version_no,raw_text,error_message,received_at,processed_at
applications: application_id (APP-<hash12>-<job>),candidate_id,candidate_name,job_id,job_title,resume_id,stage,processing_status,match_score,score_breakdown_json,score_explanations_json,matching_skills,missing_required,evidence_json,clarifications_json,mandatory_gaps,review_required,summary_short,summary_detailed,summary_job_specific,injection_suspected,duplicate_status,duplicate_of,source_channel,recruiter_owner,ats_status,created_at,updated_at
stage_history, review_log, audit_log, analytics_events, reports, error_log, comms_queue, interviews - see the tables in n8n.

Duplicate statuses: NEW, MULTIPLE_APPLICATION (same file, new job), UPDATED_RESUME (same identity, new file), POSSIBLE_DUPLICATE_IDENTITY (name/phone only - never auto-merged).
