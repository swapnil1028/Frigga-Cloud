# PulseWatch QA Report

## Test assets

- Fixture inputs: `tests/fixtures/inputs.js`
- Data-driven Supertest suite: `server/tests/api/sample-inputs.test.js`
- REST Client: `api-tests.http`
- Postman collection: `docs/postman_collection.json`
- Postman environment: `docs/postman_environment.json`
- Curl smoke test: `scripts/smoke.sh`

## Test summary

The full Jest suite passed with 69 tests across 7 suites.

| Area | Statement coverage |
|---|---:|
| Overall | 91.4% |
| Controllers | 88.53% |
| Middleware | 92.5% |
| Services | 100% |
| Models | 100% |

## Endpoint case summary

| Endpoint | Cases tested | Passed | Failed |
|---|---:|---:|---:|
| `POST /api/auth/register` | Valid, duplicate, 4 validation cases | 6 | 0 |
| `POST /api/auth/login` | Success, wrong, unknown, injection | 4 | 0 |
| `GET /api/auth/me` | Valid, missing, tampered, expired | 4 | 0 |
| `POST /api/services` | 5 valid, 6 validation, 4 SSRF, malformed, oversized | 17 | 0 |
| `GET /api/services` | Missing token | 1 | 0 |
| `GET /api/services/:id` | Invalid ID, missing ID, cross-user | 3 | 0 |
| `PUT /api/services/:id` | Pause, cross-user | 2 | 0 |
| `DELETE /api/services/:id` | Cross-user, cascade | 2 | 0 |
| Check runner | 200, 500, 404, 204 mismatch, timeout, refused, not-found, slow | 8 | 0 |
| `GET /api/services/:id/checks` | 24h, 7d, 30d, 1y | 4 | 0 |
| `GET /api/services/:id/uptime` | 80%, empty checks | 2 | 0 |
| `GET /api/dashboard/summary` | Seeded counts | 1 | 0 |
| `GET /api/incidents` | Open filter, invalid filter, service filter | 3 | 0 |
| `PATCH /api/incidents/:id/status` | 6 transition cases | 6 | 0 |
| `POST /api/incidents/:id/notes` | Valid, empty, 501 chars | 3 | 0 |
| `PATCH /api/incidents/:id/assign` | Own user, null, invalid ID | 3 | 0 |
| `GET /api/status` | Public, active filtering, exact shape | 2 | 0 |
| `GET /api/health` | Health response | 1 | 0 |
| Robustness | Malformed JSON, oversized body, 21 login calls, no stack trace | 4 | 0 |

## Bugs found

| # | Input that exposed it | Root cause | Fix |
|---|---|---|---|
| 1 | Malformed JSON body `{"name": }` | Express `SyntaxError` reached the central handler with no syntax-error mapping | Added 400 `VALIDATION_ERROR` mapping for malformed JSON |
| 2 | Request larger than 10 KB | Express body-size errors were not normalized to the API envelope | Added 400 `VALIDATION_ERROR` mapping for `entity.too.large` and 413 errors |
| 3 | Rate-limiter suite isolation | One app instance reused the limiter state across dozens of test cases | Reset app state in each sample-input test while preserving the 21-request rate-limit test |
| 4 | Mongoose validation fixture | Synthetic validation object omitted `path` fields | Corrected the test fixture to populate real validation fields |

## Mutation check results

| Mutation | Matching test | Mutation result | Restored result |
|---|---|---|---|
| Remove active-incident duplicate guard | Duplicate incident test | Failed: received 2 incidents instead of 1 | Passed |
| Remove owner filter from `GET /api/services/:id` | Cross-user service test | Failed: received 200 instead of 404 | Passed |
| Remove incident transition guard | Resolved-to-open transition test | Failed: received 200 instead of 409 | Passed |

## Live smoke testing

Live smoke testing was not run because no real MongoDB URI or Docker/MongoDB process is available in this environment. The `scripts/smoke.sh` script is ready to run against a real server.

```bash
BASE_URL=http://localhost:5000/api ./scripts/smoke.sh
```
