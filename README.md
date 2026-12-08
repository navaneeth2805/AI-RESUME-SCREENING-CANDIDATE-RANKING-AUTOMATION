# TalentAI WF08 — AI Resume Screening & Candidate Ranking Platform

Enterprise recruitment management SaaS transforming the **Workflow 08 (WF08)** n8n automation architecture into a full-stack Next.js, TypeScript, PostgreSQL, Prisma, Anthropic Claude, and n8n webhook platform.

> **Human-in-the-Loop Safeguard:** AI assists recruiters; it never makes hiring decisions. Deterministic scores (`wf08-score-v1`) represent advisory job-relevance evidence only. No candidate is automatically rejected or hired, and all outbound candidate communications require explicit human approval.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS (Glassmorphism dark theme), Framer Motion, Lucide Icons, Recharts
- **Backend & Database:** Next.js Route Handlers, Node.js, PostgreSQL, Prisma ORM, `jose` HTTP-only JWT sessions, `bcryptjs`, AES-256-GCM encrypted integration credentials
- **AI & Parsing:** Anthropic Claude API (`@anthropic-ai/sdk`), `pdf-parse`, `mammoth` (DOCX), Zod strict schema validation, deterministic scoring engine (`src/lib/scoring/engine.ts`)
- **Exports & Reporting:** CSV, Excel (`.xlsx` via `exceljs`), PDF (via `jspdf` + `jspdf-autotable`)

---

## Original WF08 Automation Architecture Preserved

Instance reference: `https://christson77.app.n8n.cloud` (project: `personal`)

| # | Name | ID | Role |
|---|------|----|------|
| 1 | WF08 Resume Intake & Validation | `GpyNXtlOdn9h2Z5C` | Gmail / Drive / webhook / manual intake, validation, hashing, loop |
| 2 | WF08 Resume Processor (Extract, Match, Score) | `tlgPPLLc9Td4ac0E` | Extraction/OCR, Claude profile, duplicates, scoring, summaries |
| 3 | WF08 Persist, ATS Sync & Notify | `GWXIt1uPBvinL4nd` | Records, audit, ATS sync, comms queue, notifications |
| 4 | WF08 Job Intake & Requirement Analysis | `BQdcv3b8sPaLbIev` | Job webhook + sub-workflow, Claude requirement analysis |
| 5 | WF08 Recruiter Review & Pipeline Actions | `ecgk3YSqqJyhzDXT` | Review webhook: view, notes, stage moves, interviews, comm approval |
| 6 | WF08 Recruitment Analytics Reports | `Yr7eqqRNiNrYO47A` | Daily/weekly/monthly reports |
| 7 | WF08 Error Handler | `pEgErPH2kQ8nrUEh` | Error log + admin alert |

> **Package Limitation:** The original WF08 package includes documentation (`docs/*`) and prompts (`prompts/claude_prompts.md`), not the seven exported workflow JSON files. Connect your n8n instance in **Integrations** or **Automation Center**, or import & validate exported workflow JSON files directly on `/automation`.

### Package Documentation
- `docs/SETUP.md` - credentials, placeholders, activation order, API examples
- `docs/SCORING_AND_FAIRNESS.md` - scoring methodology and fairness safeguards
- `docs/SCHEMAS.md` - candidate, job-requirement and data-table schemas
- `docs/TEST_REPORT.md` - executed n8n tests and results
- `docs/INTEGRATION_STATUS.md` - verified vs unverified integrations
- `docs/LIMITATIONS_TROUBLESHOOTING.md`
- `docs/EXPORT_WORKFLOWS.md`
- `prompts/claude_prompts.md` - Claude system prompts

---

## Quick Start (Local Development)

1. **Configure Environment:**
   Copy `.env.example` to `.env` and set `AUTH_SECRET`, `ENCRYPTION_KEY`, `DATABASE_URL`, and optionally `ANTHROPIC_API_KEY` and `N8N_WEBHOOK_API_KEY`.

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Start PostgreSQL:**
   Either use Docker (`docker compose up -d`), an external PostgreSQL server, or the built-in local PostgreSQL cluster:
   ```bash
   npm run db:local
   ```

4. **Push Schema & Seed Demo Data (5 jobs, 20 candidates):**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

5. **Run Development Server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` and sign in with any demo account (password: `Password123!`):
   - Admin: `admin@talentai.demo`
   - HR Manager: `hr@talentai.demo`
   - Recruiter: `recruiter@talentai.demo`
   - Viewer: `viewer@talentai.demo`

---

## Verification & Production Build

- Run deterministic scoring & fairness tests: `npm run test:scoring`
- Run TypeScript check: `npm run typecheck`
- Build for production: `npm run build`
- Start production server: `npm run start`

---

## Core API Endpoints

- **Auth:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Jobs:** `GET|POST /api/jobs`, `GET|PATCH|DELETE /api/jobs/:id`, `GET /api/jobs/:id/ranking`, `GET /api/jobs/:id/candidates/compare`
- **Resumes:** `POST /api/resumes/upload`, `GET /api/resumes`, `GET /api/resumes/:id`, `GET /api/resumes/:id/status`, `POST /api/resumes/:id/retry`
- **Candidates & Applications:** `GET /api/candidates`, `GET|PATCH /api/candidates/:id`, `GET /api/candidates/:id/applications`, `GET /api/applications`, `GET /api/applications/:id`, `GET /api/applications/:id/score`, `GET /api/applications/:id/history`
- **Recruiter Review & Interviews:** `POST /api/reviews/actions`, `POST /api/reviews/notes`, `POST /api/reviews/corrections`, `GET|POST /api/interviews`, `PATCH /api/interviews/:id`, `GET|POST /api/comms`
- **Analytics, Automation, Integrations & Audit:** `GET /api/analytics/dashboard`, `GET /api/analytics/recruitment`, `GET|POST /api/reports`, `GET /api/integrations`, `POST /api/integrations/test`, `PATCH /api/integrations/:id`, `GET /api/automation/workflows`, `GET /api/automation/executions`, `POST /api/automation/test`, `POST /api/automation/retry`, `POST /api/automation/import`, `GET /api/audit-logs`, `GET|PATCH /api/settings`, `POST /api/demo`
