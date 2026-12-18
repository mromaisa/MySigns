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
- Stored thumbnails (result cards show muted first-frame video previews from signed URLs; no separate thumbnail key/generation)
- Server-side duration check (the backend trusts the browser's value; needs ffprobe)
- Avatar upload/UI (edit/delete child profile ARE implemented via `PATCH`/`DELETE /children/{cid}` and the ManageChild form; the API accepts only a short `avatar` string on create)
- List or cancel individual pending invitations (revoking any teacher cancels all)
- Child communication board
- Router with real protected routes (screens are gated by session and role)
- HTTPS deployment; responsive and accessibility checks on real devices

## Known issues
- Pending invitation tokens are kept in localStorage across reloads/tabs until accepted (or 404 clears them); parents still need to create a new invite after it expires.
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

## Teacher suggestion status (2026-12-18)
- Added `GET /children/{cid}/suggestions/mine`: teacher-only, child-access checked, returns the teacher's own suggestions with `status`, `reviewed_at` and the sign's current meaning/context; no migration needed.
- Added `Suggestion` type and `mySuggestions()` to `frontend/src/lib.ts`, plus a "My suggestions" teacher tab (`TeacherSuggestions.tsx`) showing pending/approved/rejected entries with status text (not colour alone).
- Extended `backend/tests/test_flow.py` (pending before review, accepted after, 403 for parent, 404 after revocation) and `frontend/tests/integration.test.tsx` (teacher sees Pending then Approved).
- Verified here: `npm run build` (tsc + vite) passes; `python3 -m py_compile` passes.
- NOT run here: `python -m pytest` (no pytest/fastapi installed, no `TEST_DATABASE_URL`) and `npm run test:integration` (no throwaway Postgres; vitest 5 workers fail on Node 20 because undici needs Node 22 APIs). Run both in the documented test environment.

## Teacher child navigation (2026-12-18)
- Added optional `childNav` to `Layout.tsx`: the teacher sidebar lists accessible children as clickable tiles with the active child highlighted; selecting a child reveals two indented sub-tiles (`Search signs`, `My suggestions`). One responsive nav tree (horizontal scroll on mobile, vertical column on desktop) avoids duplicate buttons.
- `App.tsx` builds `childNav` from the teacher's children and limits the horizontal child pills to parents.
- Verified here: `npm run build` (tsc + vite) passes. `npm run test:integration` not run here (needs the throwaway Postgres/backend).

## Invitation connection codes and QR (2026-12-18)
- Backend: invitations now generate a 12-character uppercase code from an unambiguous alphabet; `/invitations/accept` normalizes case/spaces/hyphens and still accepts legacy raw tokens; no migration needed.
- Frontend: parent `Sharing.tsx` shows the grouped code, link, copy buttons, and a QR code (`qrcode.react`); new `invite.ts` parses links/codes and preserves pending invites in `localStorage` until accepted (cleared on 404).
- Teacher: added a `Connect` tab (`Connect.tsx`) accepting a link or code, plus live QR scanning (`jsQR` + `getUserMedia`) with permission/camera fallback to manual entry. On success the new child is selected automatically. Connect is a top-level nav item before the Children list; child sub-tiles are only Search signs and My suggestions.
- Extended `backend/tests/test_flow.py` (code format, hyphenated lowercase accept, reuse) and `frontend/tests/integration.test.tsx` (code connect, deep link after revoke, parser unit cases, QR render).
- Verified here: `npm run build` passes; `python3 -m py_compile` passes; QR component renders expected SVG title. NOT run here: backend pytest (no pytest/Postgres) and integration Vitest (Node 20/undici and no throwaway Postgres); live camera QR scan needs a browser/HTTPS or localhost.

## Video previews on sign cards (2026-12-18)
- `frontend/src/Signs.tsx`: replaced the first-letter placeholder with a `SignCard` component that fetches each card's signed URL from `GET /signs/{sid}/url` and renders a muted `<video preload="metadata" playsInline>` first-frame preview.
- Hover/focus starts muted playback; leave/blur pauses and resets `currentTime` to 0. URLs older than 45 s refresh before playing, and a single retry handles playback/load errors, falling back to the neutral placeholder.
- The play badge fades on hover/focus; existing card accessibility names, click-to-detail flow, and tests remain unchanged.
- Verified here: `npm run build` (tsc + vite) passes. NOT run here: `npm run test:integration` (needs throwaway Postgres and the fake Supabase/backend).

## Frontend-only hackathon demo mode (2026-12-19)
- Replaced the frontend startup flow with a no-login demo: `DemoLanding.tsx` offers Parent/Teacher entry and a visible hackathon demo notice; `App.tsx` keeps the active role in `sessionStorage` and renders `DemoDashboard.tsx`.
- Added `frontend/src/demo/`: `seed.ts` (preloaded Maya profile, 6 signs, sample suggestions), `store.ts` (localStorage-backed signs, search/filter, add/edit/delete, suggestions/review, role/reset, subscriptions), `media.ts` (IndexedDB video blobs + object URLs, runtime canvas sample clip), `types.ts`.
- Reused `Recorder.tsx`, `Signs.tsx`, `TeacherSuggestions.tsx`, `Layout.tsx` and `ui.tsx`; parent review now lives in `ReviewSuggestions.tsx`. Approved suggestions update the sign in the library; rejected ones leave it unchanged. Reset clears localStorage/sessionStorage, IndexedDB media and object URLs and returns to the landing page.
- The backend, old `Sharing.tsx`/`Connect.tsx`/`invite.ts`, and dependencies were not changed; demo mode makes no API calls. Uploaded videos are local-only previews and are not permanently stored.
- Verified: `npm run build` passes. Store workflow (add sign → teacher suggestion → approve → reject → search/category → reset) checked with a bundled Node script (media persistence mocked as no IndexedDB in Node). NOT run in a real browser here: sample clip generation, IndexedDB persistence across reload, camera/file upload UI. The pre-existing `frontend/tests/integration.test.tsx` still targets the old backend-connected App and is not applicable to demo mode; Vitest workers also fail on Node 20/undici as noted above.
