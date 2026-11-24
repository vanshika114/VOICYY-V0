# VOICYY Supabase Database Architecture Proposal

**Status:** design proposal only. No Supabase schema, bucket, record, or application code was changed for this audit.

The schema examples below describe the proposed design; they are not migrations and have not been executed. The existing JSON database and local audio storage remain the source of truth until a separately approved migration.

## 1. Audit summary

The current backend stores one `DatabaseSchema` document in `database.json`, caches it in process memory, and serializes writes through a process-local promise queue. `loadDb()` initializes the test account and normalizes missing collections. Its broad read/parse catch also treats malformed JSON and other read errors like a missing database, then persists a fresh initial database; this is a significant data-loss risk to account for before any migration.

The server routes in [server.ts](./server.ts) read and mutate the JSON collections directly. `mutateDb()` serializes writes only within one process; it does not provide multi-instance locking, row-level transactions, or relational constraints. Form saves replace that form's entire question collection. Form and response deletion removes associated JSON records and local audio files. Form hydration computes question lists and response counts from the collections.

### Current entity behavior

- **Users and authentication:** [server/auth.ts](./server/auth.ts) maintains user records in JSON, hashes passwords with scrypt, signs custom seven-day bearer tokens, and tracks revoked token IDs in memory. Registration is open at the API boundary and prevents duplicate emails only by an in-memory JSON scan. The special test account can be claimed with a passcode; environment passcodes can also authenticate it. There is no persisted session collection. `role` and `organization` are profile data; current authorization is based on the authenticated user's ID and form ownership, not a role hierarchy.
- **Forms:** Forms are owned by `ownerId`; protected reads and writes filter/check ownership. Publishing sets `status` and exposes a `publishedSlug`; the public respondent endpoints accept either that slug or the form ID. Availability checks cover published status, open/close timestamps, and a response cap. `allowMultipleSubmissions` is stored and shown in the public form, but no duplicate-submission enforcement was found.
- **Questions and branching:** Questions are stored separately from forms, ordered by `order`, and returned in that order. Settings (including choices and voice configuration) are nested objects. Conditional logic is a group on the target question with `enabled`, `matchType` (`all`/`any`) and ordered rules. Rules refer to a source question and support equality, containment, numeric comparisons, and answered/not-answered. Visibility is evaluated in question order; hidden required questions do not block submission.
- **Responses and answers:** A response stores denormalized form title and owner, respondent identifier/email, anonymity, submission/completion metadata, flags for voice/text, and an ordered array of answers. An answer stores question ID/title/type snapshots and optional text, choice, numeric, date, timing, or voice-response ID values. The response list/export APIs hydrate voice records into answers and provide JSON and CSV exports.
- **Anonymous submissions:** The server determines anonymity from the form's persisted `anonymousMode`, ignores submitted respondent name/email for anonymous forms, substitutes the anonymous label, and does not currently persist IP addresses or request headers. Anonymous submissions are accepted through the public server endpoint, not directly by the browser against the database. Audio/transcripts can still contain identifying information; the anonymous label does not make voice content intrinsically anonymous.
- **Voice responses:** Audio is currently written as a local file before the response records are committed. `voiceResponses` stores the file name, MIME type, duration, response/question/form/owner IDs, output language and transcription/translation settings/states. The server then asynchronously runs the Gemini pipeline; original transcription is persisted before translation, and retry supports translation-only and full re-transcription. The local audio route checks the authenticated owner and uses private/no-store caching.
- **Future analysis:** `futureAnalysis` stores consent and reserved emotion/sentiment analysis fields. Phase 3 analysis is not implemented; records currently use `not_implemented_phase_3` or `consent_required`.
- **Analytics:** There is no analytics collection. `computeAnalytics()` derives totals, active forms, voice/text and anonymous/identified counts, seven-day trends, language distribution, form breakdowns, numeric averages, choice counts, and up to three transcript snippets per question. `completionRate` is separately cached on each form and updated during submission.
- **Activities and notifications:** These are JSON arrays scoped by `ownerId`, capped at 100 on append and returned newest-first/limited to 25. Notifications have a read flag. Target IDs may remain after the referenced form or response has been deleted.
- **Templates:** `FORM_TEMPLATES` is a code-defined catalog (`general_feedback`, `event_feedback`, `campus_course`, `product_ux`), not a JSON collection. A selected template builds a normal form with newly generated IDs; the resulting form does not retain its source template ID.

### Existing authorization boundary

Authenticated routes use the custom bearer-token middleware and perform owner checks in the server. Available-form responses expose a curated published-form projection; unavailable-form responses also include the current status and title. Public submission routes accept requests without an authenticated user. There is no current global-admin API or shared workspace/membership model. `role` must not be treated as an authorization claim: it is a user-editable profile field in the current API.

## 2. Proposed relational model

Use Supabase Auth (`auth.users`) as the future identity/session authority, with a public profile row keyed by the Auth UUID. Preserve legacy VOICYY IDs in dedicated `legacy_*_id` fields or as the primary key for domain entities; do not force existing prefixed IDs into UUID columns. Keep ownership and child relationships relational, while retaining flexible question/form presentation settings as JSONB.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "has profile"
  PROFILES ||--o{ FORMS : owns
  FORMS ||--o{ FORM_QUESTIONS : contains
  FORM_QUESTIONS ||--o{ QUESTION_CONDITION_RULES : target
  FORM_QUESTIONS ||--o{ QUESTION_CONDITION_RULES : source
  FORMS ||--o{ RESPONSES : receives
  RESPONSES ||--o{ RESPONSE_ANSWERS : contains
  RESPONSE_ANSWERS ||--o{ RESPONSE_ANSWER_CHOICES : selects
  RESPONSE_ANSWERS ||--o| VOICE_RESPONSES : "may have voice"
  VOICE_RESPONSES ||--o| FUTURE_ANALYSIS : "may have analysis"
  PROFILES ||--o{ ACTIVITIES : owns
  PROFILES ||--o{ NOTIFICATIONS : owns
  PROFILES ||--o{ USER_ADMIN_GRANTS : "may receive"
  SURVEY_TEMPLATES ||--o{ TEMPLATE_QUESTIONS : defines
  TEMPLATE_QUESTIONS ||--o{ TEMPLATE_CONDITION_RULES : branches
```

### Table definitions

| Table | Proposed columns and constraints |
|---|---|
| `auth.users` | Supabase-managed identity, normalized email uniqueness, password credentials and refreshable Auth sessions. Do not duplicate password hashes in application tables. |
| `public.profiles` | `user_id uuid PK REFERENCES auth.users(id) ON DELETE CASCADE`; `legacy_user_id text UNIQUE`; `display_name text`; `role_label text`; `organization text`; `avatar_url text`; `preferred_ui_language text CHECK ('en','hi')`; `default_output_language text CHECK ('en','hi')`; `dashboard_theme text CHECK ('classic','soft','midnight','playful')`; `notification_prefs jsonb NOT NULL`; `created_at timestamptz`; `updated_at timestamptz`. Email remains authoritative in `auth.users` and can be taken from a verified Auth claim for the existing `User` response; only duplicate it in profiles if a server-side lookup requirement justifies synchronized storage. |
| `public.forms` | Preserve `form_id text PK`; `owner_id uuid NOT NULL REFERENCES profiles(user_id)`; `title`, `description`; `status text CHECK ('draft','published','closed')`; `output_language`; `anonymous_mode boolean`; nullable positive `max_responses`; nullable `opens_at`/`closes_at timestamptz`; `submission_settings jsonb`; `theme jsonb`; `timer_settings jsonb`; `published_slug text UNIQUE`; `completion_rate numeric CHECK (0..100)`; `created_at`, `updated_at timestamptz`; `UNIQUE (form_id, owner_id)` for tenant-consistent response references. Use a restrictive owner-delete policy until an explicit account-erasure workflow also cleans responses and audio. |
| `public.form_questions` | Preserve `question_id text PK`; `form_id text NOT NULL REFERENCES forms(form_id) ON DELETE CASCADE`; `question_type text CHECK` against all nine current `QuestionType` values; `title`, `description`; `required boolean`; `position integer CHECK (position >= 0)`; `settings jsonb NOT NULL`; `logic_enabled boolean NOT NULL DEFAULT false`; nullable `logic_match_type text CHECK ('all','any')`; `created_at`, `updated_at timestamptz`; `UNIQUE (form_id, position)` and `UNIQUE (form_id, question_id)`. |
| `public.question_condition_rules` | Preserve rule `id text PK`; `form_id text`; `target_question_id text`; `source_question_id text`; `operator text CHECK` against the seven current operators; nullable `comparison_value text`; `position integer`; composite FKs `(form_id,target_question_id)` and `(form_id,source_question_id)` to `form_questions`, cascading when a question is removed; `UNIQUE (target_question_id, position)`. Keeping `form_id` in this table permits same-form composite references. Do not enforce source-before-target until existing rules are validated against the order-dependent evaluator. |
| `public.responses` | Preserve `response_id text PK`; `form_id text`; `owner_id uuid`; `form_title_snapshot text`; nullable `respondent_identifier text` and `respondent_email text`; `is_anonymous boolean NOT NULL`; `submitted_at timestamptz`; `completion_status text CHECK ('completed','auto_submitted')`; `completion_time_seconds numeric`; `auto_submitted_by_timer boolean`; `has_voice_responses boolean`; `has_text_responses boolean`; optionally nullable `completion_percent smallint CHECK (0..100)` for future exact analytics; composite FK `(form_id,owner_id)` to `forms`, `ON DELETE CASCADE`. The nullable completion percentage cannot be reconstructed exactly for older rows. |
| `public.response_answers` | New `answer_id uuid PK`; `response_id text NOT NULL REFERENCES responses(response_id) ON DELETE CASCADE`; `position integer`; `question_id_snapshot text NOT NULL`; `question_title_snapshot text NOT NULL`; `question_type_snapshot text NOT NULL`; nullable `text_value text`, `numeric_value numeric`, `date_value text` (preserves current free-form date string), `time_spent_seconds numeric`; `UNIQUE (response_id, position)`. Do not require an FK to the *current* question row: forms replace/delete questions while historical answers retain the former question ID/title/type. Keep snapshots so old responses and exports remain renderable. |
| `public.response_answer_choices` | `answer_id uuid REFERENCES response_answers(answer_id) ON DELETE CASCADE`; `position integer`; `choice_value text`; composite PK `(answer_id,position)`. This normalizes `selectedChoices` while retaining order and duplicate values if any exist. |
| `public.voice_responses` | Preserve `voice_response_id text PK`; `answer_id uuid NOT NULL UNIQUE REFERENCES response_answers(answer_id) ON DELETE CASCADE`; `audio_bucket text NOT NULL`; `audio_path text NOT NULL`; `audio_mime_type text NOT NULL`; `duration_seconds numeric`; nullable `byte_length bigint` and `sha256 text` (derived during file transfer, not currently in JSON); `detected_language text CHECK` against `en`,`hi`,`en-hi-mixed`,`unknown`,`pending`; `code_switching_detected boolean`; nullable `original_transcript`, `translated_transcript`; `output_language`; `enable_transcription`, `enable_translated_captions`; `transcription_status text CHECK` against `Pending`,`Processing`,`Completed`,`Failed`; `translation_status text CHECK` against those plus `Disabled`; nullable `processing_error`, `processed_at timestamptz`; `created_at timestamptz`; `UNIQUE (audio_bucket,audio_path)`. Response, question, form, and owner are derived through answer → response → form to avoid inconsistent duplicate ownership columns. |
| `public.future_analysis` | Preserve `analysis_id text PK`; `voice_response_id text UNIQUE NOT NULL REFERENCES voice_responses(voice_response_id) ON DELETE CASCADE`; nullable `model_version text`; `emotion_results jsonb`; `sentiment_results jsonb`; `confidence_scores jsonb`; `analysis_status text CHECK ('not_implemented_phase_3','consent_required')`; `consent_given boolean`; nullable `analyzed_at timestamptz`. Retain this table even while Phase 3 remains unimplemented. |
| `public.activities` | Preserve `id text PK`; `owner_id uuid REFERENCES profiles(user_id)`; constrained `type`; `title`, `detail`; `timestamp timestamptz`; nullable `target_form_id_snapshot text`, `target_response_id_snapshot text`. Target IDs are snapshots without FKs because current deletion retains feed entries after their targets disappear. Retain the current 100-item-per-owner cap and 25-item response limit unless separately approved. |
| `public.notifications` | Preserve `id text PK`; `owner_id uuid REFERENCES profiles(user_id)`; `title`, `message`; `timestamp timestamptz`; `read boolean`; nullable `target_route text CHECK ('forms','responses','analytics')`. Retain current cap and read/read-all behavior. |
| `public.user_admin_grants` | Optional protected authorization data: `user_id uuid PK REFERENCES profiles(user_id) ON DELETE CASCADE`; `granted_by uuid`; `granted_at timestamptz`; optional constrained role. Writes must be service/admin-only. Do not derive admin privileges from `profiles.role_label`. No current general admin CRUD feature requires this table today. |
| `public.survey_templates` / `public.template_questions` / `public.template_condition_rules` | Optional database-backed catalog if templates must become editable/manageable. Preserve template IDs (`general_feedback`, etc.), catalog metadata and question/rule ordering. Keep a versioned JSONB `definition` or normalize template questions/rules like form questions. Current templates are code-defined builders and have no source collection to migrate; keeping them in code is the behavior-preserving initial choice. |

Use `timestamptz` for ISO timestamps, `numeric` for durations/answers that may contain fractions, and `CHECK` constraints rather than PostgreSQL enums initially so allowed values can evolve without enum migration friction. Keep `settings`, theme, timer, submission settings, and future-analysis payloads as JSONB because they are versioned structured configuration, not independent query dimensions. Put frequently filtered/validated values in typed columns.

## 3. Index recommendations

- `forms`: unique `published_slug`; `(owner_id, updated_at DESC)` for the form list; `(status, opens_at, closes_at)` if public availability queries justify it.
- `form_questions`: unique `(form_id, position)`; index `(form_id, question_id)`. Index condition source IDs only if branching-rule inspection/querying warrants it.
- `responses`: `(owner_id, submitted_at DESC)`; `(form_id, submitted_at DESC)`; `(form_id, owner_id)` already supported by the composite FK/unique key. These support list, export, detail and form-cap checks.
- `response_answers`: `(response_id, position)` unique; `(question_id_snapshot)` only if analytics prove it useful. `response_answer_choices`: `(answer_id, position)` primary key and optionally `(choice_value)` for choice aggregation.
- `voice_responses`: unique `answer_id`, unique `(audio_bucket,audio_path)`; indexes on `transcription_status` and `translation_status` for retry/worker queues.
- `future_analysis`: unique `voice_response_id`.
- `activities` / `notifications`: `(owner_id, timestamp DESC)`; partial `(owner_id,timestamp DESC) WHERE read=false` for unread counts if added.
- `profiles`: unique `legacy_user_id`; Auth owns email uniqueness. If profile email is deliberately denormalized, use a unique lower-cased index and keep it synchronized from Auth.
- Add indexes only after checking query plans and production cardinality; avoid indexing every JSONB field.

## 4. Security and access-control design

### Identity and roles

1. Supabase Auth owns credentials and sessions. `profiles.user_id` equals `auth.uid()`. Never copy the Supabase secret key or user password material to a browser.
2. Keep the existing `role` as non-authoritative display data. Any future admin capability must use a server-controlled grant or trusted Auth `app_metadata`, never user-editable profile fields or user-editable JWT metadata.
3. Admin grants and global administrative queries are server-only. Add explicit admin checks before privileged operations; there is no existing global-admin operation to silently grant.
4. The current custom bearer tokens are not Supabase Auth JWTs. RLS cannot identify them as `auth.uid()`. A future Auth cutover must replace/bridge token verification before relying on RLS.

### RLS policy matrix

Enable RLS on every application table. For a future user-scoped Supabase client, use `auth.uid()` ownership predicates and matching `WITH CHECK` predicates:

| Data | Authenticated owner | Other user | `anon` respondent |
|---|---|---|---|
| Profiles | Select/update own safe profile fields | No access | No access |
| Forms and questions/rules | CRUD only where form owner equals `auth.uid()` | No access | No direct table access; published-form API returns a safe projection |
| Responses, answers, choices | Select/export/delete only when the parent form belongs to `auth.uid()` | No access | No direct select/insert |
| Voice metadata, analysis | Read own form's metadata; retry only through server endpoint | No access | No direct table access |
| Activities/notifications | Read own; update own notification `read` only | No access | No access |
| Templates | Read published built-ins; no client writes | Same | Read only if catalog is intentionally public |
| Admin grants | No client access | No client access | No access |

Avoid public `SELECT` policies on `forms` that expose draft or internal columns. Use the existing server API or a narrowly projected view/RPC for published form details. Respondent submissions should go through a server endpoint or a carefully validated transactional RPC—not broad anonymous insert policies.

**Important secret-key caveat:** the configured Supabase secret/service key is privileged and bypasses RLS. If the backend uses that client for regular reads/writes, RLS is not the authorization boundary for those requests. The server must validate the actor and enforce form ownership, field allowlists, and lifecycle rules on every route. Preferred long-term design: use a user-scoped Supabase client carrying a verified Supabase Auth access token for normal owner operations; reserve the secret-key client for tightly controlled server jobs/admin operations. Keep the secret-key client in server-only modules.

### Anonymous submissions and PII

- Treat persisted `forms.anonymous_mode` as authoritative; ignore client claims that a submission is anonymous or identified.
- For anonymous mode, discard supplied name/identifier/email and all request-derived identifiers (IP, headers, user agent) before persistence and before generating activity/notification text. Store null for respondent identifier/email; return the existing anonymous label from the API adapter.
- Validate published status, open/close window, max-responses, question membership/order, required visible answers, answer types, audio size/MIME, and conditional visibility on the server. Never trust a browser-supplied form owner, question title/type, privacy mode, or computed flags.
- Enforce `max_responses` atomically in a transaction (lock the form row or use a transaction-safe RPC) so concurrent submissions cannot exceed the limit. Do not invent duplicate-submission prevention from `allow_multiple_submissions`: current code stores the setting but does not enforce it.
- Do not persist IP/header telemetry. Make clear to respondents that audio/transcripts may themselves identify a speaker even when name/email are stripped; preserve the current audio/transcription capability.
- Apply rate limiting and payload limits at the server boundary; the current JSON request limit and audio cap should remain effective after storage changes.

### Private audio storage

- Use a **private** bucket (e.g. `voice-recordings`); never make it public and never return permanent public object URLs.
- Suggested object path: `<auth-user-uuid>/<form-id>/<response-id>/<voice-response-id>.<ext>`. Store the bucket/path and MIME/duration/size/checksum in `voice_responses`; never treat a client-provided path as authoritative.
- Upload and delete via server-only code after ownership and question/form validation. Owner playback can continue through the authenticated proxy or use short-lived signed URLs after an owner check.
- Storage policies, if direct authenticated object access is later enabled, must restrict `storage.objects` to the private bucket and verify the first path segment is the caller's UUID plus ownership of the voice-response metadata. Public respondents get no bucket read/list/delete privileges.
- PostgreSQL cascades cannot delete Storage objects. Write a durable cleanup/outbox job in the same DB transaction as response/form deletion; a server worker deletes objects and marks jobs complete. Keep retries/idempotency so a storage outage does not leave silently orphaned files.

## 5. JSON-to-PostgreSQL mapping

| Current JSON collection / fields | Proposed destination and conversion |
|---|---|
| `users[userId]`: `userId`, `displayName`, `email`, `role`, `organization`, `avatarUrl`, `preferredUiLanguage`, `defaultOutputLanguage`, `dashboardTheme`, `notificationPrefs`, `passwordHash`, `passwordSalt`, `createdAt` | `auth.users` for identity/email; `profiles` for display name, organization, avatar, languages, dashboard theme, notification preferences, creation timestamp and `legacy_user_id`. Map each old user ID to the new Auth UUID and use that UUID for form ownership. `role` becomes non-authoritative `role_label`. Do **not** copy scrypt hashes/salts into profiles or assume they can be imported as Supabase credentials; use an approved password-reset/invitation/bootstrap process. Do not migrate existing bearer tokens. |
| `forms[formId]`: `formId`, `ownerId`, `title`, `description`, `status`, `outputLanguage`, `anonymousMode`, `maxResponses`, `opensAt`, `closesAt`, `submissionSettings`, `theme`, `timerSettings`, `publishedSlug`, `completionRate`, `createdAt`, `updatedAt` | `forms`; preserve `formId` as text PK and resolve `ownerId` through the old-user-to-Auth-UUID map. Convert ISO date strings to `timestamptz`, empty/invalid optional dates to null only after reporting them. Preserve JSON settings/theme/timer verbatim after validation. Preserve existing `publishedSlug` and completion rate; require slug uniqueness before adding its unique constraint. |
| `questions[questionId]`: `questionId`, `formId`, `type`, `title`, `description`, `required`, `settings`, `conditionalLogic`, `order` | `form_questions` and `question_condition_rules`; preserve question/rule IDs and order. Store `settings` JSONB. Split conditional group `enabled`/`matchType` onto the question and each ordered rule into a row. Validate source/target question IDs belong to the same form; report dangling/cyclic/forward references before enforcing additional constraints. |
| `responses[responseId]`: `responseId`, `formId`, `ownerId`, `formTitle`, `respondentId`, `respondentEmail`, `isAnonymous`, `submittedAt`, `completionStatus`, `completionTimeSeconds`, `autoSubmittedByTimer`, `answers`, `hasVoiceResponses`, `hasTextResponses` | `responses`; preserve response ID and metadata, map owner to Auth UUID, rename `formTitle` to snapshot. Convert submission timestamp to `timestamptz`. For anonymous rows, verify identifier/email are already stripped; store null and have the API adapter emit the existing label. Keep the booleans as compatibility fields. |
| Each `responses[].answers[]`: `questionId`, `questionTitle`, `questionType`, optional `textValue`, `selectedChoices[]`, `numericValue`, `dateValue`, `timeSpentSeconds`, `voiceResponseId` | One ordered `response_answers` row per current answer object, with a new UUID and question ID/title/type snapshots; nullable typed answer columns; `response_answer_choices` rows for each choice. Resolve `voiceResponseId` to `voice_responses.answer_id`. No answer-row ID exists today, so newly assigned IDs are migration-generated. Preserve empty visible-question answers and array position, not just non-empty answers. |
| `voiceResponses[voiceResponseId]`: `voiceResponseId`, `responseId`, `questionId`, `formId`, `ownerId`, `audioStoragePath`, `audioMimeType`, `duration`, `detectedLanguage`, `codeSwitchingDetected`, `originalTranscript`, `translatedTranscript`, `outputLanguage`, `enableTranscription`, `enableTranslatedCaptions`, `transcriptionStatus`, `translationStatus`, `processingError`, `processedAt`, `createdAt` | `voice_responses`; preserve voice ID and processing/transcript fields. Link by `answer_id` after joining the parent response answer's `voiceResponseId`. Derive response/form/owner/question from relations rather than retaining redundant conflicting copies. Map local filename to a private Storage bucket/path; calculate byte length and SHA-256 from the source file during a future transfer. Keep status spelling/casing or explicitly convert and test adapter round-trips. |
| `futureAnalysis[analysisId]`: `analysisId`, `voiceResponseId`, `modelVersion`, `emotionResults`, `sentimentResults`, `confidenceScores`, `analysisStatus`, `consentGiven`, `analyzedAt` | `future_analysis`; preserve IDs, nullable JSON payloads, consent and status. Validate each voice-response reference. Maintain the reserved Phase 3 contract; do not synthesize analysis results. |
| `activities[]`: `id`, `ownerId`, `type`, `title`, `detail`, `timestamp`, optional `targetFormId`, optional `targetResponseId` | `activities`; preserve ID/order/timestamp and owner mapping. Keep target IDs as snapshots without FKs so deletion does not erase feed history. Maintain newest-first ordering and the 100/25 limits. |
| `notifications[]`: `id`, `ownerId`, `title`, `message`, `timestamp`, `read`, optional `targetRoute` | `notifications`; preserve IDs, read state, owner mapping, route and timestamp. Maintain owner-scoped read/read-all and 100/25 limits. |
| No `templates` collection; code-defined `FORM_TEMPLATES` and `createBlankForm()` | No existing JSON rows to migrate. Keep the four built-in templates in code for the initial cutover or separately seed a future `survey_templates` catalog from reviewed code definitions. No stored `form.template_id` exists, so existing forms cannot reliably be attributed to a template. |
| No `analytics` collection; `computeAnalytics(forms,responses)` derives metrics | No analytics rows to migrate. Recompute from relational forms/responses/answers/voice data or add read-only SQL views after parity testing. Keep current `forms.completionRate` as a stored compatibility value; historical per-response completion ratios cannot be reconstructed from current JSON. |
| Local `audio/` files referenced by `audioStoragePath` | Private Storage objects plus `voice_responses.audio_bucket/audio_path`. Match every referenced file, verify hashes and MIME/size, report missing/orphan files, and preserve local copies until cutover approval. |
| No JSON session/token collection | No sessions to migrate. Existing custom tokens are process-verified and revocation state is in-memory; require re-authentication during a Supabase Auth cutover. |

## 6. Compatibility and integrity risks to resolve

1. **Authentication is a separate cutover.** Legacy IDs are prefixed text and password hashes are scrypt-based; Supabase Auth uses its own UUID identities/session tokens. Preserve old IDs in mapping fields, plan account recovery, and invalidate old custom sessions deliberately. Do not silently treat `role_label` as an admin role.
2. **Data loader can overwrite on errors.** `loadDb()` catches all read/parse failures and persists a fresh initial database. Before any migration, take and validate a secure fresh backup and distinguish missing files from malformed/unreadable data. The earlier privacy-sanitized backup is not a byte-for-byte restoration copy because it nulls password hash/salt fields.
3. **Denormalized JSON may contain orphans/duplicates.** Validate users, forms, questions, rules, responses, answers, voice IDs, `futureAnalysis`, slugs, ordering, enum strings, timestamps, duplicate case-insensitive emails, duplicate question IDs, and missing audio. Current JSON writes have no database constraints.
4. **Historical question snapshots matter.** Updating a form replaces its live questions, while responses retain question title/type/ID snapshots. Never cascade-delete old answers merely because a live question was edited or removed. Form deletion, in contrast, currently deletes its responses and voice metadata/files.
5. **Current availability is racy.** Max-response checks are made from a pre-write snapshot. A relational implementation must check capacity and insert the response atomically. Do not add a deduplication rule for `allowMultipleSubmissions` without a product decision because no current enforcement or stable respondent identity exists.
6. **Completion analytics are not fully reproducible.** Form-level completion rate is updated using a rolling blend, while individual submission ratios are not stored. Preserve the existing form value; any new per-submission metric starts prospectively.
7. **JSON settings and answer shapes need round-trip compatibility.** `settings`, theme, timer, submission settings, conditional rules and answer fields feed current builder, respondent, response, export and analytics behavior. Keep the existing API shape through adapters and test serialization/ordering/status round trips.
8. **Filesystem and database writes are not one transaction.** Audio is written before the JSON response commit; failures can leave files without rows. A future PostgreSQL/storage flow needs an upload/commit cleanup strategy, idempotent jobs and hash reconciliation.
9. **Anonymous voice is not inherently non-identifying.** Continue stripping direct identifiers server-side, but preserve voice/audio/transcripts as requested functionality and provide clear respondent notice. Phase 3 consent stays separate from anonymity.
10. **Organization is not tenancy today.** `organization` is a profile string; no workspace membership or shared-form semantics exist. Keep personal ownership for parity. If shared workspaces are desired, design `workspaces`/`workspace_members` and membership-based RLS as a distinct approved scope.

## 7. Migration sequence (for a later approved phase)

1. Approve this design and freeze a versioned field/status contract. Inventory data without changing it; validate raw JSON and all audio references. Make a fresh restricted backup suitable for rollback. Keep the sanitized backup separate and do not treat it as a complete source snapshot.
2. Implement Auth/session transition and server data-access adapters in a separate phase. Reconcile emails, map old user IDs to Auth UUIDs, decide test/admin account bootstrap and password-reset flow, and test that owner checks remain enforced.
3. In a non-production Supabase project, create reviewed schema, constraints, indexes, RLS policies and private Storage bucket only after separate authorization. Test owner A/B, anonymous respondent, and trusted server/admin behavior.
4. Build an idempotent importer with a durable old-ID → new-ID map. Import profiles/mappings, forms, questions/rules, responses, answers/choices, voice metadata, future-analysis placeholders, activities and notifications in FK-safe order. Preserve existing domain IDs and timestamps; report every skipped/transformed record.
5. Transfer audio files to private Storage without deleting local copies. Verify object counts, byte lengths and SHA-256 against source; verify every voice metadata row resolves to one object.
6. Run reconciliation: per-collection counts, owners, question order/branch references, answer snapshots, anonymous PII absence, voice statuses/transcripts, exports, analytics parity, published URLs, cap behavior and delete behavior.
7. Cut over in a controlled maintenance window with a tested snapshot. Prefer a single write authority; use shadow reads/comparisons before cutover rather than uncoordinated dual writes. Keep the local JSON/audio data read-only and available for the agreed retention window.
8. Monitor errors and access logs, then decommission local persistence only after explicit acceptance and a retention/backup decision.

## 8. Rollback strategy

- Before cutover, retain the original JSON and audio directories unchanged and keep the previous server version/configuration available. A database restore should not depend on reserializing Supabase data.
- If validation fails before writes/cutover, discard only the test Supabase project data under an approved procedure and continue serving from JSON.
- If failure occurs after Supabase accepts new writes, pause writes first. Either restore PostgreSQL from its verified point-in-time backup or export post-cutover changes (including Storage objects) through a tested reverse process before switching back to JSON. Never simply switch to stale JSON and lose new submissions.
- Keep Storage objects until relational metadata, audio hashes, playback and delete cleanup all pass. Database cascades alone are not a rollback/deletion plan for objects.
- Re-authenticate users after an Auth cutover; do not attempt to restore in-memory revoked-token state or old custom sessions.
- Define rollback owner, RPO/RTO, backup retention and the exact go/no-go metrics before production migration.

## 9. Approval boundary

This proposal is the stopping point for Phase 2. No Supabase tables, policies, buckets, records, migrations, or application changes have been made. Await approval or requested revisions before beginning implementation or migration.

### Source files audited

[server/db.ts](./server/db.ts), [server/auth.ts](./server/auth.ts), [server.ts](./server.ts), [server/speechPipeline.ts](./server/speechPipeline.ts), [src/types/voicyy.ts](./src/types/voicyy.ts), [src/utils/formHelpers.ts](./src/utils/formHelpers.ts), [src/services/apiClient.ts](./src/services/apiClient.ts), [src/context/AppContext.tsx](./src/context/AppContext.tsx), and [src/services/voiceIntelligenceService.ts](./src/services/voiceIntelligenceService.ts).
