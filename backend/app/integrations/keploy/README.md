# API testing with Keploy

Keploy records real API traffic and replays it as regression tests. OpportunityOS
exposes the integration as an optional provider (`keploy` in the Integrations
screen) and reads `KEPLOY_CONFIGURATION` from the environment. This directory
contains the integration adapter; the notes below describe how to record and
replay against the running API.

Keploy is optional. Nothing in the product depends on it, and the application
reports the integration as disconnected until it is configured.

## Prerequisites

- Keploy CLI installed on the machine that runs the API (see the Keploy docs
  for the current install command for your platform).
- Docker only if you use Keploy's Docker mode.
- The API able to start locally:

  ```bash
  cd backend
  source .venv/bin/activate
  uvicorn app.main:app --host 127.0.0.1 --port 8000
  ```

## Record a session

Run the API under Keploy and exercise the flows you want covered. Recording the
demo workspace gives useful coverage because the seed creates opportunities,
leads, proposals, agents and workflows.

```bash
cd backend
source .venv/bin/activate
keploy record -c ".venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000"
```

While it records, drive real requests. The login flow must run first because
later calls need the session cookies:

```bash
# 1. Authenticate and keep the cookie jar
curl -c /tmp/oos-keploy.txt -X POST http://127.0.0.1:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@opportunityos.in","password":"Demo@12345"}'

# 2. Read the workspace list and pick an id
curl -b /tmp/oos-keploy.txt http://127.0.0.1:8000/api/v1/auth/workspaces

# 3. Exercise the main reads (replace $WS with the workspace id)
curl -b /tmp/oos-keploy.txt -H "X-Workspace-Id: $WS" http://127.0.0.1:8000/api/v1/dashboard
curl -b /tmp/oos-keploy.txt -H "X-Workspace-Id: $WS" "http://127.0.0.1:8000/api/v1/opportunities?page_size=5"
curl -b /tmp/oos-keploy.txt -H "X-Workspace-Id: $WS" http://127.0.0.1:8000/api/v1/leads
curl -b /tmp/oos-keploy.txt -H "X-Workspace-Id: $WS" http://127.0.0.1:8000/api/v1/proposals
curl -b /tmp/oos-keploy.txt -H "X-Workspace-Id: $WS" http://127.0.0.1:8000/api/v1/analytics

# 4. Exercise a write path
curl -b /tmp/oos-keploy.txt -H "X-Workspace-Id: $WS" -H 'Content-Type: application/json' \
  -X POST http://127.0.0.1:8000/api/v1/tasks \
  -d '{"title":"Keploy regression check","priority":"low"}'
```

Stop the recording with Ctrl+C. Keploy writes test and mock files under
`keploy/` in the current directory.

## Replay the recorded tests

```bash
cd backend
source .venv/bin/activate
keploy test -c ".venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000" --delay 10
```

## What to expect from replay

- Recorded requests are replayed deterministically; the seed is idempotent, so
  the workspace ids and record counts match a fresh seeded database.
- Timestamps, generated ids and token values differ between runs. Keploy's
  noise configuration handles most of this; if a replay fails only on a value
  that changes per run, add it to the noise rules rather than weakening the
  assertion.
- Discovery jobs and agent runs that call external providers cannot be replayed
  meaningfully without mocks. Record them only when the provider is connected,
  or leave them out of the suite.
- Assertions on a 401 response are meaningful: requests without a session
  cookie must stay rejected after any auth change.

## Notes

- Do not commit recorded files that contain real credentials, cookies or
  customer data. The demo dataset is synthetic and safe to record.
- The Keploy provider in `app/integrations/keploy` is used only for status and
  configuration inside the product; it does not start or control the CLI.
