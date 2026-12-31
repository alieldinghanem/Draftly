# Draftly
Use Node 24 and Bash (Git Bash on Windows). Install the document libraries with the command below. No keys or paid services. Quill 2.0.3 and its Snow theme are vendored under their included licenses.

Run from the extracted project directory.

```sh
npm ci --omit=optional --ignore-scripts
bash scripts/build.sh
node scripts/validate-artifact.mjs
node test.mjs
node local.mjs
```

Open http://127.0.0.1:8787 and use two separate browser profiles. Tests start an isolated in-memory server on a temporary port. Local data stays in local.sqlite. Rebuild and restart after changes.

1. Create a document and wait for Saved. Open Share, select Viewer and copy the link.
2. Open it in a private window or a second browser profile. Verify read-only access. Return to the workspace to see Shared with me.
3. As owner, choose Editor. Reopen the link as recipient, save an edit, then edit the older owner tab to test Save my copy.
4. Reopen the original as owner and select Restricted. The old link no longer opens the document, even after sharing again.

Plain text import supports nonempty UTF-8 .txt files up to 40,000 bytes. The serialized editor operations limit is 90,000 characters. Use only fictitious data. Anyone holding an active link can use its access level.

## Reviewer shortcuts
Use Interview.txt for import. Export TXT downloads plain text without rich formatting. Undo and Redo apply to the current editing session. If the connection fails, keep the tab open and click Save after reconnecting.

## Deployment
The hosted Worker uses a D1 binding named DB. Sites publication runs separately from GitHub. A push to main alone does not publish the app. Guest ownership follows browser storage. Signed-in ownership follows the hosted identity. Only use sample content.

## PDF and visitor privacy
Use Import file for selectable PDF text up to 5 MB, 30 pages and 40,000 extracted characters. PDF.js runs in the browser. Text order can change, and images, original layout, scanned pages and encrypted PDFs are unsupported. Choose Save as PDF, then select Save as PDF in the browser print dialog. Disable browser headers and footers for clean A4 output.

Each browser profile has an independent demo workspace. Use separate profiles to test sharing. Clearing site data loses the workspace key. Old shared sandbox documents are excluded from this version.

## Word documents
Use Import file for an unlocked .docx up to 2 MB. Edit the extracted text and choose Export Word. Names, simple headings, bold, italic, underline and single-level lists are supported. Images, original pagination, complex tables, comments, tracked changes, macros and legacy .doc files are outside scope. The same serialized editor limit applies to all formats.

## Account sharing on the hosted site
Sign in with ChatGPT before creating a document for cross-device ownership. Guests can use the editor and share from their browser. Guest documents stay separate and reappear after sign-out in the same profile. Use a private browser window on a shared device.

Choose Share, enter the exact email shown on the recipient's signed-in Draftly account, choose Viewer or Editor and select Grant access. The recipient signs in and opens Shared with me after refreshing the workspace. There is no notification email. Change the role or choose Remove in People with access. Direct grants and link grants are independent, with the higher role taking precedence. To revoke all access, remove the address and set link access to Restricted. Copies already downloaded cannot be withdrawn.

Local execution supports guest mode and shared links. Sign-in requires the hosted identity gateway. Tests simulate signed identities at the Worker boundary. Local HTTP strips identity headers. Never deploy this Worker behind an untrusted identity proxy.
