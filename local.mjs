import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import app from "./dist/server/index.js";
const db = new DatabaseSync(process.env.DB_FILE || "local.sqlite");
const DB = {
  prepare(sql) {
    const q = db.prepare(sql);
    let params = [];
    return {
      bind(...p) {
        params = p;
        return this;
      },
      first: () => q.get(...params),
      all: () => ({ results: q.all(...params) }),
      run: () => ({ meta: q.run(...params) }),
    };
  },
};
const server = createServer(async (req, res) => {
  const data = [];
  for await (const chunk of req) data.push(chunk);
  const response = await app.fetch(
    new Request("http://localhost" + req.url, {
      method: req.method,
      headers: req.headers,
      body: data.length ? Buffer.concat(data) : undefined,
    }),
    { DB },
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
});
server.listen(process.send ? 0 : 8787, "127.0.0.1", () => {
  const url = "http://127.0.0.1:" + server.address().port;
  if (process.send) process.send(url);
  else console.log("Draftly running at " + url);
});
