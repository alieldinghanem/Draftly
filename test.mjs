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
