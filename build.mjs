import { build } from "esbuild";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

rmSync("docs", { recursive: true, force: true });
mkdirSync("docs");
cpSync("public", "docs", { recursive: true });
cpSync("index.html", "docs/index.html");
await build({
  entryPoints: ["src/main.tsx"],
  outfile: "docs/app.js",
  bundle: true,
  minify: true,
  jsx: "automatic",
  target: "es2022",
  loader: { ".svg": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
// A böngésző tíz percig a régi fájlt adná: a tartalomból képzett jelölés miatt az újat kéri le.
const mark = (file) =>
  createHash("sha256").update(readFileSync(`docs/${file}`)).digest("hex").slice(0, 10);
writeFileSync(
  "docs/index.html",
  readFileSync("docs/index.html", "utf8").replace(/"(app\.(?:css|js))"/g, (_, f) => `"${f}?v=${mark(f)}"`),
);
