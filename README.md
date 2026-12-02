# OpportunityOS

A business development platform for Indian MSMEs: find relevant tenders and
buyer requirements, decide which ones are worth pursuing with a deterministic
eligibility engine, work the pipeline in a light CRM, draft proposals from
recorded facts, and run repeatable follow-up work through agents and
automations.

The marketing site and the authenticated workspace are one application:
React + TypeScript on the front end, FastAPI + SQLAlchemy on the back end.

## What is real in this build

- Authentication with hashed passwords, HTTP-only cookie sessions, refresh
  tokens and per-workspace membership checks.
- A relational data model with 26 tables, created from SQLAlchemy models and
  seeded with a complete demo workspace.
- Opportunity matching computed in Python from your business profile, with
  mandatory requirements always overriding the weighted score.
- Five agents and workflow automation that record every execution, input,
  step, output and error.
- Discovery that either uses a live provider or fails visibly. There is no
  silent fallback to fabricated opportunities.
- Proposal drafting, section editing, approval, submission and printable export.

External providers (Olostep, Crustdata, n8n, an OpenAI-compatible LLM, Keploy)
are optional. When they are not configured, the dependent feature is disabled or
fails with a clear integration error, and the UI says so.

## Stack

| Layer | Choice |
| --- | --- |
| Front end | React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod |
| UI | Hand-rolled accessible component kit, Lucide icons, Recharts |
| API | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0, PyJWT, bcrypt |
| Database | SQLite by default, PostgreSQL via `DATABASE_URL` |
| Tests | pytest + FastAPI TestClient |

## Quick start

Requirements: Node 18+, Python 3.11+.

```bash
# 1. Front end dependencies
cd frontend
npm install

# 2. Back end (second terminal)
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # local defaults work as-is
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a third terminal:

```bash
cd frontend
npm run dev
```

Open http://localhost:3000. Vite proxies `/api` to `127.0.0.1:8000`, so session
cookies stay same-origin in development.

### Demo account

| Email | Password |
| --- | --- |
| `demo@opportunityos.in` | `Demo@12345` |

The demo user owns two workspaces (Northline Electricals, a manufacturing
business, and Pixelforge IT Services). The seed is idempotent and runs on
startup only when the database is empty. Use the workspace switcher in the
sidebar to move between them.

## Configuration

Backend configuration is read from `backend/.env` (template:
`backend/.env.example`; a root copy is at `.env.example`). Never commit `.env`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLite path or PostgreSQL URL |
| `SECRET_KEY`, `JWT_SECRET_KEY` | Token signing; set distinct random values outside development |
| `ACCESS_TOKEN_MINUTES`, `REFRESH_TOKEN_DAYS` | Session lifetime |
| `COOKIE_SECURE` | Set to `true` behind HTTPS |
| `FRONTEND_URL` | Allowed CORS origin |
| `OLOSTEP_API_KEY` | Live discovery |
| `CRUSTDATA_API_KEY` | Company enrichment |
| `N8N_BASE_URL`, `N8N_API_KEY`, `N8N_WEBHOOK_URL` | Workflow handoff |
| `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | Proposal generation |
| `KEPLOY_CONFIGURATION` | API testing integration |

Provider keys can also be entered in **Integrations** inside the app, where they
are encrypted at rest with a key derived from `SECRET_KEY` and returned to the
browser only as a mask.

## Matching engine

`backend/app/services/matching_service.py` is the single place where an
opportunity is judged. Scores are deterministic:

```
score = 0.35 · product relevance
      + 0.25 · location suitability
      + 0.20 · eligibility
      + 0.10 · certifications and capabilities
      + 0.10 · deadline feasibility
```

Each dimension is computed from stored records (catalogue keywords, service
regions, certifications, licences, documents, years of experience, deadline).
Requirements are checked in Python:

- a mandatory `not_matched` requirement forces `eligibility = not_matched` and
  caps the overall score at 30;
- a mandatory `needs_verification` requirement caps the score at 85;
- missing evidence is listed as required information instead of being assumed.

Matching only recognises a certification or licence when the names fully
contain one another or share a strong token overlap. Sharing a single generic
token (for example "ISO") is not enough, so an ISO 9001 certificate cannot
satisfy an ISO 27001 requirement. This is covered by unit tests.

## Discovery

The Discover screen starts a job with a visible staged progress log.

- **Live mode** calls Olostep (`https://api.olostep.com/v1`) with the configured
  key. If the key is missing or the provider fails, the job fails with the
  provider error. No opportunities are written.
- **Sample dataset mode** is explicit in the request and in the results. It
  reads the seeded records, which are labelled as sample data and use
  `sample.opportunityos.dev` URLs. Nothing is presented as a live tender.

## Project structure

```
frontend/
  src/components/app/      shell: sidebar, header, command menu, guards
  src/components/marketing/ marketing layout and product preview
  src/components/ui/       button, input, dialog, table, feedback, badges
  src/lib/                 api client, session, theme, types, utilities
  src/pages/marketing/     public pages
  src/pages/auth/          login, register, forgot password
  src/pages/onboarding/    six-step business onboarding
  src/pages/app/           dashboard, discovery, opportunities, leads,
                           companies, proposals, agents, automation, tasks,
                           calendar, analytics, integrations, settings
  index.html               Vite entry document
  vite.config.ts           dev server, `/api` proxy, `@` alias
  tailwind.config.js       design tokens and theme extensions

backend/
  app/api/routes/          one module per resource
  app/agents/              five agents + orchestrator
  app/services/            matching, discovery, proposals, analytics, workflows,
                           notifications, integrations, auth
  app/integrations/        olostep, crustdata, n8n, llm, keploy adapters
  app/models/              SQLAlchemy models (26 tables)
  app/core/                configuration, security, permissions, logging
  seed.py                  idempotent demo workspace
  migrations/README.md     schema strategy and Alembic setup
  tests/                   matching engine and API tests
```

## Routes

Public: `/`, `/features`, `/how-it-works`, `/solutions`, `/pricing`, `/about`,
`/contact`, `/login`, `/register`, `/forgot-password`, `/privacy`, `/terms`.

Authenticated: `/app/dashboard`, `/app/discover`, `/app/opportunities`,
`/app/opportunities/:id`, `/app/leads`, `/app/leads/:id`, `/app/companies`,
`/app/companies/:id`, `/app/proposals`, `/app/proposals/:id`, `/app/agents`,
`/app/automation`, `/app/tasks`, `/app/calendar`, `/app/analytics`,
`/app/integrations`, `/app/settings`, plus `/onboarding`.

Every `/app/*` route is behind a session check and requires a workspace
membership. Integrations management requires the administrator or owner role.

## API

Base path `/api/v1`; interactive docs at `/api/docs`.

| Area | Endpoints |
| --- | --- |
| Auth | register, login, logout, refresh, forgot/reset password, me, workspaces, profile, change password |
| Business | profile, products/services, certifications, members, export, deletion request |
| Discovery | capabilities, search, jobs, job detail, results |
| Opportunities | list/filter/sort, create, detail, qualify, save, requirements, convert to lead, status |
| Leads | list, create, import/export CSV, detail, interactions, convert to opportunity |
| Companies | list, create, detail, update, delete, enrich |
| Proposals | list, create, detail, update sections, generate, regenerate section, approve, submit, export |
| Agents | list, runs, run detail, agent detail, run, pause, resume |
| Automation | workflows, create/update/delete, run, execution history |
| Tasks | list with counts, create, update, delete |
| Calendar | combined deadlines, tasks, proposals, follow-ups |
| Analytics | range and industry filtered aggregates |
| Integrations | list, configure, test, disconnect |
| Other | dashboard, search, notifications, contact |

Workspace-scoped requests require the `X-Workspace-Id` header (the client sends
it automatically after login) and are rejected when the user is not a member.

## Tests

```bash
cd backend
source .venv/bin/activate
pip install pytest
python -m pytest tests -q
```

Coverage includes the weighted score formula, the mandatory override for a
missing certification, the verification cap, the experience shortfall, the
deadline rule, authentication, rejection of unauthenticated calls, cross
workspace access, dashboard and opportunity detail shapes, the task lifecycle
and the contact endpoint.

## Deployment

1. **Database** — provision PostgreSQL and set `DATABASE_URL`. See
   `backend/migrations/README.md` for creating the schema with Alembic (or a
   first startup) and for the SQLite to PostgreSQL switch.
2. **Secrets** — set long, distinct `SECRET_KEY` and `JWT_SECRET_KEY` values in
   the platform secret store. Set `COOKIE_SECURE=true` and the real
   `FRONTEND_URL` behind HTTPS.
3. **API** — install `backend/requirements.txt` and run
   `uvicorn app.main:app --host 0.0.0.0 --port 8000` behind a reverse proxy.
   Run migrations before starting the process.
4. **Front end** — `cd frontend && npm ci && npm run build`, then serve
   `frontend/dist/` as static files. Route `/api` to the API process on the same origin so cookies remain
   first-party, or configure CORS plus an `API_BASE` rewrite.
5. **Health** — `GET /api/health` returns database connectivity and version.

The demo seed runs automatically on an empty database. Disable it for a
production tenant by removing the `seed_if_empty` call from the startup handler
or by only seeding a dedicated demo deployment.

## Security notes

- Passwords are bcrypt hashed; access and refresh tokens are JWTs delivered as
  HTTP-only cookies.
- Every workspace query is scoped by `business_id` after a membership check.
  Client-supplied ids are never trusted for ownership.
- Provider credentials are encrypted at rest and masked in every response.
- No secret is bundled into the front end. `.env` files are git-ignored.
- Errors returned to the browser are generic; details are logged server-side.

## API testing with Keploy

See `backend/app/integrations/keploy/README.md` for recording and replaying
sessions against the running API, including the login-first cookie flow.

## Design system

Light theme by default with a dark mode, palette built on `#F7F8FA` (canvas),
`#172033` (ink) and `#718096` (muted) with a navy-indigo brand and a violet-blue
accent.    Tokens are CSS variables in `frontend/src/index.css` and Tailwind extensions
in `frontend/tailwind.config.js`; spacing follows an 8-point scale and type uses
Inter.
