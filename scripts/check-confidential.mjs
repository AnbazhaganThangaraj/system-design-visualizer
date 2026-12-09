// Fails the build if private "Work projects" content ended up in dist/.
// 1. Every private content file carries a marker string; it must never appear in the build.
// 2. On your machine, terms listed in <private folder>/forbidden-terms.txt are checked too.
//    (The list lives in the private folder so the public repo never names them.)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const flag = (process.env.WORK_PROJECTS || "").toLowerCase();
if (flag === "on") {
  console.log(
    "check-confidential: WORK_PROJECTS=on, private content is included on purpose. Never deploy this build.",
  );
  process.exit(0);
}

const MARKER = ["WORK", "PRIVATE", "CONTENT"].join("-");
const terms = [MARKER];
const dir = resolve(process.env.WORK_PROJECTS_DIR || "../private-notes/work");
const termsFile = join(dir, "forbidden-terms.txt");
if (existsSync(termsFile)) {
  for (const line of readFileSync(termsFile, "utf8").split("\n")) {
    const t = line.trim();
    if (t && !t.startsWith("#")) terms.push(t);
  }
}

const files = [];
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|mjs|css|html|json|map|txt|svg)$/.test(name)) files.push(p);
  }
};
if (!existsSync("dist")) {
  console.error("check-confidential: no dist/ folder. Run it after vite build.");
  process.exit(1);
}
walk("dist");

const hits = [];
for (const f of files) {
  const text = readFileSync(f, "utf8").toLowerCase();
  terms.forEach((t, i) => {
    if (text.includes(t.toLowerCase()))
      hits.push(`${f}: ${i === 0 ? "private content marker" : `forbidden term #${i}`}`);
  });
}
if (hits.length) {
  console.error("check-confidential: private content found in the build:\n  " + hits.join("\n  "));
  process.exit(1);
}
console.log(
  `check-confidential: OK (${files.length} files, ${terms.length} term${terms.length === 1 ? "" : "s"} checked)`,
);
