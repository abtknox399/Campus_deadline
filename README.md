# Campus_deadline
a website thatll take  screenshots from the user and provides the deadline , When it gets tough we get it done. 

## CampusDeadline AI — frontend prototype

A responsive academic workspace for VIT Pune EDI Group 14.

### Run
Serve the repository root via a local HTTP server (for example, `python -m http.server 8000`). Open http://localhost:8000. For Vercel, import this repository, select the Other framework preset and use the repository root as the output directory. No build step or environment variables are required.

### Demo workflow
- Choose Try sample notices on the overview or import your own notice text or TXT file.
- Set trusted domains in Settings. Manual input does not verify the identity of a sender.
- Review extracted date evidence, supply missing dates, approve or reject.
- Use the interactive calendar and search filters. Export approved events to ICS or open a Google Calendar template and save it manually.
- Search Crossref by topic and save publication links to your local library.
- Toggle light and dark appearance from the header.

### Scope and privacy
The app uses browser localStorage and rule-based date extraction. It does not authenticate users, connect Gmail or Google Drive, verify Calendar sync, or automatically read screenshots/PDFs. For this demo, copy their text manually. Ambiguous dates require student review; numeric dates use day/month/year. Crossref receives only the search topic. Do not paste confidential notices into a shared browser. Saved papers are bookmarks, not downloaded full text.

Supabase authentication and persistence, Google OAuth/API integration, PDF/OCR ingestion and additional scholarly sources are deferred. Do not put secrets in the public repository. No backend migrations were applied.

### Verification
Static verification: both JavaScript files parsed successfully, all directly referenced DOM IDs exist, and no duplicate DOM IDs were found. Six isolated date extraction cases passed (ISO date, month-name date, missing date, multiple dates, quoted old date, invalid date). Full browser testing and external API testing remain outstanding.
