# Setup

## 1. Credentials to create in n8n
| Credential | Used by |
|---|---|
| Anthropic (Claude) | Processor (extraction, OCR, summary), Job analysis |
| Gmail OAuth2 | Intake trigger, Persist (notify, mark handled), Review (send approved mail), Analytics, Error handler |
| Google Drive OAuth2 | Intake (Drive trigger, download, archive of webhook uploads) |
| Google Calendar OAuth2 | Review (interview events) |
| Google Sheets OAuth2 | Optional ATS mirror |
| Slack API | Recruiter notifications (default channel) |
| Header Auth ("WF08 Recruiter API Key") | Resume upload, Job submit and Review webhooks |

## 2. Placeholders to replace
Intake > "Load Config" (Code node) - single place for settings:
- archive_folder_id, drive_folder_job_map, default_job_id
- notification.channel (gmail | slack | http), gmail_to, slack_channel_id, http_url
- ats_provider (internal | googleSheets | http), ats_http_url
- weights_default, high_match_threshold, max_file_bytes, allowed_extensions
- auto_send_acknowledgment (false = acknowledgments wait for recruiter approval)
Intake > "Drive Resume Trigger": folder id.  Persist > "Mirror to Google Sheets ATS": enable and pick spreadsheet.
Review > "Create Interview Calendar Event": calendar id (placeholder interviews@yourcompany.example).
Review > "Evaluate Action": AUTHORIZED = [] (add recruiter emails to restrict who may act).
Analytics / Error handler: recipient addresses.

## 3. Activation order
1. Connect credentials. 2. Publish Error Handler. 3. Set it as Error Workflow in the settings of the other six.
4. Publish Persist, Processor, Job Intake. 5. Publish Intake, Review, Analytics.
n8n will not publish a workflow whose nodes lack credentials - that is why the error handler is not linked yet.

## 4. Gmail intake
Label incoming applications "recruitment" (trigger query: has:attachment label:recruitment, unread).
Put a job reference (e.g. JOB-001) in the subject/body, otherwise the application is stored unscored for a recruiter to assign.

## 5. API examples
Create a job:
curl -X POST https://<n8n>/webhook/wf08-job-submit -H "<header>: <key>" -H "Content-Type: application/json" -d '{"job_id":"JOB-001","title":"Senior Backend Engineer","description":"...","required_skills":["python"],"weights":{"required_skills":40}}'
Upload a resume (JSON/base64 or multipart):
curl -X POST https://<n8n>/webhook/wf08-resume-upload -H "<header>: <key>" -F "file=@resume.pdf" -F "job_id=JOB-001" -F "candidate_email=a@b.com"
Recruiter action (actions: view, add_note, correct_extraction, mark_review, shortlist, reject, request_info,
propose_interview, confirm_interview, move_stage, withdraw, approve_comm):
curl -X POST https://<n8n>/webhook/wf08-review-action -H "<header>: <key>" -H "Content-Type: application/json" -d '{"application_id":"APP-...","action":"shortlist","comments":"...","reviewer":{"name":"Pat","email":"pat@co.com"}}'
Webhook paths are the production URLs once published (test URLs differ).

## 6. Pipeline stages
APPLICATION_RECEIVED, RESUME_PROCESSING, PROFILE_READY, RECRUITER_REVIEW, SHORTLISTED, INTERVIEW_SCHEDULED,
INTERVIEW_COMPLETED, ASSESSMENT_PENDING, OFFER_STAGE, HIRED, HUMAN_REJECTED, WITHDRAWN.
Transitions are validated in "Evaluate Action". Rejection needs a comment of 10+ characters. Interviews need
availability_confirmed=true plus confirmed start/end. All candidate emails are queued PENDING_APPROVAL and
only sent through the approve_comm action.
