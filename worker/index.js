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
    if (path === "/walkthrough.mp4" && files.video) {
      const data = Uint8Array.from(atob(files.video), (c) => c.charCodeAt(0));
      const range = req.headers.get("Range")?.match(/^bytes=(\d+)-(\d*)$/);
      const start = range ? Number(range[1]) : 0;
      const end = range?.[2]
        ? Math.min(Number(range[2]), data.length - 1)
        : data.length - 1;
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": "bytes */" + data.length },
        });
      const headers = {
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Length": String(end - start + 1),
      };
      if (range)
        headers["Content-Range"] =
          "bytes " + start + "-" + end + "/" + data.length;
      return new Response(
        req.method === "HEAD" ? null : data.slice(start, end + 1),
        { status: range ? 206 : 200, headers },
      );
    }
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
    const uid = req.headers.get("oai-authenticated-user-id");
    const email = uid
      ? req.headers.get("oai-authenticated-user-email")?.trim().toLowerCase() ||
        ""
      : "";
    const guest = req.headers.get("X-Workspace");
    const space = uid ? "account:" + uid : guest;
    if (!uid && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(space))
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
      if (op === "profile")
        return json({ email, signedIn: !!uid, local: !!DB.local });
      if (
        b?.session !== undefined &&
        b.session !== (uid ? email || "signed" : "guest")
      )
        return fail("Account changed. Reload this tab before continuing.", 403);
      if (op === "list") {
        const keys = Array.isArray(b.keys)
          ? b.keys.filter((x) => typeof x === "string").slice(-200)
          : [];
        const rows = await sql(
          `WITH accessible AS (
 SELECT id,title,updated,space=? AS owned,
 (SELECT json_extract(value,'$.role') FROM json_each(workspace_docs.acl,'$.people') WHERE json_extract(value,'$.email')=? LIMIT 1) AS direct,
 CASE WHEN json_extract(acl,'$.token') IN (SELECT value FROM json_each(?)) THEN json_extract(acl,'$.role') END AS via
 FROM workspace_docs)
 SELECT id,title,updated,CASE WHEN owned THEN 'Owner' WHEN direct='Editor' OR via='Editor' THEN 'Editor' ELSE 'Viewer' END AS role
 FROM accessible WHERE owned OR direct IS NOT NULL OR via IS NOT NULL ORDER BY updated DESC`,
          space,
          email,
          JSON.stringify(keys),
        ).all();
        return json(rows.results);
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
      const people = acl.people || [];
      const direct = email && people.find((x) => x.email === email)?.role;
      const via =
        typeof token === "string" && token && acl.token === token && acl.role;
      if (!doc || (!owner && !direct && !via))
        return fail(
          "Access unavailable. Sign in with the invited email or request a new link.",
          403,
        );
      doc.role = owner
        ? "Owner"
        : direct === "Editor" || via === "Editor"
          ? "Editor"
          : "Viewer";
      delete doc.space;
      delete doc.owner;
      if (op === "open")
        return json({
          ...doc,
          body: JSON.parse(doc.body),
          acl: owner ? acl : {},
        });
      let query;
      if (owner && (op === "share" || op === "grant")) {
        let next;
        if (op === "grant") {
          const address =
            typeof b.address === "string" ? b.address.trim().toLowerCase() : "";
          if (
            !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) ||
            address.length > 254 ||
            address === email ||
            !["Viewer", "Editor", "Remove"].includes(role)
          )
            return fail("Choose another valid email and role.");
          const recipients = people.filter((p) => p.email !== address);
          if (role !== "Remove") recipients.push({ email: address, role });
          if (recipients.length > 50)
            return fail("Up to 50 recipients per document.");
          next = { ...acl, people: recipients };
        } else {
          if (!["Restricted", "Viewer", "Editor"].includes(role))
            return fail("Invalid role.");
          next =
            role === "Restricted"
              ? { people }
              : { people, role, token: acl.token || crypto.randomUUID() };
        }
        doc.changed = next;
        query = sql(
          "UPDATE workspace_docs SET acl=?,version=version+1 WHERE id=? AND version=?",
          JSON.stringify(next),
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
