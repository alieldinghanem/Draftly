# AI workflow
ChatGPT proposed a React, FastAPI and Postgres design. The candidate selected permissions and conflict detection as priorities. Codex generated the implementation, test cases, documentation and captioned walkthrough. The implementation switched to a single JavaScript Worker with SQLite-compatible storage to reduce deployment steps. Quill replaced TipTap and import started with TXT before adding selectable PDF text and Word documents.

Verification used a local Node API test and automated Chromium sessions. The API test checks a denied read, rejected viewer write, editor save, preserved formatting, stale revision rejection and revocation. Two tabs exercised the copy recovery path. A TXT import was checked in the editor. An anonymous Chromium session on the hosted site imported a TXT file, edited it, reloaded the page, reopened it and verified the downloaded text. Live API tests confirmed viewer restrictions, revocation and a 409 response for the stale concurrent write.

Additional checks cover simultaneous writes, deletion, invalid formatting, permission changes and access after revocation. Chromium checks exercised layouts from 320 to 1440 pixels and verified the export filename and text payload. A follow-up test verified the downloaded file on disk.

Tested PDF text import, editing, persistence, print-to-PDF text extraction and isolation between browser contexts. API tests also exercise cross-workspace denial.

The Word round-trip test generated a DOCX, edited it in Chromium, parsed the exported bytes with python-docx, verified heading, text styles and revised content, then reopened the export. The walkthrough uses captioned captures from an automated browser session.

The candidate identified the limitations of predefined users. Codex replaced role switching with revocable links and tested separate browser contexts. Testing caught a same-tab link navigation issue and prompted a hash change handler.

Account tests use simulated gateway identities in the automated suite. These tests cover recipient matching, unauthorized edits, grant removal and link interaction. Two live authenticated accounts were not available for a full sign-in round trip.
