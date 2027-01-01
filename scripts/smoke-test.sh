#!/usr/bin/env bash
# Live test: APP_URL=https://... bash scripts/smoke-test.sh. Only reads, changes nothing.
set -u
: "${APP_URL:?APP_URL is not set}"
URL="${APP_URL%/}"; failed=0
check() { if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "FAIL  $1: expected $2, got $3"; failed=1; fi; }
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 40 --retry 2 "$@"; }

for page in / /explore /login /register /forgot-password /certificates/verify /legal/{terms,privacy,cookies,security,providers,accessibility,rules}; do
  check "page $page" 200 "$(code "$URL$page")"
done
check "the database answers" operational "$(curl -s --max-time 40 --retry 2 "$URL/api/health" | grep -o operational)"
for page in /home /admin /organizer; do check "$page needs a sign-in" 307 "$(code "$URL$page")"; done
check "timed jobs need their secret" 401 "$(code "$URL/api/cron/lifecycle")"
check "a wrong password is refused" 401 "$(code -X POST "$URL/api/auth/sign-in/email" -H "Origin: $URL" -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password"}')"
check "legal pages are filled in" 0 "$(curl -s --max-time 40 "$URL/legal/terms" | grep -c '<mark')"
headers=$(curl -s -D - -o /dev/null --max-time 40 "$URL/" | tr -d '\r')
for h in content-security-policy strict-transport-security x-content-type-options x-frame-options; do
  check "header $h" yes "$(echo "$headers" | grep -qi "^$h:" && echo yes || echo no)"
done
exit $failed
