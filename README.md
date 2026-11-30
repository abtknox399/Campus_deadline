# CampusDeadline AI

Academic planner for VIT Pune EDI Group 14.

## Deploy
Import this repository into Vercel using the Other framework preset, no build command and root output. The /api/config Vercel Function returns only public client configuration; a plain static local HTTP server cannot run it. Use Vercel dev or a deployed preview to test authentication.

## Configure authentication and Gmail

1. Create an active, dedicated Supabase project. Enable Google under Authentication > Providers.
2. In Google Cloud, enable the Gmail API and create a Web application OAuth client. Configure the app's branding, audience/test users and consent screen. Add openid, email/profile and https://www.googleapis.com/auth/gmail.readonly to the allowed scopes.
3. Add the Supabase project's Google callback URL (https://YOUR_PROJECT.supabase.co/auth/v1/callback) to the OAuth client's authorized redirect URIs, and the deployed website origin to authorized JavaScript origins.
4. Enter the Google client ID and secret in Supabase's Google provider settings. Set the Supabase Auth Site URL and redirect allowlist to the actual deployment URL.
5. The API config already defaults to the dedicated CampusDeadline Supabase project and its public publishable key. Vercel can override SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY together. Set GOOGLE_CLIENT_ID in Vercel to enable the separate Gmail permission flow. Never expose the Google client secret, Supabase service-role key or database password. Redeploy.

## Workflow
- Sign in via Supabase Google OAuth (PKCE). Sign-in alone does not request Gmail permission.
- Add trusted sender addresses or domains in Settings.
- In Notice inbox, click Connect Gmail and explicitly authorize read-only access.
- Choose a lookback period and click Sync now. The application checks the Gmail account matches the authenticated email, searches trusted senders, checks metadata before retrieving matching plain-text or HTML-derived bodies, identifies academic notices, and queues candidates. No Gmail API calls run on login or connect; no polling or background scheduler exists.
- A sync examines up to 50 recent matching messages and 50 configured senders. Attachments are not processed; duplicates are skipped by Gmail message ID.
- Review source evidence and approve or reject. Calendar exports and manual Google Calendar templates remain available only for approved events.
- Research papers are searched via Crossref or arXiv and saved as local bookmarks.

## Security and scope
Gmail authorization is separate from identity. Gmail read-only is a Google restricted scope that permits reading mail broadly; the application limits reads to trusted senders and only on request. Public distribution may require Google's verification. The Gmail token is held in memory only; no refresh token or Gmail credential is stored by the application. Reconnect after token expiry or reload. Disconnect revokes the current Google token; signing out clears in-memory access.

Supabase provides authentication and cloud persistence. The campus_workspaces table stores deadline metadata, short evidence excerpts, trusted senders and research bookmarks under the verified auth user ID; owner-only row-level security and revision-checked updates protect separate workspaces. Full email bodies are not retained. Sign out on shared devices. The workspace reset action deletes the saved contents in the cloud; it is not just a browser cache reset. Older local prototype data is not migrated automatically. Do not put sensitive email content into calendar exports unless appropriate. The date parser is rule-based, not an LLM. It supports separate dated clauses, academic categories, urgency and today/tomorrow/day-after-tomorrow using the Gmail received timestamp in IST. Multiple dates in one clause remain unresolved; all candidates require approval. PDF/OCR, automatic Calendar API, OpenAlex and Drive integration are deferred.

## Verification
Run a browser smoke test with a configured Google test account: sign in; confirm no Gmail reads on sign-in or permission grant; add trusted domains; sync; approve/reject; sync again and check duplicates; disconnect; sign out; sign in as a second user and verify the first user's workspace is not displayed. Test permission denial, expired token, mismatched Google account, empty inbox and unsupported messages. Live OAuth/Gmail tests require configured credentials and a deployment.

## Backend verification

The initial owner-scoped schema and revision trigger are applied to project `sqchdcnnwjifoparptbb`. Database policy inspection confirmed anonymous read access is denied, authenticated read access is granted subject to RLS, and the Supabase security advisor returned no findings. Mocked cloud-client tests verified first-load creation, queued writes, revision updates and conflict rejection. All five JavaScript files passed syntax checks. Live Google sign-in, two-account authorization and end-to-end Gmail sync still require a configured OAuth client and deployed origin. A save conflict is reported rather than silently overwriting another session; reload restores the last saved cloud state and discards unsaved edits.

## Additional functionality and deployment checks

- The sync_history column retains the latest 20 completed or recorded failed/incomplete runs; sign-out, token reset and failed database writes may prevent a run from being recorded. No raw mail or access tokens are included.
- HTML mail is converted to plain text without inserting email markup into the live DOM. Plain text is preferred when both representations exist.
- arXiv uses a bounded, cached server proxy and returns preprint links; live API testing and production rate limiting remain outstanding. Crossref remains the default.
- Approved tasks can choose a reminder interval for ICS exports. This does not configure reminders in Google Calendar's manual template.
- Privacy notice is a draft requiring owner contact, retention and account-deletion policy review before public launch. Basic Vercel security headers are configured; browser and OAuth compatibility tests remain pending.
- Nine isolated extraction cases passed. This is not a measured real-world extraction accuracy benchmark. No AI-provider calls or attachment OCR have been implemented.
