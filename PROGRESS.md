# Progress (2026-12-17)

## Checkpoint
Code for checkpoints 1-5 is written. Checkpoint 6 (stabilize and deploy) has not started.

## Implemented
Auth and roles, child creation, record/choose/preview/retake, private upload with progress and retry, sign edit/retire/delete, three search modes, invitations, revocation, suggestions with review and version snapshots.

## Tested
- One backend workflow test on local Postgres passed, with Supabase Auth and Storage FAKED: 401, cross-parent and uninvited 404, token reuse, alias search, approval, revocation, delete.
- `npm run build` (includes type check) passed, Real Supabase (auth, storage, signed URLs), the UI in a browser, camera on phones.

## NOT tested
expired and wrong-email invites, OR/AND filter cases.

## Incomplete
- Video thumbnails (result cards are text only)
- Server-side duration check (the backend trusts the browser's value; needs ffprobe)
- Avatar upload/UI (edit/delete child profile ARE implemented via `PATCH`/`DELETE /children/{cid}` and the ManageChild form; the API accepts only a short `avatar` string on create)
- List or cancel individual pending invitations (revoking any teacher cancels all)
- Child communication board
- Router with real protected routes (screens are gated by session and role)
- HTTPS deployment; responsive and accessibility checks on real devices

## Known issues
- If email confirmation opens a new tab, the teacher must open the invite link again.
- An already issued video URL stays valid for up to 60 s after revocation.
- After accepting a suggestion, refresh to update the parent's dictionary list.
- The upload size limit is checked after the server receives the file; set a proxy limit when deploying.

## Exact next task
Create the Supabase project, run both migrations, fill both .env files, and run the full workflow in a browser with a parent and a teacher account. Fix what breaks.

## Files created
Everything in this release: backend/, frontend/, AGENTS.md, PROGRESS.md, README.md, .gitignore.

## Documentation update (2026-12-18)
- `AGENTS.md` rewritten from a high-level summary into a full repo reference: folder tree, database models, API endpoints, frontend state/auth, conventions, and an incomplete/missing analysis against `mvp_handoff.md`.
- Corrected the stale "Edit/delete child profile" item in the Incomplete list above (both endpoints and UI exist).
