# CampusDeadline AI

Academic planner for VIT Pune EDI Group 14.

## Deploy
Import this repository into Vercel using the Other framework preset, no build command and root output. The /api/config Vercel Function returns only public client configuration; a plain static local HTTP server cannot run it. Use Vercel dev or a deployed preview to test authentication.

## Configure email OTP authentication

1. In the dedicated Supabase project, enable the Email provider and allow new user signups if students should self-register.
2. In Authentication > Email Templates, change the Magic Link email template to include `{{ .Token }}` instead of the confirmation URL. Use the same numeric code template for Confirm signup if the project's first-time signup flow uses that template. Keep email OTP length at six digits and use a short expiration (for example, 600 seconds).
3. Set the Supabase Auth Site URL to the actual deployed origin. Configure a custom SMTP service for student/public email delivery; Supabase's built-in sender is restricted and rate-limited. The dashboard configuration is required before live OTP testing.
4. The API config already defaults to the dedicated CampusDeadline Supabase project and public publishable key. Vercel can override SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY together. No Google OAuth credentials are needed for sign-in.

## Configure optional Gmail integration

1. Enable the Gmail API in Google Cloud and create a Web application OAuth client. Configure consent branding, audience/test users, and the read-only Gmail scope.
2. Add the deployed site origin to authorized JavaScript origins. Set GOOGLE_CLIENT_ID in Vercel and redeploy. The Google Identity Services browser token client does not require a Google client secret in the app.
3. Gmail authorization is optional and separate from the verified email login. The current sync implementation requires the connected Gmail email to match the verified account email.

Never expose SMTP credentials, Google client secrets, Supabase service-role keys or database passwords.

## Workflow
- Enter an email, request a six-digit OTP, and verify it using Supabase Auth. New verified accounts can be created automatically. Login does not request Gmail permission.
- Add trusted sender addresses or domains in Settings.
- In Notice inbox, click Connect Gmail and explicitly authorize read-only access.
- Choose a lookback period and click Sync now. The application checks the Gmail account matches the authenticated email, searches trusted senders, checks metadata before retrieving matching plain-text or HTML-derived bodies, identifies academic notices, and queues candidates. No Gmail API calls run on login or connect; no polling or background scheduler exists.
- A sync examines up to 50 recent matching messages and 50 configured senders. Attachments are not processed; duplicates are skipped by Gmail message ID.
- Review source evidence and approve or reject. Calendar exports and manual Google Calendar templates remain available only for approved events.

## Security and scope
Gmail authorization is separate from identity. Gmail read-only is a Google restricted scope that permits reading mail broadly; the application limits reads to trusted senders and only on request. Public distribution may require Google's verification. The Gmail token is held in memory only; no refresh token or Gmail credential is stored by the application. Reconnect after token expiry or reload. Disconnect revokes the current Google token; signing out clears in-memory access.

Supabase provides authentication and cloud persistence. The campus_workspaces table stores deadline metadata, short evidence excerpts, and trusted senders under the verified auth user ID; owner-only row-level security and revision-checked updates protect separate workspaces. Full email bodies are not retained. Sign out on shared devices. The workspace reset action deletes the saved contents in the cloud; it is not just a browser cache reset. Older local prototype data is not migrated automatically. Do not put sensitive email content into calendar exports unless appropriate. The date parser for Gmail and PDF notices is rule-based, not an LLM; screenshots are read by Gemini. It supports separate dated clauses, academic categories, urgency and today/tomorrow/day-after-tomorrow using the Gmail received timestamp in IST. Multiple dates in one clause remain unresolved; all candidates require approval. PDF attachment OCR, automatic Calendar API and Drive integration are deferred.

## Verification
Run a browser smoke test with a configured SMTP sender: request an OTP, verify it, test invalid/expired codes and resend cooldown; confirm no Gmail reads on sign-in or permission grant; add trusted domains; sync; approve/reject; sync again and check duplicates; disconnect; sign out; sign in as a second user and verify the first user's workspace is not displayed. Test permission denial, expired token, mismatched Google account, empty inbox and unsupported messages. Live OAuth/Gmail tests require configured credentials and a deployment.

## Backend verification

The initial owner-scoped schema and revision trigger are applied to project `sqchdcnnwjifoparptbb`. Database policy inspection confirmed anonymous read access is denied, authenticated read access is granted subject to RLS, and the Supabase security advisor returned no findings. Mocked cloud-client tests verified first-load creation, queued writes, revision updates and conflict rejection. All five JavaScript files passed syntax checks. Live email OTP sign-in requires the email template, delivery configuration and deployed origin. Two-account authorization and Gmail sync remain unverified; Gmail sync separately requires a Google OAuth client. A save conflict is reported rather than silently overwriting another session; reload restores the last saved cloud state and discards unsaved edits.

## Additional functionality and deployment checks

- The sync_history column retains the latest 20 completed or recorded failed/incomplete runs; sign-out, token reset and failed database writes may prevent a run from being recorded. No raw mail or access tokens are included.
- HTML mail is converted to plain text without inserting email markup into the live DOM. Plain text is preferred when both representations exist.
- Approved tasks can choose a reminder interval for ICS exports. This does not configure reminders in Google Calendar's manual template.
- Privacy notice is a draft requiring owner contact, retention and account-deletion policy review before public launch. Basic Vercel security headers are configured; browser and OAuth compatibility tests remain pending.
- Nine isolated extraction cases passed. This is not a measured real-world extraction accuracy benchmark. No AI-provider calls or email attachment OCR have been implemented.

## Configure Gemini screenshot reading

The Gemini API key is read only by the server function `api/analyse-screenshot.js`. It is never sent to the browser, logged or committed.

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. On your computer, copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` in it. Git ignores `.env.local`. Run the app with `vercel dev`.
3. For the deployed site, add `GEMINI_API_KEY` in the Vercel project under Settings > Environment Variables, then redeploy. The deployed site cannot see `.env.local`.

`GEMINI_MODEL` optionally overrides the default model, `gemini-3.8-flash`. If that model is overloaded, out of quota or too slow, the function tries `gemini-3.6-flash` and then `gemini-3.5-flash-lite`. On the free Gemini tier Google may use submitted images to improve its products; the paid tier does not.

Only signed-in users can call the function, with a best-effort limit of 10 screenshots a minute per user on each server instance. Set a quota or budget on the Google project as well, because anyone can register an account.

## Manual deadlines and screenshot analysis

Use Add deadline from Overview or Academic deadlines to create a task with title, course, date, optional time, category, reminder and notes. The Edit action on an approved deadline preserves its existing ID and source evidence. Both use the authenticated Supabase workspace save queue. The ICS export reflects current dates and reminders; external calendar events already exported are not automatically updated.

Analyse screenshot accepts PNG/JPEG/WebP up to 10 MB. Gemini reads the image and returns single dates, date ranges (a start and an end) and repeating deadlines. A range is overdue only after its last day. A repeating deadline is reviewed once and becomes one item per upcoming date on approval: up to 60 when the notice states an end, or the next 12 when it does not. If Gemini is unavailable, Tesseract.js 6.0.1 reads the image in the browser with English OCR, and the rule-based parser leaves notices with several dates for manual correction. Images are resized to at most 3000 pixels on the longest edge; very large decoded images are rejected. Correct the extracted text and optionally supply the notice date before creating candidates. Relative dates without a supplied notice date remain unresolved. Screenshot candidates are queued for review, not automatically scheduled. A hash of normalised recognised text and notice date prevents exact duplicate screenshot imports. Images and complete OCR text are not stored; short evidence and extracted task metadata are persisted. Live browser OCR accuracy, CDN accessibility and account-backed end-to-end tests remain pending.

## Standalone productivity

- Complete or reopen any approved task. Overdue checks use the IST deadline and exclude completed tasks. The dashboard reminder feed runs while the site is open; no background push notification delivery is implemented. Schedule filters support today, next seven days, status, category and priority.
- Manual creation supports daily/weekly series of 2–12 individual occurrences, with duplicate checking. Each occurrence can be edited or completed separately; series-wide changes are not supported.
- Text-based PDF notices (10 MB, 30 pages, 20,000 extracted characters) can be processed locally with PDF.js 4.10.38. Scanned PDFs require screenshot OCR. The user reviews extracted text before saving candidates; source files are not persisted.
- Live OCR/PDF, auth email delivery, browser accessibility and deployment tests remain required. No push notification service or direct Google synchronisation is required for the standalone scope.

## Hosted OTP configuration

The branded template and Management API payload are in `supabase/templates/email-otp.html` and `supabase/otp-auth-config.json`. Apply them in the dashboard or run `node scripts/configure-otp.mjs` to preview, then `node scripts/configure-otp.mjs --apply` with a locally supplied `SUPABASE_ACCESS_TOKEN` authorized for the project. The script verifies the applied settings by reading them back. Never share or commit a management access token. The payload enables email signups, requires confirmation, keeps the passwordless endpoint available, uses six digits, 600-second expiry and 60-second resend frequency, and configures both sign-in and confirmation email templates. It does not change SMTP or deploy the app. Hosted settings are not applied merely by committing these files. Configure SMTP with a verified sending address for public student registration; the built-in provider only supports organization team addresses and is heavily rate-limited.

The former publication-search module has been removed. Legacy bookmark data, if present, is retained in the existing database column but is no longer read or updated by the active planner. Workspace reset clears active planner data, not archived legacy bookmarks.

## Tests

Run `node --test` for the schedule rules and the screenshot function. The tests use fake network responses and need no key.
