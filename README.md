# PulseWatch

PulseWatch is a full-stack uptime monitor and incident tracker for websites and APIs.

## Features

- Scheduled service checks and check-result history
- Automatic incident creation and recovery resolution
- Incident status, assignment, and timeline workflows
- 24-hour, 7-day, and 30-day uptime analytics
- Public status page with service health and active incidents
- Light and dark themes

## Tech stack

- Backend: Node.js 20, Express, Mongoose, Zod, JWT, Axios, node-cron
- Frontend: React 18, Vite, React Router, Recharts
- Database: MongoDB
- Tests: Jest, Supertest, mongodb-memory-server
- DevOps: Docker Compose, GitHub Actions

## Architecture

```mermaid
flowchart LR
  Browser -->|HTTP| Nginx
  Nginx -->|SPA| Browser
  Nginx -->|/api| Express
  Express --> MongoDB
  Express -->|HTTP checks| External[Websites and APIs]
  Scheduler -->|node-cron| Express
```

## Folder structure

```text
Frigga-Cloud/
  backend/src/{config,models,controllers,routes,middleware,validators,services,jobs,utils}
  backend/tests/
  frontend/src/{api,components,context,pages,styles,utils}
  tests/fixtures/
  docs/
  scripts/
  docker-compose.yml
  .github/workflows/ci.yml
```

## API endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | No | Register |
| POST | `/api/auth/login` | No | Login |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/services` | Yes | List services |
| POST | `/api/services` | Yes | Create service |
| GET | `/api/services/:id` | Yes | Get service |
| PUT | `/api/services/:id` | Yes | Update service |
| DELETE | `/api/services/:id` | Yes | Delete service |
| POST | `/api/services/:id/check` | Yes | Trigger manual check |
| GET | `/api/services/:id/checks` | Yes | Check history |
| GET | `/api/services/:id/uptime` | Yes | Uptime summary |
| GET | `/api/dashboard/summary` | Yes | Dashboard summary |
| GET | `/api/incidents` | Yes | List incidents |
| GET | `/api/incidents/:id` | Yes | Incident details |
| PATCH | `/api/incidents/:id/status` | Yes | Change status |
| PATCH | `/api/incidents/:id/assign` | Yes | Assign incident |
| POST | `/api/incidents/:id/notes` | Yes | Add note |
| GET | `/api/status` | No | Public status |
| GET | `/api/health` | No | Health check |

## Final endpoint contract

| Endpoint | Method | Frontend API function | Page |
|---|---|---|---|
| `/api/auth/register` | POST | `authApi.register` | Register |
| `/api/auth/login` | POST | `authApi.login` | Login |
| `/api/auth/me` | GET | `authApi.me` | Auth provider |
| `/api/services` | GET | `servicesApi.list` | Dashboard |
| `/api/services` | POST | `servicesApi.create` | Dashboard service form |
| `/api/services/:id` | GET | `servicesApi.get` | Service detail |
| `/api/services/:id` | PUT | `servicesApi.update` | Service detail/edit form |
| `/api/services/:id` | DELETE | `servicesApi.remove` | Service detail |
| `/api/services/:id/check` | POST | `servicesApi.checkNow` | Dashboard / Service detail |
| `/api/services/:id/checks` | GET | `servicesApi.checks` | Service detail |
| `/api/services/:id/uptime` | GET | `servicesApi.uptime` | Service detail |
| `/api/dashboard/summary` | GET | `dashboardApi.summary` | Dashboard |
| `/api/incidents` | GET | `incidentsApi.list` | Incidents |
| `/api/incidents/:id` | GET | `incidentsApi.get` | Incident detail |
| `/api/incidents/:id/status` | PATCH | `incidentsApi.updateStatus` | Incident detail |
| `/api/incidents/:id/assign` | PATCH | `incidentsApi.assign` | Incident detail |
| `/api/incidents/:id/notes` | POST | `incidentsApi.addNote` | Incident detail |
| `/api/status` | GET | `statusApi.get` | Public status |
| `/api/health` | GET | None; nginx/Docker health check | N/A |

No mismatches found in route path or HTTP method. Request field names match the API contract, and Axios unwraps `data.data` while preserving the normalized error envelope.

## Local setup

Requirements: Node.js 20 and MongoDB.

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

In another terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

To test the MongoDB connection before starting the server:

```bash
cd backend
npm run test:mongo
```

## Docker

```bash
docker compose up --build
```

Open `http://localhost`. The API is available at `http://localhost:5000/api`.

## Environment variables

Server:

| Variable | Description |
|---|---|
| `PORT` | Server port |
| `MONGODB_URI` | MongoDB Atlas or local MongoDB connection string |
| `MONGO_URI` | Backward-compatible fallback; `MONGODB_URI` takes precedence |
| `JWT_SECRET` | JWT signing secret, at least 32 characters |
| `CLIENT_URL` | Allowed frontend origin |
| `ALLOW_PRIVATE_URLS` | Allow local/private monitoring URLs |
| `NODE_ENV` | development, test, or production |

Client:

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL |

## Seed data

```bash
cd backend
npm run seed
```

Demo login: `demo@pulsewatch.local` / `demo1234`.

## Screenshots

<!-- Add dashboard, service detail, incidents, and status page screenshots here. -->

## Testing

```bash
cd backend
npm test
```

## Known limitations

- Checks run in a single application process; multiple server replicas do not coordinate scheduler runs.
- Incident assignment has no team membership model beyond any registered user.
- Check history is capped at 30 days by the MongoDB TTL index.
- DNS rebinding protection is not fully hardened beyond hostname and resolved-address checks.

## AI Development Experience (Code0)

| Task | What AI did | What I verified | Outcome |
|---|---|---|---|
|  |  |  |  |
