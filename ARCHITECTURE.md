# Design decisions
One Worker serves HTML, Quill and a same-origin API. The build embeds assets so the reviewer can run offline. Local Node adapts SQLite to the D1 statement interface. The service creates one workspace_docs table on first request.

Each row stores owner, title, Quill Delta operations, a JSON link policy, revision and update time.  The browser decodes TXT as plain text. The API restricts accepted formatting and checks document access on reads and writes.

The browser workspace key identifies the owner. Each shared document has a random token in the URL fragment. The recipient sends it to the API and remembers it locally for Shared with me. The server checks the current access level on every request. Restricting access removes the token. Reopening sharing generates a fresh one. Previous downloads cannot be recalled.

Content and grant changes both increment the revision. A conditional update prevents a stale edit from silently replacing newer content or bypassing revocation. A conflict preserves the local draft for copying. There is no live synchronization or offline queue. Wait for Saved before closing.

A random workspace key in browser storage scopes API queries. The key acts as a bearer credential. Keep the workspace key private. Clearing browser data loses owner access. The workspace_docs table replaces the original shared sandbox for new requests. PDF.js extracts text locally. Print CSS renders the edited document for A4.

Mammoth parses DOCX in the browser with external file access disabled. A detached template supplies text and selected formatting to Quill. The editor never inserts the converted HTML directly. The docx package builds new Word files from editor operations.

## Hosted accounts
The hosting gateway supplies an authenticated user ID for ownership and an email for direct grants. Browser-supplied email fields identify recipients only. The API matches the current authenticated email to a per-document grant list and never returns this list to non-owners. Grant changes increment the document revision. A strong link role still applies to anyone with the link. No mail service or password database is configured.
