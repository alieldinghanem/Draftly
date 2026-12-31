# AI workflow
ChatGPT proposed a React, FastAPI and Postgres design. The candidate selected permissions and conflict detection as priorities. Codex generated the implementation, test cases, documentation and captioned walkthrough. The implementation switched to a single JavaScript Worker with SQLite-compatible storage to reduce deployment steps. Quill replaced TipTap and import was limited to TXT.

Verification used a local Node API test and automated Chromium sessions. The API test checks a denied read, rejected viewer write, editor save, preserved formatting, stale revision rejection and revocation. Two tabs exercised the copy recovery path. A TXT import was checked in the editor. Hosted database behavior and anonymous reviewer access require separate checks.

Additional checks cover simultaneous writes, deletion, invalid formatting, permission changes and access after revocation. Chromium checks exercised layouts from 320 to 1440 pixels and verified the export filename and text payload. The automated browser did not verify a completed download to disk.
