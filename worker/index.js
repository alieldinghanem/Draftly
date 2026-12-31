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
    try {
      const sql = (s, ...p) =>
        p.length ? DB.prepare(s).bind(...p) : DB.prepare(s);
      await sql(
        "CREATE TABLE IF NOT EXISTS workspace_docs(id TEXT PRIMARY KEY, space TEXT NOT NULL, owner TEXT,title TEXT,body TEXT,acl TEXT,version INTEGER,updated INTEGER)",
      ).run();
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
      const { op, id, ops, title, version, token, role } = b || {};
      if (op === "list") {
        const keys = Array.isArray(b.keys)
          ? b.keys.filter((x) => typeof x === "string").slice(-200)
          : [];
        return json(
          (
            await sql(
              `SELECT id,title,updated,CASE WHEN space=? THEN 'Owner' ELSE json_extract(acl,'$.role') END AS role FROM workspace_docs WHERE space=? OR json_extract(acl,'$.token') IN (SELECT value FROM json_each(?)) ORDER BY updated DESC`,
              space,
              space,
              JSON.stringify(keys),
            ).all()
          ).results,
        );
      }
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
          "Owner",
          title.trim(),
          body,
          Date.now(),
        ).run();
        return json({ id: key });
      }
      if (typeof id !== "string") return fail("Missing ID");
      const doc = await sql(
        "SELECT * FROM workspace_docs WHERE id=?",
        id,
      ).first();
      const acl = JSON.parse(doc?.acl || "{}");
      const owner = doc?.space === space;
      if (
        !doc ||
        (!owner &&
          !(
            typeof token === "string" &&
            token &&
            acl.token === token &&
            ["Viewer", "Editor"].includes(acl.role)
          ))
      )
        return fail("This link is invalid or access was removed.", 403);
      doc.role = owner ? "Owner" : acl.role;
      delete doc.space;
      delete doc.owner;
      if (op === "open")
        return json({
          ...doc,
          body: JSON.parse(doc.body),
          acl: owner && acl.token ? acl : {},
        });
      let query;
      if (
        op === "share" &&
        owner &&
        ["Restricted", "Viewer", "Editor"].includes(role)
      ) {
        const acl =
          role === "Restricted"
            ? {}
            : { role, token: JSON.parse(doc.acl).token || crypto.randomUUID() };
        doc.changed = acl;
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
      return json({ version: version + 1, acl: doc.changed });
    } catch (e) {
      console.error(e.message);
      return fail("Storage unavailable. Try again.", 500);
    }
  },
};
