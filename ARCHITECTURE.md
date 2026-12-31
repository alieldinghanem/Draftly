# Design decisions
One Worker serves HTML, Quill and a same-origin API. The build embeds assets so the reviewer can run offline. Local Node adapts SQLite to the D1 statement interface. The service creates one workspace_docs table on first request.

Each row stores owner, title, Quill Delta operations, a small JSON map of grants, revision and update time. Three fixed users make the map practical. At scale, move grants to indexed rows. The browser decodes TXT as plain text. The API restricts accepted formatting and checks document access on reads and writes.

The actor header simulates identity. Authorization is enforced for that selected identity, but impersonation is intentional in this sandbox. Require verified sessions before real use.

Content and grant changes both increment the revision. A conditional update prevents a stale edit from silently replacing newer content or bypassing revocation. A conflict preserves the local draft for copying. There is no live synchronization or offline queue. Wait for Saved before closing.

A random workspace key in browser storage scopes API queries. The key acts as a bearer credential. Roles remain simulated within each workspace. The workspace_docs table replaces the original shared sandbox for new requests. PDF.js extracts text locally. Print CSS renders the edited document for A4.

Mammoth parses DOCX in the browser with external file access disabled. A detached template supplies text and selected formatting to Quill. The editor never inserts the converted HTML directly. The docx package builds new Word files from editor operations.
