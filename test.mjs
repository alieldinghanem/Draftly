import assert from "node:assert/strict";
import { once } from "node:events";
import { fork } from "node:child_process";
const server = fork("local.mjs", [], {
  env: { ...process.env, DB_FILE: ":memory:" },
});
try {
  const [url] = await once(server, "message", {
    signal: AbortSignal.timeout(10000),
  });
  let id;
  const owner = crypto.randomUUID(),
    guest = crypto.randomUUID();
  async function call(space, op, fields = {}, status = 200) {
    const r = await fetch(url + "/api", {
      method: "POST",
      headers: { "X-Workspace": space, "Content-Type": "application/json" },
      body: JSON.stringify({ id, op, ...fields }),
    });
    const data = await r.json();
    assert.equal(r.status, status, JSON.stringify(data));
    return data;
  }
  const data = {
    title: "Brief",
    ops: [{ insert: "Test", attributes: { bold: true } }, { insert: "\n" }],
  };
  id = (await call(owner, "create", data)).id;
  await call(guest, "open", {}, 403);
  assert.equal((await call(owner, "list")).length, 1);
  const share = (role, version) => call(owner, "share", { role, version });
  const { token } = (await share("Viewer", 1)).acl;
  assert.equal(
    (await call(guest, "list", { keys: [token] }))[0].role,
    "Viewer",
  );
  assert.deepEqual((await call(guest, "open", { token })).body, data.ops);
  await call(guest, "save", { ...data, token, version: 2 }, 403);
  assert.equal((await share("Editor", 2)).acl.token, token);
  for (const op of ["delete", "share"])
    await call(guest, op, { role: "Viewer", version: 3, token }, 403);
  await call(guest, "save", { ...data, version: 3, token });
  await call(owner, "save", { ...data, version: 3 }, 409);
  await share("Restricted", 4);
  await call(guest, "open", { token }, 403);
  await call(guest, "save", { token, ...data, version: 5 }, 403);
  assert.equal((await call(guest, "list", { keys: [token] })).length, 0);
  assert.notEqual((await share("Editor", 5)).acl.token, token);
  await call(guest, "open", { token }, 403);
  await call(owner, "delete", { version: 6 });
  console.log("PASS: ownership, roles, conflict, revocation and rotation");
} finally {
  server.kill();
}

import app from "./dist/server/index.js";
import { adapter } from "./sqlite.mjs";
const DB = adapter(":memory:");
// Inject identity at the Worker boundary only. The local HTTP adapter strips identity headers.
async function invoke(uid, email, body, status = 200) {
  const headers = {
    "Content-Type": "application/json",
    "X-Workspace": crypto.randomUUID(),
  };
  if (uid) headers["oai-authenticated-user-id"] = uid;
  if (email) headers["oai-authenticated-user-email"] = email;
  const res = await app.fetch(
    new Request("https://example.org/api", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
    { DB },
  );
  const result = await res.json();
  assert.equal(res.status, status, JSON.stringify(result));
  return result;
}
const doc = { title: "Account test", ops: [{ insert: "Hello\n" }] };
const ownerCall = (body, status) =>
  invoke("one", "owner@example.org", body, status);
const { id } = await ownerCall({ op: "create", ...doc });
const address = "Person@example.org";
const recipient = (op, fields = {}, status) =>
  invoke("two", address.toLowerCase(), { id, op, ...fields }, status);
const grant = (role, version) =>
  ownerCall({ op: "grant", role, version, id, address });
await ownerCall(
  { op: "grant", role: "Viewer", address: "invalid", version: 1, id },
  400,
);
await grant("Viewer", 1);
assert.equal((await recipient("list"))[0].role, "Viewer");
assert.deepEqual((await recipient("open")).acl, {});
await recipient("save", { ...doc, version: 2 }, 403);
await invoke(null, null, { op: "open", id, email: address }, 403);
await invoke(
  "three",
  "other@example.org",
  { op: "open", id, email: address },
  403,
);
await grant("Editor", 2);
await recipient("save", { ...doc, title: "Edited", version: 3 });
assert.equal((await ownerCall({ op: "open", id })).title, "Edited");
await recipient("delete", { version: 4 }, 403);
await recipient(
  "grant",
  { version: 4, role: "Editor", address: "other@example.org" },
  403,
);
const link = await ownerCall({ op: "share", id, role: "Viewer", version: 4 });
assert.equal(
  (await recipient("open", { token: link.acl.token })).role,
  "Editor",
);
await ownerCall({ op: "share", id, role: "Restricted", version: 5 });
assert.equal((await recipient("open")).role, "Editor");
await grant("Remove", 6);
await recipient("open", {}, 403);
assert.equal((await recipient("list")).length, 0);
console.log(
  "PASS: simulated account identity, direct access, role change, link independence and removal",
);
