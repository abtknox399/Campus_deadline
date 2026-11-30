# CampusDeadline AI — standalone architecture and verification

## System boundaries
CampusDeadline is a student-owned academic planner. Email OTP is the identity mechanism. The standalone release does not depend on direct email or calendar synchronization. Optional integration code from earlier development remains in the repository.

## Architecture
- Browser: responsive dashboard, task editor, review queue, monthly calendar, status/category/priority filters, recurring task creation, reminder feed and research library.
- Local document processing: Tesseract.js screenshot OCR and PDF.js embedded-text extraction. Students verify text and explicitly create review candidates. Source images and PDFs are not saved.
- Extraction: deterministic academic task/date/time rules, explicit course labels, relative dates anchored to supplied notice dates, candidate evidence, urgency and ambiguity handling. Student approval precedes imported task scheduling.
- Identity: Supabase email OTP and verified session. No service-role credentials in browser code.
- Storage: owner-scoped PostgreSQL JSON workspace with row-level security, revision-checked writes, and authenticated cloud persistence.
- Research: Crossref browser search, arXiv and OpenAlex bounded Vercel proxy endpoints. User-initiated queries, paper bookmarks, and provider-reported open-access links.
- Hosting: Vercel static files plus serverless API handlers. Calendar portability via ICS.

## Verification recorded during development
| Check | Result | Scope |
| --- | --- | --- |
| JavaScript syntax | 10 files passed | Static parsing |
| DOM IDs | No missing or duplicate IDs found | Static inspection |
| Extraction | 10/10 | Synthetic fixtures: explicit, relative, invalid, ambiguous, absent, quoted/obsolete, course and multiline, multiple independent deadlines |
| Task productivity | 8/8 | Timed/all-day/completed overdue logic and bounded daily/weekly recurrence |
| PDF and OpenAlex wiring | 4 checks passed | Static integration checks only |
| Supabase RLS and security advisor | Previously verified | No advisor findings at last check; not a security certification |

## Release acceptance criteria (not yet executed)
- OTP delivery, expiry, resend and session recovery using configured email provider.
- Two distinct student accounts: confirm data isolation and cloud save conflict handling.
- Real student screenshot and PDF fixtures: manually label expected tasks, dates and times; record precision, recall and date/time accuracy; include no-deadline examples.
- Browser matrix: desktop/mobile, keyboard navigation, focus, screen reader, contrast, OCR/PDF download failures, slow network.
- Research endpoint connectivity, rate limits, errors, safe external URLs.
- Verify deployed origin, public privacy/terms notices, account deletion procedure, database backup/restore and production smoke tests.

The synthetic checks above are not a real-world model accuracy benchmark. No live production test is claimed.
