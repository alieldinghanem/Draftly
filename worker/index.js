const users = ["Ali", "Sarah", "Omar"];
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (message, status = 400) => json({ message }, status);
const formats = {
  bold: [true],
  italic: [true],
  underline: [true],
  header: [1, 2],
  list: ["ordered", "bullet"],
};
function valid(ops) {
  return (
    Array.isArray(ops) &&
    ops.length > 0 &&
    ops.every(
      (o) =>
        typeof o?.insert === "string" &&
        (o.attributes === undefined ||
          (o.attributes &&
            typeof o.attributes === "object" &&
            !Array.isArray(o.attributes))) &&
        Object.keys(o).every((k) => ["insert", "attributes"].includes(k)) &&
        Object.entries(o.attributes || {}).every(
          ([k, v]) => Object.hasOwn(formats, k) && formats[k].includes(v),
        ),
    )
  );
}
export default {
  async fetch(req, { DB }) {
    const path = new URL(req.url).pathname;
    if (Object.hasOwn(files, path))
      return new Response(files[path], {
        headers: {
          "Content-Type":
            (path === "/"
              ? "text/html"
              : path.endsWith("js")
                ? "text/javascript"
                : "text/css") + "; charset=utf-8",
        },
      });
    if (path != "/api") return fail("Missing", 404);
    const space = req.headers.get("X-Workspace");
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(space))
      return fail("Reload to start your private demo.", 401);
    const user = req.headers.get("actor");
    if (!users.includes(user)) return fail("Choose a demo account", 401);
    try {
      const sql = (s, ...p) =>
        p.length ? DB.prepare(s).bind(...p) : DB.prepare(s);
      await sql(
        "CREATE TABLE IF NOT EXISTS workspace_docs(id TEXT PRIMARY KEY, space TEXT NOT NULL, owner TEXT,title TEXT,body TEXT,acl TEXT,version INTEGER,updated INTEGER)",
      ).run();
      const rights =
        "CASE WHEN owner=? THEN 'Owner' ELSE json_extract(acl,?) END";
      const args = [user, "$." + user];
      if (req.method === "GET")
        return json(
          (
            await sql(
              "SELECT id,title,owner,updated," +
                rights +
                " AS role FROM workspace_docs WHERE space=? AND " +
                rights +
                " IS NOT NULL ORDER BY updated DESC",
              ...args,
              space,
              ...args,
            ).all()
          ).results,
        );
      if (
        req.method !== "POST" ||
        !req.headers.get("content-type")?.startsWith("application/json")
      )
        return fail("Expected JSON");
      const raw = await req.text();
      if (raw.length > 200000) return fail("Document too large", 413);
      let b;
      try {
        b = JSON.parse(raw);
      } catch {
        return fail("Invalid JSON");
      }
      const { op, id, ops, title, version, target, role } = b || {};
      const body = JSON.stringify(ops);
      if (
        ["create", "save"].includes(op) &&
        (!valid(ops) ||
          body.length > 90000 ||
          typeof title !== "string" ||
          !title.trim() ||
          title.length > 120)
      )
        return fail(
          "Check title and formatting. Maximum 90,000 serialized characters.",
        );
      if (op === "create") {
        const key = crypto.randomUUID();
        await sql(
          "INSERT INTO workspace_docs VALUES(?,?,?,?,?,'{}',1,?)",
          key,
          space,
          user,
          title.trim(),
          body,
          Date.now(),
        ).run();
        return json({ id: key });
      }
      if (typeof id !== "string") return fail("Missing ID");
      const doc = await sql(
        "SELECT *," +
          rights +
          " AS role FROM workspace_docs WHERE space=? AND id=?",
        ...args,
        space,
        id,
      ).first();
      if (!doc?.role) return fail("No access. Return to workspace.", 403);
      delete doc.space;
      if (op === "open")
        return json({
          ...doc,
          body: JSON.parse(doc.body),
          acl: doc.role === "Owner" ? JSON.parse(doc.acl) : {},
        });
      let query;
      if (
        op === "share" &&
        doc.role === "Owner" &&
        users.includes(target) &&
        target !== user &&
        ["Viewer", "Editor", null].includes(role)
      ) {
        const acl = JSON.parse(doc.acl);
        if (role) acl[target] = role;
        else delete acl[target];
        query = sql(
          "UPDATE workspace_docs SET acl=?,version=version+1 WHERE id=? AND version=?",
          JSON.stringify(acl),
          id,
          version,
        );
      } else if (op === "save" && doc.role !== "Viewer") {
        query = sql(
          "UPDATE workspace_docs SET title=?,body=?,updated=?,version=version+1 WHERE id=? AND version=?",
          title.trim(),
          body,
          Date.now(),
          id,
          version,
        );
      } else if (op === "delete" && doc.role === "Owner")
        query = sql(
          "DELETE FROM workspace_docs WHERE id=? AND version=?",
          id,
          version,
        );
      else return fail("Permission denied", 403);
      if (version !== doc.version || !(await query.run()).meta.changes)
        return fail("A newer revision exists. Your edits are still here.", 409);
      return json({ version: version + 1 });
    } catch (e) {
      console.error(e.message);
      return fail("Storage unavailable. Try again.", 500);
    }
  },
};
