# HiCaptain

An open-source project workspace where clients, project managers, developers and AI teammates work together. Organize projects, tasks, people, meetings, files, client feedback and GitHub activity with organization-scoped access, and approve every change an AI teammate proposes before it lands.

**Live demo:** [hicap.omthanage.dev](https://hicap.omthanage.dev) · **API:** [api.hicaptain.omthanage.dev](https://api.hicaptain.omthanage.dev) · **License:** [MIT](LICENSE)

## Try the demo

Sign in at [hicap.omthanage.dev/auth](https://hicap.omthanage.dev/auth) with any seeded account. The demo data is reset whenever the backend restarts or redeploys, so anything you change is temporary. Changes that would lock out other visitors, or that touch AI model providers, are turned off while the `demo` profile is active.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `sarah.mitchell@hicaptain.com` | `admin123` |
| Project manager | `michael.chen@hicaptain.com` | `pm123` |
| Developer | `emma.thompson@hicaptain.com` | `dev123` |
| Developer | `james.rodriguez@hicaptain.com` | `dev123` |
| Developer | `priya.sharma@hicaptain.com` | `dev123` |
| Client (E-Commerce, HR projects) | `robert.anderson@techcorp.com` | `client123` |
| Client (Mobile Banking project) | `lisa.wang@fintech.io` | `client123` |

Each role sees a different workspace: clients see only their own projects, developers only the projects they are assigned to.

## Features

- **Organizations and roles:** Create a workspace as its Admin, invite teammates by email, join several organizations and hold several roles (Admin, Project Manager, Developer, Client). Access is enforced on the server per endpoint and per project; a test with real signed tokens proves a Developer is refused Admin-only actions.
- **Project planning:** Projects with a team, timeline and drag-and-drop Kanban board; tasks with priorities, deadlines and developer assignment. Assigning a task never widens anyone's access.
- **Client feedback:** Clients and developers raise feedback per project; managers move it through open, in progress and resolved. The server sets the author, date and status, so authorship cannot be rewritten.
- **Google Workspace:** Calendar events, meetings with Meet links, a Drive folder per project, and copying tasks to Google Tasks. Google sign-in is available alongside email and password.
- **GitHub:** Connect your account, link repositories to a project and view their activity. Optional webhooks are verified with HMAC signatures and deduplicated.
- **AI teammates:** Organizations connect Claude, OpenAI, a local Ollama model or an OpenAI-compatible service (Gemini, Groq, OpenRouter) with one organization key, so members need no subscription of their own. Keys are encrypted at rest and every provider has a token allowance.
  - An **orchestrator** on a strong model plans the work, up to four **specialists** (frontend, backend, testing, deployment, planner, researcher) work in parallel on a cheaper model, and the orchestrator merges their proposals.
  - Every result is a **proposal**: a manager approves it into Kanban tasks and shared project memory, or rejects it. Tokens are reserved per provider and settled with actual usage, cost is recorded per run, and model calls are never retried automatically.
- **Context engine:** Turns tasks, decisions, commits, pull requests, meetings, feedback and past proposals into searchable records, ranks them with keyword (BM25) and similarity search fused by Reciprocal Rank Fusion, and fits them into a fixed token budget with the strongest records at the edges of the prompt. Truncation, engine and orchestrator-planned retrieval can be compared per project by human approval rate, tokens and cost. [Details](agent-worker/README.md).
- **Account security:** JWT sessions that end when the password changes, rate-limited sign-in, single-use OAuth state bound to the browser, and AES-GCM encryption for stored GitHub, Google and model credentials.

AI teammates do not execute code or browse the web. Analytics, invoicing and payments are not part of the current product.

## Stack and layout

| Directory | Implementation |
| --- | --- |
| [`frontend/`](frontend/) | Next.js 16, React 19, TypeScript, CSS Modules and Tailwind, Lucide icons |
| [`backend/`](backend/) | Java 17, Spring Boot 3.5, Spring Security and JWT, MongoDB, SMTP and integration clients |
| [`agent-worker/`](agent-worker/) | Python 3.12 and LangGraph worker with MongoDB checkpoints, the context engine and the orchestrator |
| [`deploy/`](deploy/) | Production Docker Compose (backend, worker, Caddy), and the auto-deploy script and its systemd timers |
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Frontend, backend and worker tests, builds and dependency audits on every push |

```mermaid
flowchart LR
    Browser[Next.js on Vercel] --> Caddy[Caddy HTTPS]
    Caddy --> API[Spring Boot API]
    API <--> DB[(MongoDB Atlas)]
    API --> Tools[Google APIs / GitHub / SMTP]
    Worker[LangGraph worker] <-->|Assignments and proposals| API
    Worker --> Model[Claude, OpenAI, Ollama or compatible]
    Worker -->|Checkpoints| DB
```

## Local development

Requirements: **Node.js 22**, **Java 17 JDK** and **MongoDB**. Python 3.12 is needed only for AI execution. External integrations are optional until used.

### Backend

```bash
cp backend/.env.example backend/.env
cd backend
bash ./mvnw spring-boot:run
```

Before starting, set `MONGODB_URI`, `MONGODB_DATABASE` and `JWT_SECRET` in `backend/.env`. A local URI is `mongodb://localhost:27017/hicaptain`.

Generate a base64-encoded 32-byte secret with either command:

```bash
openssl rand -base64 32
```

```powershell
python -c "import base64, secrets; print(base64.b64encode(secrets.token_bytes(32)).decode())"
```

Generate separate values for JWT signing and the Google/provider encryption keys. Keep existing encryption keys unchanged when upgrading a database with connected accounts. Rotating the JWT secret signs out existing sessions. Never commit real `.env` files.

To start with the demo data, run with `SPRING_PROFILES_ACTIVE=demo` and a database whose name ends in `_demo` (for example `hicaptain_demo`). The seed empties that database on every start and refuses to run against any other name.

On Windows, set `JAVA_HOME` to the JDK directory **without** `\bin`, add `%JAVA_HOME%\bin` to `PATH`, and run `./mvnw.cmd spring-boot:run` from `backend`.

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```

Open `http://localhost:3000`. The local template uses `NEXT_PUBLIC_API_URL=http://localhost:8080`.

## Production deployment

### Backend: one Azure VM with Docker

The API, the AI worker and Caddy run from [`deploy/docker-compose.yml`](deploy/docker-compose.yml) on a small Ubuntu VM; MongoDB is on Atlas. Caddy obtains and renews the HTTPS certificate for `API_DOMAIN` automatically.

1. Point an `A` record for the API domain at the VM, and open ports 80 and 443 (SSH only from your own IP).
2. Install Docker, clone this repository, and create `deploy/.env` (never committed) with at least:

   ```dotenv
   API_DOMAIN=api.example.com
   BACKEND_URL=https://api.example.com
   FRONTEND_URL=https://app.example.com
   CORS_ALLOWED_ORIGINS=https://app.example.com
   MONGODB_URI=mongodb+srv://...
   MONGODB_DATABASE=hicaptain_demo
   JWT_SECRET=...
   GOOGLE_TOKEN_ENCRYPTION_KEY=...
   PROVIDER_TOKEN_ENCRYPTION_KEY=...
   AGENT_WORKER_SECRET=...
   ```

   Add `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `GITHUB_OAUTH_CLIENT_ID`/`GITHUB_OAUTH_CLIENT_SECRET` and SMTP settings as needed. The stack starts with the `prod,demo` profiles; set `SPRING_PROFILES_ACTIVE=prod` and a database name without `_demo` for real data that is never reset.
3. From `deploy/`, run `docker compose up -d --build`. The API root returns JSON with `"status":"running"`.

**Continuous deployment.** [`deploy/auto-deploy.sh`](deploy/auto-deploy.sh) runs every 5 minutes from `hicaptain-deploy.timer`. It deploys the newest commit on `main` only after every GitHub check on it has passed, rebuilds only when `backend/`, `agent-worker/` or `deploy/` changed, waits for the API to report healthy, and otherwise rolls back to the previous commit and skips the failed one. No inbound webhook or deploy secret is needed. Install the units with:

```bash
sudo cp deploy/hicaptain-*.service deploy/hicaptain-*.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now hicaptain-deploy.timer
```

`hicaptain-reset.timer` (optional, off by default) restarts the backend nightly so a public demo returns to its seed data. Deploy logs: `journalctl -u hicaptain-deploy`.

### Frontend: Vercel

The Vercel project is connected to this repository with **Root Directory `frontend`**, the Next.js preset and Node.js 22, so every push to `main` deploys production. Set `NEXT_PUBLIC_API_URL` to the API origin and redeploy after changing it: Next.js includes it at build time. Never put secrets in `NEXT_PUBLIC_*` variables. The frontend origin must be listed in the backend's `CORS_ALLOWED_ORIGINS`.

## OAuth and invitation email setup

### Callback URLs

Register these exact values with the providers, replacing the host for your own deployment:

| Provider / purpose | Authorized redirect URI |
| --- | --- |
| GitHub sign-in and repository connection | `https://api.hicaptain.omthanage.dev/api/auth/github/callback` |
| Google sign-in | `https://api.hicaptain.omthanage.dev/auth/oauth/google/callback` |
| Google Workspace connection | `https://api.hicaptain.omthanage.dev/api/google-calendar/auth/callback` |

For local development use `http://localhost:8080` as the host. Scheme, host, port, path and trailing slash must match exactly. Redirect URIs go to the **API** host; the frontend origin goes under Google's Authorized JavaScript origins.

### Google

Create an OAuth client of type **Web application**, add both Google redirect URIs above, and add the frontend origin (`https://hicap.omthanage.dev`) as an Authorized JavaScript origin. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the backend, enable the Calendar, Drive and Tasks APIs, and add test users to the consent screen while the app is in testing. Google sign-in requests identity only; **Connect Google Workspace** asks for Calendar, Drive and Tasks separately. A `redirect_uri_mismatch` means the exact redirect URI is missing from that client.

### GitHub

Create one GitHub OAuth App with the GitHub callback above and set `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET`. Optional webhooks need `GITHUB_WEBHOOK_SECRET` (at least 32 random characters, `openssl rand -hex 32`) and the callback `https://<api-host>/api/github/webhook`.

### SMTP

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` and `SMTP_FROM`. Invitations contain links based on `FRONTEND_URL` and fail visibly if delivery fails.

## AI worker

The worker executes AI assignments; without it, queued assignments wait. It shares `AGENT_WORKER_SECRET` with the backend and the same MongoDB for checkpoints, and runs in the production Compose file. An organization Admin connects model providers under **Settings → Agent providers**. See [agent-worker/README.md](agent-worker/README.md) for providers, the orchestrator, the context engine, permissions and usage accounting.

A server cannot reach Ollama on your own computer through `localhost`; use an origin allowed by `AGENT_OLLAMA_ALLOWED_ORIGINS`, or Claude, OpenAI or an OpenAI-compatible service (hosts allowed by `AGENT_COMPATIBLE_ALLOWED_ORIGINS`).

For a fully local stack with a private MongoDB, use [`backend/docker-compose.yml`](backend/docker-compose.yml) (`docker compose --profile agents up --build -d` from `backend/`) and see the [MongoDB application-user guide](backend/docker/README.md).

## Verification

[GitHub Actions](.github/workflows/checks.yml) runs these on every push and pull request:

```bash
# frontend/
npm run lint
npm run typecheck
npm test
npm run build
npm audit

# backend/ — use an isolated test MongoDB, never production
bash ./mvnw test
python docker/test-compose.py

# agent-worker/ — after installing requirements.lock
python -m unittest -v
pip-audit -r requirements.lock
```

Released under the [MIT license](LICENSE). See the [backend guide](backend/README.md) and [agent guide](agent-worker/README.md) for implementation details.
