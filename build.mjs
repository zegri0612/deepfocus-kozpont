import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";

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
