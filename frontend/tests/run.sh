#!/usr/bin/env bash
# Needs TEST_DATABASE_URL: an EMPTY, UTF-8, throwaway Postgres database (never your real one).
set -e; cd "$(dirname "$0")/.."
: "${TEST_DATABASE_URL:?set TEST_DATABASE_URL to an empty throwaway database}"
python3 -c "import psycopg,sys;psycopg.connect(sys.argv[1],autocommit=True).execute(open(sys.argv[2]).read())" "$TEST_DATABASE_URL" ../backend/migrations/001_schema.sql
python3 tests/fake_supabase.py & P1=$!
(cd ../backend && DATABASE_URL="$TEST_DATABASE_URL" SUPABASE_URL=http://127.0.0.1:9999 SUPABASE_SERVICE_KEY=x exec python3 -m uvicorn app.main:app --port 8000 --log-level warning) & P2=$!
trap 'kill $P1 $P2 2>/dev/null' EXIT
until curl -sf http://127.0.0.1:8000/openapi.json >/dev/null; do sleep 0.5; done
A=http://127.0.0.1:8000
post(){ curl -sf -X POST "$A$1" -H "Authorization: Bearer $2" -H 'Content-Type: application/json' -d "$3"; }
post /me tok-parent '{"name":"Pat","role":"parent"}' >/dev/null
post /me tok-teacher '{"name":"Tina","role":"teacher"}' >/dev/null
CID=$(post /children tok-parent '{"display_name":"Sam"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')
printf '\x1aE\xdf\xa3abc' > /tmp/clip.webm
for d in '{"meaning":"Water","category":"Food","aliases":["drink"]}' '{"meaning":"Banana","category":"Food"}'; do
  curl -sf -X POST "$A/children/$CID/signs" -H "Authorization: Bearer tok-parent" -F "data=$d" -F duration=5 -F "video=@/tmp/clip.webm;type=video/webm" >/dev/null
done
npx vitest run
