# Limitations
- Legacy .doc not supported (rejected). Scanned PDFs/images rely on Claude vision OCR (untested here).
- A resume with several attachments creates one application per file. Rejected intake files are logged but not archived (originals stay in mailbox/Drive; rejected webhook uploads are not kept).
- Gmail messages without an attachment produce no record.
- One audit row per processing run (details JSON) rather than one row per step.
- Candidate corrections update contact fields only (name, email, phone, location).
- Interview scheduling is recruiter-driven; there is no candidate-facing booking page.
- Scoring uses text matching with an alias list; unusual skill names may need the ALIAS map extended in the scoring node.
- Sub-workflows run synchronously; about 20-25 s per resume, mostly Claude time.
# Troubleshooting
- "Node has issues / credentials" before a run starts: n8n checks every node in the workflow, even unused branches - connect credentials or disable the node.
- Duplicate skipped unexpectedly: same file + same job = same application_id by design.
- Everything lands as "unscored": job id missing or job not in wf08_jobs; submit the job first.
- Check wf08_audit_log (details JSON) and wf08_error_log first.
