#!/usr/bin/env bash
set -u

BASE_URL="${BASE_URL:-http://localhost:5000/api}"
EMAIL="${EMAIL:-swapnil@example.com}"
PASSWORD="${PASSWORD:-Test@1234}"

pass() { printf 'PASS: %s\n' "$1"; }
fail() { printf 'FAIL: %s\n' "$1"; exit 1; }

response="$(curl -sS -w '\n%{http_code}' -X POST "$BASE_URL/auth/register" -H 'Content-Type: application/json' -d "{\"name\":\"Swapnil Koli\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")"
status="${response##*$'\n'}"
body="${response%$'\n'*}"
if [ "$status" = "201" ]; then pass "register"; else
  response="$(curl -sS -w '\n%{http_code}' -X POST "$BASE_URL/auth/login" -H 'Content-Type: application/json' -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")"
  status="${response##*$'\n'}"
  body="${response%$'\n'*}"
  [ "$status" = "200" ] || fail "register or login"
  pass "login existing user"
fi
if [ -z "${body:-}" ]; then fail "authentication response"; fi

login_response="$(curl -sS -X POST "$BASE_URL/auth/login" -H 'Content-Type: application/json' -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")"
token="$(printf '%s' "$login_response" | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["token"])' 2>/dev/null)" || fail "extract login token"
[ -n "$token" ] || fail "login token"

health="$(curl -sS -w '\n%{http_code}' "$BASE_URL/health")"
health_status="${health##*$'\n'}"
[ "$health_status" = "200" ] || fail "health"
pass "health"

create="$(curl -sS -w '\n%{http_code}' -X POST "$BASE_URL/services" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d '{"name":"Always 500","url":"https://httpstat.us/500","intervalMinutes":1}')"
create_status="${create##*$'\n'}"
create_body="${create%$'\n'*}"
[ "$create_status" = "201" ] || fail "create failing service"
service_id="$(printf '%s' "$create_body" | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["id"])')" || fail "extract service id"
pass "create failing service"

printf 'Waiting up to 75 seconds for scheduled second failure...\n'
incident_found=false
for _ in $(seq 1 15); do
  incidents="$(curl -sS -H "Authorization: Bearer $token" "$BASE_URL/incidents?status=open")"
  found="$(printf '%s' "$incidents" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(any(i.get(\"service\",{}).get(\"name\") == \"Always 500\" for i in d.get(\"data\",[])))' 2>/dev/null || true)"
  if [ "$found" = "True" ]; then incident_found=true; break; fi
  sleep 5
done
[ "$incident_found" = true ] || fail "incident creation"
pass "incident creation"

incident_id="$(curl -sS -H "Authorization: Bearer $token" "$BASE_URL/incidents?status=open" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(next(i[\"id\"] for i in d[\"data\"] if i[\"title\"] == \"Always 500 is down\"))')" || fail "extract incident id"

status_change="$(curl -sS -w '\n%{http_code}' -X PATCH "$BASE_URL/incidents/$incident_id/status" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d '{"status":"investigating"}')"
status_code="${status_change##*$'\n'}"
[ "$status_code" = "200" ] || fail "change incident status"
pass "change incident status"

public_status="$(curl -sS -w '\n%{http_code}' "$BASE_URL/status")"
public_status_code="${public_status##*$'\n'}"
[ "$public_status_code" = "200" ] || fail "public status"
pass "public status"
