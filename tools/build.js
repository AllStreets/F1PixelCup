#!/usr/bin/env node
// The site has no bundler: what is in the tree is what gets served.
// "Build" here means checking that the tree is servable from a clean checkout:
// every top-level script parses, and every local script and stylesheet the
// pages point at exists. Exits non-zero if anything is wrong.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.join(__dirname, "..");
const problems = [];

const scripts = fs.readdirSync(root).filter((f) => f.endsWith(".js"));
for (const f of scripts) {
  const r = spawnSync(process.execPath, ["--check", path.join(root, f)], { encoding: "utf8" });
  if (r.status !== 0) problems.push(`${f} does not parse:\n${r.stderr}`);
}

const pages = fs.readdirSync(root).filter((f) => f.endsWith(".html"));
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)=["']([^"']+)["']/g)) {
    const ref = m[1].split(/[?#]/)[0];
    if (ref === "" || ref.startsWith("data:") || /^([a-z]+:)?\/\//i.test(ref)) continue;
    if (!fs.existsSync(path.join(root, ref))) problems.push(`${page} points at ${ref}, which is not in the tree`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`build ok: ${scripts.length} scripts parse, ${pages.length} pages resolve their local files`);
