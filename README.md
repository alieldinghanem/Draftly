# Draftly
Use Node 24 and Bash (Git Bash on Windows). Install PDF.js with the command below. No keys or paid services. Quill 2.0.3 and its Snow theme are vendored under their included licenses.

Run from the extracted project directory.

```sh
npm ci --omit=optional --ignore-scripts
bash scripts/build.sh
node scripts/validate-artifact.mjs
node test.mjs
node local.mjs
```

Open http://127.0.0.1:8787 and use two tabs. Tests start an isolated in-memory server on a temporary port. Local data stays in local.sqlite. Rebuild and restart after changes.

1. Create a brief as Ali. Apply a heading and a list. Wait for Saved.
2. Share with Sarah as Viewer. Select Sarah in tab two and open Shared with me. Confirm read-only mode.
3. Promote Sarah to Editor. Reopen both tabs’ documents. Save as Sarah first, then edit as Ali. Choose Save my copy after the conflict.
4. Return to the workspace to change users. Omar has no access until invited. Reopen after role changes.

Plain text import supports nonempty UTF-8 .txt files up to 40,000 bytes. The serialized editor operations limit is 90,000 characters. Use only fictitious data. Anyone with site access can select any demo identity.

## Reviewer shortcuts
Use Interview.txt for import. Export TXT downloads plain text without rich formatting. Undo and Redo apply to the current editing session. If the connection fails, keep the tab open and click Save after reconnecting.

## Deployment
The hosted Worker uses a D1 binding named DB. Sites publication runs separately from GitHub. A push to main alone does not publish the app. The demo uses simulated users. Only use sample content.

## PDF and visitor privacy
Use Import PDF / TXT for selectable PDF text up to 5 MB, 30 pages and 40,000 extracted characters. PDF.js runs in the browser. Text order can change, and images, original layout, scanned pages and encrypted PDFs are unsupported. Choose Save as PDF, then select Save as PDF in the browser print dialog. Disable browser headers and footers for clean A4 output.

Each browser profile has an independent demo workspace. Use two tabs in the same profile for sharing. Clearing site data loses the workspace key. Old shared sandbox documents are excluded from this version.
