import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const server = spawn(process.execPath, ["local.mjs"], {
  env: { ...process.env, DB_FILE: ":memory:" },
});
try {
  await new Promise((r) => setTimeout(r, 600));
  let id;
  async function call(actor, op, fields = {}, status = 200) {
    const r = await fetch("http://127.0.0.1:8787/api", {
      method: "POST",
      headers: { actor, "content-type": "application/json" },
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
  console.log("PASS: access, formatting, conflict and revocation");
} finally {
  server.kill();
}
