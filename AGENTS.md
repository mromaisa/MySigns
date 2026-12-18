# My Signs: agent context

## Objective and core workflow
A parent records a child's home sign and shares it privately with a teacher. Parent signs up, creates child, records sign, invites teacher; teacher accepts, searches, plays, suggests; parent approves or rejects; parent can revoke.

## Stack and architecture
React + TypeScript + Vite + Tailwind -> FastAPI (REST/JSON, modular monolith) -> Supabase Postgres + private Storage bucket `sign-videos`. Supabase Auth for sign-in.
`backend/app`: core.py (auth, permissions, storage), search.py (ranking), main.py (routes, schemas). `frontend/src`: App, Signs, Sharing, Recorder, lib.

## Confirmed decisions
- Unauthorized child access returns 404. All child checks go through `require()`.
- One search engine: OR within a feature group, AND between groups; unknown never excludes; ranked unless exact mode.
- Only a parent's approval changes a confirmed sign; old meaning/context goes to sign_versions.
- Videos are private; signed URLs last 60 s; only the hash of an invite token is stored (48 h, single use).
- Role is fixed at first profile creation. RLS is on with no policies; only the backend reads tables.
- No offline mode, AI recognition, WebSockets, second auth system or public bucket.

## Deviations from the plan
Plain SQL migrations and raw psycopg (no Alembic/ORM). JWTs are validated by calling Supabase Auth. No router library. Flatter folders than suggested.

## Database
users 1-n children (guardian_id). children n-n users via child_access (revoked_at). children 1-n signs and invitations. signs 1-1 sign_media; 1-n sign_features, sign_aliases, sign_suggestions, sign_versions. Source of truth: backend/migrations/001_schema.sql.

## Status
Features done/pending, checkpoint and known issues are in PROGRESS.md.

## Agent rules
1. Read this file and PROGRESS.md first.
2. One task at a time; keep the app runnable.
3. Never mark anything complete until it has been run and tested.
4. Every child-scoped endpoint must call `require()`. Never commit secrets or expose videos.
5. Schema changes go in a new numbered migration.
6. After each session update PROGRESS.md (implemented, tested, incomplete, next task, files changed).
