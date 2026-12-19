# PulseWatch

**PulseWatch** is a full-stack website & API uptime monitoring and incident tracking platform. It continuously checks HTTP/HTTPS endpoints on configurable intervals, records response latency and status history, automatically creates and resolves incidents, and publishes a live public status page.

- **GitHub Repository:** https://github.com/swapnil1028/Frigga-Cloud
- **Live Local Frontend:** `http://localhost:5174` (or `http://localhost:5173` when port `5173` is free)
- **Live Local Backend API:** `http://localhost:5000/api` (Health check: `GET /api/health`, Public status: `GET /api/status`)

---

## Features & Functionality

- **Endpoint Monitoring, Assertions & SSL Inspection**
  - Monitor HTTP/HTTPS endpoints with `GET`, `HEAD`, or `POST` requests (including custom JSON payloads and masked request headers), expected HTTP status codes (`100–599`), **response body keyword assertions**, check intervals (`1m`, `5m`, `10m`, `30m`), and public/private visibility.
  - **SSL/TLS Certificate Monitoring:** Inspects HTTPS certificates during checks, tracks remaining days until expiry, and surfaces warnings on expiring certificates.
  - **Maintenance Windows:** Schedule 1-hour maintenance windows on a service so planned downtime does not trigger false incidents.
  - Background `node-cron` scheduler runs due checks automatically every minute in batches, plus an instant **Check now** action (`POST /api/services/:id/check`) from the Dashboard or Service Detail page.
- **Real-Time SSE Live Feed & Uptime Analytics**
  - **Server-Sent Events (SSE):** Streams check completions and incident transitions (`GET /api/events` & `/api/events/public`) live to the Dashboard, Service Detail, and Public Status pages.
  - Real-time KPI summary cards on the Dashboard, interactive **24-slot segmented uptime bars**, and `P50` / `P95` / `P99` response latency percentiles alongside `24h` / `7d` / `30d` area charts and check logs.
  - Live search and status filtering (`All`, `Up`, `Down`, `Paused`) across monitored services.
- **Alert Integrations & Automated Incident Lifecycle**
  - **Webhook Channels (`/alerts`):** Connect Discord, Slack, or custom JSON webhooks (signed with `X-PulseWatch-Signature` HMAC-SHA256) with one-click **Send test** delivery.
  - **Smart Alerting & Auto-Recovery:** Automatically opens a `major` incident after **2 consecutive failed checks** (when not in maintenance), fires alert webhooks, and auto-resolves on recovery.
  - **Incident Workflow & Postmortems:** Transition incidents (`open` → `investigating` → `resolved`), assign/unassign responders, post timeline notes (`Ctrl/Cmd+Enter`), and export a formatted **Markdown Postmortem**.
- **Public Status Page & Embeddable SVG Badges**
  - Unauthenticated `/status` view displaying overall system health, 30-day uptime progress bars, segmented check bars, and ongoing incidents.
  - **Embeddable SVG Status Shields:** Live `GET /api/status/:id/badge.svg` shields with one-click Markdown copy on public services.
- **Security & UX**
  - JWT authentication with `bcryptjs` password hashing, Zod request validation, Helmet security headers, and brute-force rate limiting on login/register.
  - SSRF protection blocking localhost, private IPv4/IPv6 ranges, IPv4-mapped IPv6 addresses, private DNS resolutions, and unsafe HTTP redirects.
  - Persistent **Light & Dark themes** across all authenticated and public views.

---

## Technologies Used

| Layer | Stack |
|---|---|
| **Frontend** | React 18, Vite 6, React Router v6, Recharts, Lucide React, Axios, CSS Custom Properties (`Inter` + `JetBrains Mono`) |
| **Backend** | Node.js 20, Express 4, Mongoose 8, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `node-cron`, Axios, Helmet, CORS, `express-rate-limit` |
| **Database** | MongoDB / MongoDB Atlas (with 30-day TTL index on check history) |
| **Testing & Quality** | Jest 29, Supertest, `mongodb-memory-server`, Playwright E2E, Prettier |
| **DevOps** | Docker, Docker Compose, Nginx, GitHub Actions |

---

## Application Architecture

PulseWatch separates the React SPA (`frontend/`) and REST API + background scheduler (`backend/`) cleanly so each layer can be developed, tested, and deployed independently.

```mermaid
flowchart LR
  User[Browser / Client] -->|HTTP / SPA| Frontend[Frontend: React + Vite / Nginx]
  Frontend -->|REST API + JWT| Backend[Backend: Express API]
  Backend -->|Mongoose ODM| MongoDB[(MongoDB Atlas / Local)]
  Scheduler[node-cron Scheduler] -->|Every 1m| Runner[Check Runner + SSRF Guard]
  Runner -->|HTTP/HTTPS Probes| Targets[Monitored Websites & APIs]
  Runner -->|Persist CheckResults & Incidents| MongoDB
```

### Folder Structure

```text
Frigga-Cloud/
├── backend/
│   ├── src/
│   │   ├── config/         # Environment validation (Zod) & MongoDB connection
│   │   ├── controllers/    # Auth, Services, Incidents, Dashboard, Public Status
│   │   ├── jobs/           # node-cron background check scheduler
│   │   ├── middleware/     # JWT auth, Zod validation, error & 404 handlers
│   │   ├── models/         # User, Service, CheckResult, Incident schemas
│   │   ├── routes/         # Express route definitions
│   │   ├── scripts/        # seed.js, devMemory.js, testMongoConnection.js
│   │   ├── services/       # checkRunner, incidentService, uptimeService
│   │   ├── utils/          # SSRF validator, ApiError, logger, transforms
│   │   └── validators/     # Zod input schemas
│   ├── tests/              # Jest + Supertest integration & unit tests
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios client & endpoint wrappers
│   │   ├── components/     # AppLayout, Modal, ServiceForm, UptimeBars, StatCard, etc.
│   │   ├── context/        # AuthContext & ThemeContext
│   │   ├── hooks/          # useLiveEvents (SSE)
│   │   ├── pages/          # Dashboard, ServiceDetail, Incidents, IncidentDetail, Alerts, StatusPage
│   │   ├── styles/         # theme.css & global.css
│   │   └── utils/          # Relative time & duration formatters
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── e2e/                    # Playwright end-to-end browser test suite
├── docs/
│   ├── screenshots/        # Application UI screenshots
│   ├── MONGODB_ATLAS.md
│   ├── QA.md
│   └── postman_collection.json
├── scripts/smoke.sh
├── tests/fixtures/inputs.js
└── docker-compose.yml
```

---

## Setup & Installation Instructions

### Prerequisites
- **Node.js 20+** and **npm**
- **MongoDB Atlas** URI or local MongoDB instance (or use the built-in in-memory MongoDB script for instant local testing)

### 1. Clone the repository

```bash
git clone https://github.com/swapnil1028/Frigga-Cloud.git
cd Frigga-Cloud
```

### 2. Configure & install the Backend

```bash
cd backend
cp .env.example .env
npm install
```

Update `backend/.env` with your values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/pulsewatch?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-chars
CLIENT_URL=http://localhost:5173
ALLOW_PRIVATE_URLS=false
```

Verify your MongoDB connection:

```bash
npm run test:mongo
```

### 3. Configure & install the Frontend

```bash
cd ../frontend
cp .env.example .env
npm install
```

Verify `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Instructions to Run the Application

### Option A: Local Development (MongoDB Atlas / Local MongoDB)

Start the backend API server (Terminal 1):

```bash
cd backend
npm run dev
```

*(Optional)* Seed demo user (`demo@pulsewatch.local` / `demo1234`), sample monitors, 24h check history, and an open incident:

```bash
cd backend
npm run seed
```

Start the frontend Vite dev server (Terminal 2):

```bash
cd frontend
npm run dev
```

Open **`http://localhost:5173`** (or the port printed by Vite, e.g. `http://localhost:5174`) in your browser.

### Option B: Instant Local Demo Without External MongoDB

If you want to run immediately without configuring Atlas:

```bash
cd backend
npm run dev:memory
```

Then start the frontend in another terminal (`cd frontend && npm run dev`).

### Option C: Docker Compose

```bash
docker compose up --build
```

- Frontend (Nginx): `http://localhost`
- Backend API: `http://localhost:5000/api`

### Running Tests & Checks

```bash
# Backend unit & integration tests (8 suites, 81 tests) + Prettier lint
cd backend
npm test
npm run lint

# Frontend Prettier lint & production build
cd frontend
npm run lint
npm run build

# End-to-end browser tests (Playwright)
cd e2e
npm install
npm test
```

---

## Screenshots & Demonstration

### 1. Dashboard (Light & Dark Themes)
Monitor all endpoints at a glance with real-time KPI cards, 24h uptime & average latency, search/status filtering, and one-click manual checks.

![PulseWatch Dashboard (Light Mode)](docs/screenshots/dashboard.png)

![PulseWatch Dashboard (Dark Mode)](docs/screenshots/dashboard-dark.png)

### 2. Service Detail & Latency Analytics
Inspect `24h` / `7d` / `30d` uptime percentages, latency area charts with failure markers, HTTP status codes, and recent check logs.

![PulseWatch Service Detail](docs/screenshots/service-detail.png)

### 3. Incident Management & Activity Timeline
Investigate automatically opened outages, assign responders, transition incident states, and post timestamped notes.

![PulseWatch Incidents List](docs/screenshots/incidents.png)

![PulseWatch Incident Detail](docs/screenshots/incident-detail.png)

### 4. Alert Channels (Discord / Slack / HMAC Webhooks)
Configure webhook notification channels, test live delivery, and pause or delete alert targets.

![PulseWatch Alert Channels](docs/screenshots/alerts.png)

### 5. Public Status Page & Authentication
Share real-time operational status and 30-day uptime meters on `/status` without requiring login.

![PulseWatch Public Status Page](docs/screenshots/status-page.png)

![PulseWatch Login Page](docs/screenshots/login.png)

### Quick Demonstration Flow
1. Sign up at `/register` or sign in at `/login`.
2. Click **+ Add service** on the Dashboard and enter an endpoint (e.g., `https://jsonplaceholder.typicode.com/todos/1` expecting `200`, or `https://httpbin.org/status/500` expecting `200`).
3. Click the refresh icon on the failing service card (**Check now**) to record a second consecutive failure — PulseWatch automatically creates an `open` incident.
4. Open **Incidents**, assign yourself, click **Start investigating**, and add a note (`Ctrl+Enter`).
5. Visit **`/status`** to see public service uptime bars and active incidents update in real time.

---

## AI Development Experience (Code0)

Code0 was used as an AI engineering partner throughout the full lifecycle of **PulseWatch** — from initial full-stack scaffolding and security hardening to test automation, UI refinement, and repository delivery. Instead of generating isolated snippets, Code0 operated directly across both `backend/` and `frontend/` directories, verifying changes against live tests and production builds after each iteration.

### Specific Tasks Completed with Code0

1. **Backend Architecture & API Bug Fixes:** Built and refined the Express + Mongoose REST API, caught and fixed a `getChecks` query bug that previously returned only the oldest 5,000 checks in 30-day windows, eliminated an N+1 aggregation query on `GET /api/status`, added `POST /api/services/:id/check`, and resolved a Mongoose `toJSON()` transform crash on populated incident timeline authors.
2. **SSRF & Rate-Limit Security Hardening:** Extended `validateServiceUrl` in `backend/src/utils/ssrf.js` to block IPv4-mapped IPv6 addresses (`::ffff:127.0.0.1`), unspecified IPv6 (`::`), full `fe80::/10` link-local ranges, and CGNAT addresses, and updated `checkRunner.js` to validate every HTTP redirect hop against SSRF. Exempted `GET /api/auth/me` from the login/register rate limiter so active sessions are not locked out.
3. **Frontend Modernization & UX Refinement:** Redesigned the React UI with a cohesive Light/Dark theme system (`ThemeContext`, `Inter` + `JetBrains Mono`), responsive mobile header, Dashboard search/status filtering, Recharts gradient `AreaChart` with theme-aware tooltips on Service Detail, incident duration & timeline attribution, and 30-day uptime progress bars on the public `/status` page.
4. **Automated Testing & Playwright E2E Verification:** Resolved external DNS/network coupling in the Jest + Supertest suite by mocking `node:dns/promises` and `axios`, expanded backend test coverage to **81 passing tests across 8 suites**, and built a full-stack **Playwright E2E suite** (`e2e/tests/pulsewatch.spec.js`) verifying registration, Live SSE updates, body/POST checks, HMAC webhook delivery, incident recovery, postmortem export, SVG badges, and theme persistence in a real browser.
5. **MongoDB Atlas Wiring & GitHub Delivery:** Diagnosed and verified the MongoDB Atlas connection via `npm run test:mongo`, separated the project cleanly into top-level `frontend/` and `backend/` folders with updated Docker/CI configs, captured live UI screenshots, and published the repository to GitHub.

---

## API Reference

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api` | No | API info & endpoints |
| `GET` | `/api/health` | No | Server health & uptime |
| `GET` | `/api/status` | No | Public status page payload |
| `GET` | `/api/status/:id/badge.svg` | No | Embeddable SVG status shield |
| `GET` | `/api/events` | Yes | Authenticated SSE live event stream |
| `GET` | `/api/events/public` | No | Public SSE live event stream |
| `POST` | `/api/auth/register` | No | Register user |
| `POST` | `/api/auth/login` | No | Login user |
| `GET` | `/api/auth/me` | Yes | Current authenticated user |
| `GET` | `/api/dashboard/summary` | Yes | Dashboard KPIs |
| `GET` | `/api/services` | Yes | List user services |
| `POST` | `/api/services` | Yes | Create service & run initial check |
| `GET` | `/api/services/:id` | Yes | Get service details |
| `PUT` | `/api/services/:id` | Yes | Update or pause/resume service |
| `DELETE` | `/api/services/:id` | Yes | Delete service & cascade data |
| `POST` | `/api/services/:id/check` | Yes | Trigger immediate check |
| `GET` | `/api/services/:id/checks` | Yes | Check history (`24h`, `7d`, `30d`) |
| `GET` | `/api/services/:id/uptime` | Yes | Uptime & latency summary |
| `GET` | `/api/incidents` | Yes | List incidents (`status`, `serviceId`) |
| `GET` | `/api/incidents/:id` | Yes | Incident detail & timeline |
| `PATCH` | `/api/incidents/:id/status` | Yes | Transition incident status |
| `PATCH` | `/api/incidents/:id/assign` | Yes | Assign or unassign incident |
| `POST` | `/api/incidents/:id/notes` | Yes | Add incident timeline note |
| `GET` | `/api/channels` | Yes | List alert notification channels |
| `POST` | `/api/channels` | Yes | Create Discord/Slack/Webhook channel |
| `PATCH` | `/api/channels/:id` | Yes | Toggle or rename alert channel |
| `DELETE` | `/api/channels/:id` | Yes | Delete alert channel |
| `POST` | `/api/channels/:id/test` | Yes | Send test alert notification |

---

## Known Limitations

- Checks run in a single application process; multiple server replicas do not coordinate scheduler runs.
- Incident assignment supports any registered user rather than separate team/organization roles.
- Check history is capped at 30 days via a MongoDB TTL index.
