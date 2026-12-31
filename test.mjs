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
  const space = crypto.randomUUID();
  async function call(actor, op, fields = {}, status = 200) {
    const r = await fetch(url + "/api", {
      method: "POST",
      headers: {
        "X-Workspace": space,
        actor,
        "content-type": "application/json",
      },
      body: JSON.stringify({ op, id, ...fields }),
    });
    assert.equal(r.status, status);
    return r.json();
  }
  const draft = {
    title: "Brief",
    ops: [{ insert: "Plan", attributes: { bold: true } }, { insert: "\n" }],
  };
  id = (await call("Ali", "create", draft)).id;
  for (const op of ["open", "delete", "save", "share"]) {
    const r = await fetch(url + "/api", {
      method: "POST",
      headers: {
        "X-Workspace": crypto.randomUUID(),
        actor: "Ali",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        op,
        id,
        version: 1,
        ...draft,
        target: "Sarah",
        role: "Editor",
      }),
    });
    assert.equal(r.status, 403);
  }
  await call("Sarah", "open", {}, 403);
  await call("Ali", "share", { target: "Sarah", role: "Viewer", version: 1 });
  await call("Sarah", "save", { ...draft, version: 2 }, 403);
  await call("Ali", "share", { target: "Sarah", role: "Editor", version: 2 });
  assert.deepEqual((await call("Sarah", "open")).body, draft.ops);
  await call("Sarah", "save", { ...draft, title: "Latest", version: 3 });
  await call("Ali", "save", { ...draft, version: 3 }, 409);
  assert.equal((await call("Ali", "open")).title, "Latest");
  await call("Ali", "share", { target: "Sarah", role: null, version: 4 });
  await call("Sarah", "open", {}, 403);
  await call("Sarah", "save", { ...draft, version: 5 }, 403);
  await call("Ali", "share", { target: "Omar", role: "Editor", version: 5 });
  await call("Omar", "delete", { version: 6 }, 403);
  await call(
    "Omar",
    "share",
    { target: "Sarah", role: "Editor", version: 6 },
    403,
  );
  await call("Ali", "create", { ...draft, title: "  " }, 400);
  await call(
    "Ali",
    "create",
    { ...draft, ops: [{ insert: "x", attributes: { link: "bad" } }] },
    400,
  );
  const writes = await Promise.all(
    ["Ali", "Omar"].map((actor) =>
      fetch(url + "/api", {
        method: "POST",
        headers: {
          "X-Workspace": space,
          actor,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          ...draft,
          op: "save",
          id,
          title: actor,
          version: 6,
        }),
      }),
    ),
  );
  assert.deepEqual(writes.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    (await call("Ali", "open")).title,
    writes[0].ok ? "Ali" : "Omar",
  );
  await call("Ali", "delete", { version: 7 });
  await call("Ali", "open", {}, 403);
  console.log(
    "PASS: validation, simultaneous writes, owner controls and deletion",
  );
  console.log("PASS: access, formatting, conflict and revocation");
} finally {
  server.kill();
}
