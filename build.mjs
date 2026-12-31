import { existsSync } from "node:fs";
import { createRequire } from "node:module";
const resolve = createRequire(import.meta.url).resolve;
import { readFileSync as read, appendFileSync } from "node:fs";
const files = { "/": read("index.html", "utf8") };
for (const name of ["quill.js", "quill.snow.css"])
  files["/" + name] = read(name, "utf8");
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  files["/" + f] = read(resolve("pdfjs-dist/build/" + f), "utf8");
files["/docx.mjs"] = read("node_modules/docx/dist/index.mjs", "utf8");
files["/mammoth.js"] = read(
  "node_modules/mammoth/mammoth.browser.min.js",
  "utf8",
);
if (existsSync("Draftly-Final.mp4"))
  files.video = read("Draftly-Final.mp4").toString("base64");
appendFileSync(
  "dist/server/index.js",
  "\nconst files=" + JSON.stringify(files),
);
