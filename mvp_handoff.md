# My Signs --- Hackathon MVP Handoff

**Purpose:** Build-ready product and engineering specification for AI
coding agents or a small hackathon team.\
**Event:** Hack4Service --- Accessibility

## 1. Product definition

**My Signs** is a private, child-specific communication dictionary.
Parents record the gestures their child uses at home, securely share
those signs with teachers and caregivers, and help authorized people
find and understand unfamiliar gestures.

### Problem

A child may use family-specific gestures that parents understand but
teachers or caregivers do not. The meaning is often passed verbally or
through individual videos and messages. My Signs creates one shared,
searchable dictionary for each child.

### Product principles

1.  Preserve the child's existing communication; do not claim to
    translate or replace it with Pakistan Sign Language (PSL) or another
    standardized sign language.
2.  Parents/guardians confirm the meaning of a home sign.
3.  Teacher suggestions never overwrite parent-confirmed information
    without approval.
4.  Make the experience visual-first, simple, mobile-friendly, and
    usable by people with limited technical confidence.
5.  Keep child profiles and videos private by default.
6.  Prefer reliable structured search over experimental AI recognition.
7.  Collect only the information necessary for the communication
    purpose.

### Users

  -----------------------------------------------------------------------
  Role                    Primary purpose         Permissions
  ----------------------- ----------------------- -----------------------
  Parent/guardian         Document and manage     Create child profile,
                          signs                   add/edit/delete signs,
                                                  invite users, approve
                                                  suggestions, revoke
                                                  access

  Teacher                 Understand and find     View assigned
                          signs                   dictionaries, search,
                                                  play videos, suggest
                                                  clarifications

  Caregiver               Understand signs        View assigned
                                                  dictionaries

  Child                   Participate in          Browse a simplified
                          communication           visual board
  -----------------------------------------------------------------------

For the MVP, the child interface can be a visual communication board; a
separate child account is not necessary.

## 2. MVP scope

### Must-have

-   Parent and teacher authentication.
-   Parent creates a child profile.
-   Parent records a short sign video and adds meaning/category.
-   Optional structured gesture metadata.
-   Private storage of videos and thumbnails.
-   Child-specific dictionary.
-   Secure invitation link; QR code if time permits.
-   Teacher accepts invitation and accesses only that child's
    dictionary.
-   Search by meaning, category, and visible gesture features.
-   Video result cards and playback.
-   Teacher can suggest a clarification.
-   Parent can accept/reject suggestions.
-   Parent can revoke teacher access.
-   Responsive parent and teacher interfaces.
-   Simplified child-facing visual board.
-   Clear loading, error, upload, and empty states.

### Stretch goals

-   QR invitations.
-   In-app notifications.
-   Offline viewing of downloaded signs.
-   Pending upload queue for offline recordings.
-   Sign version history and access audit log.
-   Urdu and English interface labels.

### Out of scope

Do not build AI gesture recognition, automatic home-sign-to-PSL
translation, a custom computer-vision model, public child profiles,
Bluetooth synchronization, separate native iOS/Android apps, or complex
school administration features. These are not required to prove the MVP.

## 3. End-to-end application flow

### A. Initial setup

1.  Parent signs up/signs in.
2.  Parent creates a child profile.
3.  Parent opens the child's private dictionary.
4.  Parent records and saves the first sign.
5.  Parent invites a teacher using a link.
6.  Teacher authenticates and accepts the invitation.
7.  Teacher sees the connected child dictionary.
8.  Teacher searches for and plays signs when needed.

### B. Add a sign

1.  Parent selects **Add a sign**.
2.  Enters the intended meaning, e.g. "I am hungry".
3.  Selects a category, e.g. Food or Needs.
4.  App opens a guided camera screen.
5.  Parent records a short video (target 5--15 seconds).
6.  Parent previews, replays, or retakes it.
7.  Parent optionally adds context, e.g. "Used when asking for food".
8.  Parent optionally selects gesture features:
    -   Body area: hands, face, head, upper body, whole body.
    -   Hand shape: open hand, closed fist, pointing, pinching, spread
        fingers, other/unknown.
    -   Movement: stationary, up/down, sideways, circular,
        forward/backward, repeated, other/unknown.
    -   Orientation: palm inward/outward, upward/downward,
        other/unknown.
9.  Parent saves.
10. Backend stores metadata and a private media reference.
11. Sign appears in the child's dictionary and is available to
    authorized users.

Gesture features must be optional. Do not block saving if the parent is
unsure.

### C. Share dictionary

1.  Parent opens **Share access**.
2.  Enters teacher email or generates an invitation link.
3.  Chooses permission: **Can view and suggest**.
4.  Backend creates an unguessable, expiring invitation token.
5.  Parent shares the link; QR code may encode the same invitation URL.
6.  Teacher opens link and authenticates.
7.  Backend validates the token and creates a child-access relationship.
8.  Teacher sees the child in connected profiles.
9.  Parent can revoke access later.

The QR code must contain only an invitation URL/token---not a video,
child details, or permanent public dictionary URL.

### D. Teacher search

The teacher opens a child's profile and chooses:

-   **Find by meaning** --- search a known word or phrase.
-   **Find an unfamiliar gesture** --- filter by visible physical
    features.
-   **Browse categories** --- Food, Needs, Emotions, People, Activities,
    Health, Other.

Meaning search checks primary meaning and aliases. Feature search
narrows results using the child's dictionary only. The teacher opens a
result to view the video and parent-provided context.

For feature filters, use OR logic among multiple values within one
feature group and AND logic between groups. Example:
`(open hand OR pointing) AND hands AND circular movement`. Unknown
features should be skipped, not treated as negative matches.

A physical-feature match is only a shortlist, not a confirmed meaning.
The teacher must inspect the recording and context.

### E. Teacher suggestion

1.  Teacher opens a sign and selects **Suggest an update**.
2.  Enters a clarification or correction.
3.  Backend stores a separate suggestion.
4.  Parent sees a pending suggestion.
5.  Parent accepts, rejects, or edits it.
6.  If accepted, update the sign and retain a version/history record.

Teacher suggestions must never silently overwrite the parent's original
meaning.

### F. Offline (stretch goal)

-   Allow users to download a child's dictionary while online.
-   Cache metadata and selected videos locally.
-   Previously downloaded signs remain viewable offline.
-   If offline recording is implemented, save it in a pending queue and
    show sync status.
-   Provide a manual **Sync now** action.
-   Prioritize offline viewing before attempting offline recording and
    conflict resolution.

## 4. Module requirements

### Module 1 --- Authentication and roles

-   Sign up/sign in and protected routes.
-   Parent and teacher roles.
-   Parent owns child profiles.
-   Teacher access exists only after an accepted invitation.
-   Caregiver can have view-only access.
-   Authorization must be enforced by the backend on every relevant
    endpoint, not merely by hiding frontend pages.

**Acceptance tests:** unauthenticated users cannot access protected
data; teachers cannot guess child IDs; parents see only their children;
revoked users lose subsequent API and media access.

### Module 2 --- Child profile

Minimal fields: - UUID. - Display name/nickname. - Optional avatar. -
Guardian/owner user ID. - Preferred display language. - Created/updated
timestamps. - Deleted/active status.

Do not collect date of birth, address, diagnosis, school, or other
sensitive details unless genuinely necessary.

**Acceptance tests:** parent can create/update a profile; profile is
private by default; only its guardian can manage it.

### Module 3 --- Sign recording and management

**Recommended method:** short video as the primary media type. It
preserves movement, direction, repetition, and facial/body context
better than a single photo.

Camera screen: - Preview. - Start/stop recording. - Short duration
guidance (5--15 seconds). - Lighting/framing tips. - Replay/retake. -
Upload progress. - Clear permission-denied and camera-unavailable
states.

Sign fields:

  Field                                         Required?
  --------------------------------------------- --------------------------
  Child ID                                      Yes, assigned by backend
  Primary meaning                               Yes
  Category                                      Yes
  Video                                         Yes
  Context/usage example                         Optional
  Alternative meanings/aliases                  Optional
  Body area                                     Optional
  Hand shape                                    Optional
  Movement                                      Optional
  Orientation                                   Optional
  Parent notes                                  Optional
  Created by, timestamps, version, media keys   System-generated

Suggested categories: Food and drink; Needs and requests; Emotions;
People and family; Activities and play; Health and discomfort; Places
and objects; Other.

Media handling: - Store videos in private object storage, not PostgreSQL
rows. - Store object keys and metadata in PostgreSQL. - Generate a
thumbnail. - Generate short-lived signed playback URLs only after
authorization. - Validate file type and size server-side. - Compress
where practical while retaining enough visual detail. - Do not
automatically crop out the child's face or hands.

**Acceptance tests:** parent can record, preview, retake, save, edit,
replace, and delete a sign; invalid/oversized files are rejected;
unauthorized users cannot retrieve media.

### Module 4 --- Sharing and access control

Recommended design: centralized child dictionary plus explicit
child-to-user access records.

  Capability                 Parent         Teacher   Caregiver
  ------------------------ -------- --------------- -----------
  View/search/play signs        Yes             Yes         Yes
  Add/edit signs                Yes   No by default          No
  Suggest changes               Yes             Yes    Optional
  Approve suggestions           Yes              No          No
  Invite users                  Yes              No          No
  Revoke access                 Yes              No          No
  Delete child profile          Yes              No          No

Invitation requirements: - Random, unguessable token. - Store token hash
where feasible. - Expiration and revocation. - Single-use or limited-use
behavior. - Permission validated by backend. - Recipient authenticates
before access is granted. - No child details in the invitation URL.

**Acceptance tests:** invitation can be created and accepted;
expired/revoked/reused tokens fail; teacher sees only invited child;
parent can revoke access.

### Module 5 --- Search

Search modes: 1. Text search by meaning. 2. Category browsing. 3.
Gesture-feature filtering. 4. Visual browsing using thumbnails.

Result card: - Thumbnail. - Primary meaning. - Category. - Short
context. - Play control. - Alternative-meaning indicator if relevant.

Ranking: 1. Exact primary meaning. 2. Exact alias. 3. Partial text
match. 4. Number of matching physical features. 5. Optional recency as
tie-breaker.

Implementation: - Check access and filter by `child_id` first. -
Normalize case and whitespace. - Search primary meaning and aliases. -
Use PostgreSQL full-text search or `ILIKE` for the MVP. - Index
frequently filtered fields. - Load video only when a result is opened. -
Return only fields needed for result cards.

**Acceptance tests:** no cross-child results; meaning and alias search
work; category and combined filters work; filters can be cleared; empty
states suggest broadening the search.

### Module 6 --- Suggestions and notifications

Start with in-app notifications and pending-suggestion indicators.

Events: - New sign added. - Teacher suggestion submitted. - Parent
accepts/rejects suggestion. - Invitation accepted. - Access revoked.

**Acceptance tests:** parent can see pending suggestions; teacher sees
updated dictionary after refresh or synchronization; notifications do
not expose child details to unauthorized users.

### Module 7 --- Child communication board

Purpose: let the child participate by selecting familiar visual signs or
meanings. This does not replace natural communication.

UI: - Large visual cards. - Familiar photos/illustrations. - Minimal
text. - Few categories. - Simple back/home navigation. - Large replay
control. - No advertisements or distracting menus.

MVP behavior: child selects a card to play the corresponding sign video
and show the meaning to a communication partner. Parent can choose
familiar images where practical.

## 5. UI/UX requirements

### Overall design

Aim for calm, trustworthy, accessible, visual-first design---not a
complex school administration dashboard.

-   Mobile-first responsive layout.
-   Clear typography and high contrast.
-   Aim for 44 × 44 CSS-pixel touch targets.
-   Icons paired with text.
-   Consistent navigation.
-   Short forms and progressive disclosure.
-   Clear loading, success, error, offline, and upload states.
-   No autoplay or unnecessary animations.
-   No ads.
-   Do not use color alone to convey status.
-   Support Urdu and English labels if time permits; keep future
    right-to-left support in mind.

### Parent dashboard

Primary goal: record and manage signs quickly.

Header: My Signs, child selector, account/settings.

Main content: - Child profile card. - Prominent **Add a sign** button. -
Number of signs. - Recently added signs. - Pending suggestions. -
**Share access** action.

Navigation: Home \| My Signs \| Add Sign \| Share \| Settings.

### Teacher dashboard

Primary goal: find and understand a gesture quickly.

Show: - Connected child selector. - Search field. - **Find by
meaning**. - **Find unfamiliar gesture**. - **Browse categories**. -
Recently viewed/added signs. - Pending updates indicator.

### Search UI

Use progressive disclosure. First show the three search modes. Only show
physical-feature filters after the teacher chooses unfamiliar-gesture
search. Use visual choices with labels, "Not sure", and optional fields.
Do not present a dense technical form.

### Sign detail screen

Show a large video player, meaning, category, parent-provided context,
alternative meanings, relevant physical features, last-updated date, and
teacher **Suggest an update** action. Provide replay and optional slower
playback. Do not autoplay.

### Child interface

Use large familiar visual tiles, minimal reading, few choices per
screen, simple navigation, easy replay, and parent-customizable images.

## 6. Platform recommendation

**Build a responsive, mobile-first Progressive Web App (PWA).**

Why: - Parents are likely to record using phones. - Teachers may use
phones or laptops. - One frontend codebase supports both. - No app-store
installation is required for the demo. - Service workers can cache
application resources. - IndexedDB can store local metadata and
downloaded media. - Browser camera APIs support recording in compatible
secure contexts.

Important limitations: - Camera access requires HTTPS or localhost. -
Browser media recording and background sync vary by browser/OS. -
Background synchronization is not guaranteed to run immediately. -
Provide a visible manual retry/Sync now control. - Test the actual
Android browsers and devices used in the demo.

Do not build separate native Android and iOS applications for the
hackathon.

## 7. Recommended technology stack

  -----------------------------------------------------------------------
  Layer                   Technology              Purpose
  ----------------------- ----------------------- -----------------------
  Frontend                React + TypeScript      Role-specific
                                                  responsive interfaces

  Styling                 Tailwind CSS            Fast UI development

  Build                   Vite                    Lightweight frontend
                                                  tooling

  PWA                     Vite PWA plugin /       Installability and
                          Workbox                 caching

  Backend                 FastAPI                 Typed REST APIs

  Database                PostgreSQL              Ownership, access,
                                                  metadata, search

  ORM                     SQLAlchemy              Database access

  Migrations              Alembic                 Schema versioning

  Video storage           Supabase Storage or     Private video and
                          private S3-compatible   thumbnails
                          storage                 

  Authentication          Supabase Auth OR one    User authentication
                          FastAPI auth            
                          implementation          

  Local storage           IndexedDB               Offline metadata/media
                                                  queue

  Updates                 REST + polling          Dictionary updates
                          initially; WebSockets   
                          optional                

  QR                      Standard QR library     Invitation QR code

  Deployment              Vercel/Netlify +        Demo deployment
                          Render/Fly.io or        
                          equivalent + managed    
                          PostgreSQL/storage      
  -----------------------------------------------------------------------

Choose one authentication approach. Do not implement two competing auth
systems.

**Simplest hackathon setup:** React/Vite/Tailwind, FastAPI, PostgreSQL,
Supabase Storage, one auth provider, REST APIs, and polling/manual
refresh. Add WebSockets and offline features only after the core flow
works.


## 9. Suggested database model

### users

`id`, `name`, `email`, `role`, `created_at`

### children

`id`, `display_name`, `avatar_key`, `guardian_id`, `preferred_language`,
`created_at`, `updated_at`, `deleted_at`

### child_access

`id`, `child_id`, `user_id`, `permission`, `granted_by`, `created_at`,
`revoked_at`

Unique active relationship per child/user.

### signs

`id`, `child_id`, `primary_meaning`, `category`, `context`,
`created_by`, `status`, `version`, `created_at`, `updated_at`,
`deleted_at`

### sign_media

`id`, `sign_id`, `storage_key`, `thumbnail_key`, `mime_type`,
`file_size`, `duration_seconds`, `created_at`

### sign_features

`id`, `sign_id`, `body_area`, `hand_shape`, `movement`, `orientation`

### sign_aliases

`id`, `sign_id`, `alias`

### invitations

`id`, `child_id`, `invited_email`, `token_hash`, `permission`,
`expires_at`, `accepted_at`, `revoked_at`, `created_by`

### sign_suggestions

`id`, `sign_id`, `suggested_by`, `suggested_meaning`,
`suggested_context`, `note`, `status`, `reviewed_by`, `reviewed_at`,
`created_at`

### notifications

`id`, `user_id`, `type`, `related_child_id`, `related_sign_id`,
`read_at`, `created_at`

The schema may be simplified, but preserve child ownership and
access-control relationships.

## 10. API outline

Use REST first.

### Children

-   `POST /children`
-   `GET /children`
-   `GET /children/{child_id}`
-   `PATCH /children/{child_id}`
-   `DELETE /children/{child_id}`

### Signs

-   `POST /children/{child_id}/signs`
-   `GET /children/{child_id}/signs`
-   `GET /children/{child_id}/signs/{sign_id}`
-   `PATCH /children/{child_id}/signs/{sign_id}`
-   `DELETE /children/{child_id}/signs/{sign_id}`
-   `POST /children/{child_id}/signs/{sign_id}/media`
-   `GET /children/{child_id}/signs/{sign_id}/media-url`

### Search

-   `GET /children/{child_id}/signs/search?q=water`
-   `GET /children/{child_id}/signs/search?category=food`
-   `GET /children/{child_id}/signs/search?body_area=hands&hand_shape=open&movement=circular`

### Sharing

-   `POST /children/{child_id}/invitations`
-   `GET /invitations/{token}`
-   `POST /invitations/{token}/accept`
-   `DELETE /children/{child_id}/access/{user_id}`
-   `GET /children/{child_id}/access`

### Suggestions

-   `POST /signs/{sign_id}/suggestions`
-   `GET /children/{child_id}/suggestions`
-   `POST /suggestions/{suggestion_id}/accept`
-   `POST /suggestions/{suggestion_id}/reject`

### Notifications

-   `GET /notifications`
-   `POST /notifications/{notification_id}/read`

Validate authorization before returning child/sign data or generating a
media URL. Use consistent response schemas, pagination, and meaningful
HTTP errors.

## 11. Privacy and child safety

1.  Child profiles are private by default.
2.  Obtain appropriate guardian consent before recording/uploading.
3.  Explain recording in an age-appropriate way and respect the child's
    willingness where possible.
4.  Enforce role-based access on every backend endpoint.
5.  Keep video storage private.
6.  Generate short-lived signed URLs only after authorization.
7.  Use expiring and revocable invitations.
8.  Do not put child details in URLs or QR codes.
9.  Allow guardian-controlled access revocation and deletion.
10. Avoid unnecessary personal or medical information.
11. Log important sharing and permission changes.
12. Use HTTPS in deployment.
13. Use fictional or appropriately consented demonstration recordings.

Do not claim legal compliance without a proper review.

## 12. Evaluation plan

### Functional tests

  Scenario                           Expected outcome
  ---------------------------------- ---------------------------------------
  Parent creates child               Private profile created
  Parent records sign                Video and metadata saved
  Parent invites teacher             Secure invitation generated
  Teacher accepts                    Only invited child becomes accessible
  Teacher searches meaning           Correct sign appears
  Teacher filters gesture features   Results narrow appropriately
  Teacher plays result               Correct video/context shown
  Teacher suggests update            Original remains unchanged
  Parent accepts suggestion          Approved update saved
  Parent revokes access              Teacher loses access
  Unauthorized user requests video   Request denied

### Proposed demo targets

These are initial targets to test, not guaranteed benchmarks.

  Metric                                                   Target
  ------------------------------------ --------------------------
  Add a basic sign                               Under 60 seconds
  Accept invitation                              Under 30 seconds
  Find known meaning                             Under 10 seconds
  Narrow unfamiliar gesture                      Under 20 seconds
  Previously downloaded sign offline           Opens successfully
  Unauthorized child-data access         Zero successful attempts

### Recommended demo scenario

Use fictional profiles and demonstration recordings.

1.  Parent opens dashboard and creates/opens a child profile.
2.  Parent records a gesture and labels it "I am hungry".
3.  Show preview and optional metadata.
4.  Parent generates invitation link/QR.
5.  Switch to teacher account.
6.  Teacher accepts invitation.
7.  Teacher opens the child's dictionary.
8.  Search "hungry" and play the recording.
9.  Demonstrate unfamiliar-gesture filtering.
10. Teacher submits a clarification.
11. Parent reviews and accepts it.
12. Demonstrate access revocation.
13. If implemented, disable connectivity and open a downloaded sign.

This demonstrates a complete workflow rather than disconnected screens.

## 13. Development workstreams

### Backend/data owner

1.  Schema and migrations.
2.  Authentication integration.
3.  Child profile APIs.
4.  Sign CRUD.
5.  Private media upload/playback.
6.  Access checks.
7.  Invitations and revocation.
8.  Search APIs.
9.  Suggestions and tests.

### Parent UI owner

1.  Parent dashboard.
2.  Child profile creation.
3.  Add-sign form.
4.  Camera recording and preview.
5.  Metadata selection.
6.  Sign list/edit.
7.  Sharing screen.
8.  Suggestion review.

### Teacher UI owner

1.  Teacher dashboard.
2.  Invitation acceptance.
3.  Connected child list.
4.  Meaning search.
5.  Category browsing.
6.  Gesture filters.
7.  Sign detail/video player.
8.  Suggestion submission.

### Quality review

1.  Visual communication board.
2.  Large cards and simple navigation.
3.  Responsive layouts.
4.  Accessibility review.
5.  End-to-end demo testing.

### Integration checkpoints

-   Checkpoint 1: Parent can create a child.
-   Checkpoint 2: Parent can save a sign and video.
-   Checkpoint 3: Teacher can access the shared dictionary.
-   Checkpoint 4: Teacher can search and play signs.
-   Checkpoint 5: Suggestions and parent approval work.
-   Checkpoint 6: Full demo works on deployed devices.

Integrate continuously. Do not wait until all frontend/backend work is
complete.

## 14. Instructions for AI coding agents

Give agents bounded tasks. Assign one owner for the database schema, API
contracts, authentication, environment variables, and deployment. Other
agents must consume those contracts rather than independently changing
them.

### Global instructions

-   Read this handoff before coding.
-   Follow the specified scope and flows.
-   Do not add AI gesture recognition.
-   Preserve child-specific ownership and authorization.
-   Never expose child videos publicly.
-   Do not duplicate authentication or storage systems.
-   Include loading, empty, success, and error states.
-   Add tests for core behavior.
-   Document environment variables; never commit secrets.
-   Do not claim a feature is complete until it has been run and tested.


## 15. Definition of done

-   [ ] Parent can sign in.
-   [ ] Parent can create a child profile.
-   [ ] Parent can record, preview, and save a sign.
-   [ ] Meaning and metadata are stored.
-   [ ] Video is stored privately.
-   [ ] Parent can invite a teacher.
-   [ ] Teacher can accept invitation.
-   [ ] Teacher sees only authorized child dictionaries.
-   [ ] Teacher can search by meaning.
-   [ ] Teacher can browse categories.
-   [ ] Teacher can filter gesture features.
-   [ ] Teacher can play a sign video.
-   [ ] Teacher can submit a suggestion.
-   [ ] Parent can approve/reject it.
-   [ ] Parent can revoke access.
-   [ ] Unauthorized media access is blocked.
-   [ ] Parent and teacher interfaces work on mobile.
-   [ ] Child interface has a visual communication board.
-   [ ] Full demo scenario works on deployed application.

## 16. Final recommendation

Build My Signs as a **responsive, mobile-first PWA backed by a modular
FastAPI application, PostgreSQL, and private object storage**.

The MVP should deliver:

1.  Short guided video recording with parent-confirmed meaning.
2.  Optional structured gesture metadata.
3.  One private dictionary per child.
4.  Secure invitation-based sharing and role-based access.
5.  Teacher search by meaning, category, and physical gesture features.
6.  Video playback with parent-provided context.
7.  Teacher suggestions reviewed by the parent.
8.  A simplified child-facing visual communication board.
9.  Offline viewing as a stretch goal.

The central value is not AI translation. It is making a child's existing
communication understandable and accessible to the people around them.

**Build the complete record → share → search → understand workflow
first. Add advanced AI only if user testing identifies a genuine need
that structured search cannot solve.**
