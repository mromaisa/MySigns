# My Signs — agent reference

## Objective
A parent records a child's home sign and shares it privately with a teacher. Flow: sign up → create child → record sign → invite teacher → teacher accepts, searches, plays, suggests → parent approves/rejects → parent can revoke. Preserve the child's existing communication; no AI recognition or PSL translation.

## Stack
React 19 + TypeScript (strict) + Vite + Tailwind v4 → FastAPI (REST/JSON, flat modular monolith) → Supabase Postgres + private Storage bucket `sign-videos`. One auth system: Supabase Auth. RLS is enabled with no policies, so the browser's anon key cannot read tables; only the backend (service key) does. No ORM, no Alembic, no router library, no WebSockets, no offline mode.

## Folder tree
```
backend/
  app/main.py          all FastAPI routes + Pydantic request schemas
  app/core.py          env/db(), auth_user(), child_role()/require(), storage()
  app/search.py        rank(): OR within a feature group, AND between groups
  app/__init__.py
  migrations/001_schema.sql   schema, triggers, RLS (source of truth)
  migrations/002_storage.sql  private `sign-videos` bucket
  tests/test_flow.py   pytest workflow test (Supabase Auth/Storage faked)
  requirements.txt     fastapi, uvicorn, psycopg[binary], httpx, python-multipart, pytest
  .env.example         DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_KEY, CORS_ORIGINS
frontend/
  src/App.tsx          auth, profile setup, Home, Dashboard, child CRUD, tabs
  src/Layout.tsx       responsive sidebar (mobile bottom nav) + header
  src/Signs.tsx        dictionary, 3 search modes, add/edit/detail/delete, player
  src/Recorder.tsx     getUserMedia + MediaRecorder, preview/retake, file picker
  src/Sharing.tsx      invite code/link/QR, access list/revoke, suggestion review
  src/Connect.tsx      teacher Connect tab: link/code entry + QR camera scan (jsQR)
  src/invite.ts        invite parsing/formatting and pending-invite storage
  src/TeacherSuggestions.tsx  teacher's own suggestions with status (My suggestions tab)
  src/lib.ts           Supabase client, api()/upload(), FEATURES, shared types
  src/ui.tsx           Button, Alert, Badge, Field, Empty, Loading, Logo, Avatar, cx
  src/main.tsx         reads #invite=<token> into localStorage, mounts App
  src/index.css        Tailwind theme tokens and component classes
  tests/integration.test.tsx  Vitest + jsdom, Supabase mocked, real backend
  tests/fake_supabase.py       fake Auth/Storage on :9999 (tests only)
  tests/run.sh         throws-away DB + fake Supabase + uvicorn + vitest
  package.json, vite.config.ts, tsconfig.json, index.html, .env.example
root/ mvp_handoff.md, PROGRESS.md, README.md, .gitignore
```
Setup: run both migrations in Supabase SQL editor, copy each `.env.example` to `.env`, `pip install -r requirements.txt`, `uvicorn app.main:app --reload --env-file .env`; frontend `npm install`, `npm run dev`. Tests need `TEST_DATABASE_URL` (empty throwaway DB); `npm run build`, `npm run test:integration`, `python -m pytest`.

## Database models (`backend/migrations/001_schema.sql`)
- `users(id→auth.users, name, email unique, role parent|teacher, created_at)`. Role fixed at first profile creation (`on conflict do nothing`).
- `children(id, guardian_id→users, display_name, avatar, created_at, deleted_at)`.
- `child_access(id, child_id, user_id, created_at, revoked_at)` — partial unique index on `(child_id,user_id) where revoked_at is null`; revoked teachers can be re-invited.
- `signs(id, child_id, meaning, category, context, status active|retired, version, created_at, updated_at, deleted_at)`; trigger `set_updated_at`.
- `sign_media(sign_id PK/FK, storage_key, mime, size, duration, created_at)` — 1:1; **no thumbnail key**.
- `sign_features(sign_id, grp, value, created_at)` PK `(sign_id,grp,value)`; groups `body, hand, movement, orientation`.
- `sign_aliases(sign_id, alias, created_at)` PK `(sign_id,alias)`.
- `invitations(id, child_id, token_hash unique, email, permission default view_suggest, expires_at, accepted_at, created_at)` — only SHA-256 hash stored, 48 h expiry, single use.
- `sign_suggestions(id, sign_id, teacher_id, meaning, context, note, status pending|accepted|rejected, created_at, reviewed_at)`.
- `sign_versions(id, sign_id, version, meaning, context, created_at)` unique `(sign_id,version)` — snapshots old meaning/context before an approved change.
- All tables RLS-enabled with no policies; private bucket `sign-videos` (`002_storage.sql`).

## API endpoints (`backend/app/main.py`)
Auth: every request resolves `auth_user()` (Bearer JWT validated via `GET /auth/v1/user`); `me` requires a profile row (else 403). All child/sign access goes through `require(c, uid, cid, guardian=False)`; unauthorized or missing child → 404.

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/me` | read/create profile (name, role) |
| GET, POST | `/children` | list own + shared children; parent creates |
| PATCH, DELETE | `/children/{cid}` | guardian rename/soft-delete (revokes access + invitations) |
| GET | `/children/{cid}/signs` | list/search: `q`, `category`, `exact`, `body/hand/movement/orientation` |
| POST | `/children/{cid}/signs` | guardian; multipart `data` (JSON), `duration`, `video` |
| PATCH, DELETE | `/signs/{sid}` | guardian edit / delete (deletes storage object) |
| GET | `/signs/{sid}/url` | authorized playback URL, signed for 60 s |
| POST | `/children/{cid}/invitations` | guardian; returns 12-char uppercase code (only hash persisted) |
| POST | `/invitations/accept` | teacher; code/token in body (hyphens/spaces/case normalized; legacy tokens accepted), single use, optional email lock |
| GET | `/children/{cid}/access` | guardian; active users |
| DELETE | `/children/{cid}/access/{uid}` | guardian revoke; also expires pending invitations |
| POST | `/signs/{sid}/suggestions` | teacher; separate suggestion record |
| GET | `/children/{cid}/suggestions` | guardian; pending suggestions |
| GET | `/children/{cid}/suggestions/mine` | teacher; own suggestions for child with status (pending/accepted/rejected) |
| POST | `/suggestions/{gid}/review` | guardian; `accept` bool + edited meaning/context |

Upload rules: WebM/MP4 magic bytes, ≤25 MB, duration 1–20 s; key `{cid}/{uuid}.{ext}`. Storage failures roll back the DB insert/delete.

## Frontend routes, state, auth
No router library. `App.tsx` gates on `onAuthStateChange` → `uid`; `GET /me` → profile (403 → role/name form) → `Home` with tab state: parent `dashboard|children|dictionary|share|review`, teacher `dictionary|my-suggestions|connect`. Children selected by in-memory `selected` id; "Add sign" uses `addSignal` counter, dictionary refresh uses `dictVersion` counter. `main.tsx` captures `#invite=<token>` into `localStorage` (via `invite.ts`); `Home` consumes and POSTs `/invitations/accept` once on mount, keeping the pending token until success (404 clears it). Parents create an invitation and see a code, link, and QR code (`qrcode.react`) in `Sharing.tsx`; teachers use the top-level `Connect` tab (before the children list) to paste a link/code or scan the QR with the camera (`jsQR` + `getUserMedia`, with manual entry as fallback). `lib.ts`: Supabase client, `token()` from `getSession()`, `api()` (JSON + Bearer, throws with `detail`/`status`), `upload()` (XHR with progress), `mySuggestions()` (teacher's own suggestions), `FEATURES` vocabulary, `Sign`/`Child`/`User`/`Suggestion` types. UI states: Loading, Alert (error/success/info), Empty, Badge, upload progress; playback speed 0.5×/1×, no autoplay.

## Conventions
- Backend is intentionally flat: routes, dependencies and request schemas in `main.py`; helpers in `core.py`; ranking in `search.py`. Use `db()` context manager (psycopg `dict_row`), not an ORM.
- Authorization belongs in `require()`/`child_role()`; hiding a button is not security. Never expose videos or commit secrets (service key backend-only; only hash of invite token stored).
- Schema changes go in a new numbered migration. Soft-delete (`deleted_at`) children, `status='retired'` signs, `sign_versions` snapshots; invitations expire 48 h, access revocation is `revoked_at`.
- Search: OR within a feature group, AND between groups; `unknown` never excludes; ranked unless `exact=true`; recency is the tie-breaker.
- Frontend: functional components, strict TS, Tailwind utilities + `cx`, shared primitives in `ui.tsx`, ARIA labels/roles for tests, no comments in code.
- One task at a time; keep the app runnable; never mark anything complete until run and tested; update `PROGRESS.md` after each session.

## Incomplete / missing vs `mvp_handoff.md`
Must-haves not delivered:
- **Child communication board** (Module 7) — no screen/component at all.
- **Thumbnails / visual browsing** — result cards show a muted first-frame video preview from a short-lived signed URL; `sign_media` has no thumbnail key and there is no separate thumbnail generation.
- **In-app notifications** (Module 6) — no `notifications` table, no `GET /notifications` or `POST /notifications/{id}/read`; only a pending-suggestion badge in the parent UI; no records for sign added, suggestion, review, invite accepted, or revocation.
- **Access/permission audit log** (§11.11) — permission changes are not logged.

Partial:
- Child profile lacks `preferred_language`, `updated_at`, and avatar upload/UI (API accepts only a short `avatar` string on create).
- Sign fields lack `created_by` and `parent_notes`; no server-side compression; camera flow has no lighting/framing tips.
- `invitations.permission` is stored but never enforced (all grants are effectively `view_suggest`); no caregiver/view-only role (`users.role` allows only parent|teacher).
- No way to list or cancel individual pending invitations; revoking any teacher expires all pending invitations for the child.

API outline deviations (§10): no `GET /children/{child_id}` or `GET /invitations/{token}`; accept is `POST /invitations/accept` (token in body); review is `POST /suggestions/{gid}/review` (not `/accept` + `/reject`); sign PATCH/DELETE/URL are not nested under `/children/{cid}`; upload is merged into sign creation (no separate `/media`); search is `GET /children/{cid}/signs?...` rather than `/search`; no pagination; responses are raw rows, not dedicated DTOs.

Search: ranking runs in Python over lowercased strings (not DB `ILIKE`/FTS); no indexes on filtered columns.

Testing / deployment gaps (see `PROGRESS.md`): real Supabase auth, Storage and signed URLs; browser UI; phone camera / live QR scanning; expired and wrong-email invites; OR/AND filter cases — all untested. HTTPS deploy / checkpoint 6 (full demo on deployed devices) not started; QR camera scanning needs HTTPS or localhost. Known issues: an issued video URL stays valid up to 60 s after revocation; refresh needed after approving a suggestion; upload size limit is enforced only after the server receives the file (set a proxy limit at deploy).
