import { readFileSync as read, appendFileSync } from "node:fs";
const files = { "/": read("index.html", "utf8") };
for (const name of ["quill.js", "quill.snow.css"])
  files["/" + name] = read(name, "utf8");
appendFileSync(
  "dist/server/index.js",
  "\nconst files=" + JSON.stringify(files),
);
