import { adapter } from "./sqlite.mjs";
import { createServer } from "node:http";
import app from "./dist/server/index.js";
const DB = adapter(process.env.DB_FILE || "local.sqlite");
const server = createServer(async (req, res) => {
  const data = [];
  for await (const chunk of req) data.push(chunk);
  delete req.headers["oai-authenticated-user-id"];
  delete req.headers["oai-authenticated-user-email"];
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
