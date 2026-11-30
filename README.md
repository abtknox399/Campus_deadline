# CampusDeadline AI

Academic planner for VIT Pune EDI Group 14.

## Deploy
Import this repository into Vercel using the Other framework preset, no build command and root output. The /api/config Vercel Function returns only public client configuration; a plain static local HTTP server cannot run it. Use Vercel dev or a deployed preview to test authentication.

## Configure authentication and Gmail

1. Create an active, dedicated Supabase project. Enable Google under Authentication > Providers.
2. In Google Cloud, enable the Gmail API and create a Web application OAuth client. Configure the app's branding, audience/test users and consent screen. Add openid, email/profile and https://www.googleapis.com/auth/gmail.readonly to the allowed scopes.
3. Add the Supabase project's Google callback URL (https://YOUR_PROJECT.supabase.co/auth/v1/callback) to the OAuth client's authorized redirect URIs, and the deployed website origin to authorized JavaScript origins.
4. Enter the Google client ID and secret in Supabase's Google provider settings. Set the Supabase Auth Site URL and redirect allowlist to the actual deployment URL.
5. Set Vercel environment variables SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY (publishable or legacy anon key only), and GOOGLE_CLIENT_ID. Never expose the Google client secret, Supabase service-role key or database password. Redeploy.

## Workflow
- Sign in via Supabase Google OAuth (PKCE). Sign-in alone does not request Gmail permission.
- Add trusted sender addresses or domains in Settings.
- In Notice inbox, click Connect Gmail and explicitly authorize read-only access.
- Choose a lookback period and click Sync now. The application checks the Gmail account matches the authenticated email, searches trusted senders, checks metadata before retrieving matching plain-text bodies, identifies academic notices, and queues candidates. No Gmail API calls run on login or connect; no polling or background scheduler exists.
- A sync examines up to 50 recent matching messages and 50 configured senders. HTML-only emails and attachments are not processed; duplicates are skipped by Gmail message ID.
- Review source evidence and approve or reject. Calendar exports and manual Google Calendar templates remain available only for approved events.
- Research papers are searched via Crossref and saved as local bookmarks.

## Security and scope
Gmail authorization is separate from identity. Gmail read-only is a Google restricted scope that permits reading mail broadly; the application limits reads to trusted senders and only on request. Public distribution may require Google's verification. The Gmail token is held in memory only; no refresh token or Gmail credential is stored by the application. Reconnect after token expiry or reload. Disconnect revokes the current Google token; signing out clears in-memory access.

Supabase is used for authentication, not data persistence yet. Deadline metadata, short evidence excerpts, trusted senders and bookmarks are stored locally under the verified Supabase user ID; full email bodies are not retained. Local browser data is not a secure shared-device storage boundary. Clear it in Settings before sharing a device. Do not put sensitive email content into calendar exports unless appropriate. The date parser is rule-based, not an LLM, and manual review is required for ambiguous dates. PDF/OCR, cloud database storage, automatic Calendar API and Drive integration are deferred.

## Verification
Run a browser smoke test with a configured Google test account: sign in; confirm no Gmail reads on sign-in or permission grant; add trusted domains; sync; approve/reject; sync again and check duplicates; disconnect; sign out; sign in as a second user and verify the first user's workspace is not displayed. Test permission denial, expired token, mismatched Google account, empty inbox and unsupported messages. Live OAuth/Gmail tests require configured credentials and a deployment.
