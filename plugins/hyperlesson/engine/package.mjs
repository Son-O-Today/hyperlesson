// Assemble one lesson for delivery and check the bundle (self-contained, allowed file types, sizes)
// plus the project's rule set (course.json "ruleset": quiz required, no interpunct).
//   node engine/package.mjs lessons/ko-01 [video.mp4]  ->  delivery/ko-01/{deck/, 퀴즈.md, ko-01.mp4}
import { cpSync, rmSync, mkdirSync, readdirSync, statSync, readFileSync, existsSync, copyFileSync } from "node:fs";
import { join, resolve, extname, basename, relative } from "node:path";
import { courseOf } from "./course.mjs";
import { rulesOf } from "./rulesets.mjs";
import { typeOf } from "./types.mjs";

const dir = resolve(process.argv[2]); const id = basename(dir);
const out = resolve(dir, "../../delivery", id);
const R = rulesOf(courseOf(dir));
const hasQuiz = existsSync(join(dir, "퀴즈.md"));
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(join(dir, "build/deck"), join(out, "deck"), { recursive: true });
if (hasQuiz) copyFileSync(join(dir, "퀴즈.md"), join(out, "퀴즈.md"));
if (process.argv[3]) copyFileSync(resolve(process.argv[3]), join(out, `${id}.mp4`));

const OK = new Set(["html", "js", "mjs", "css", "json", "txt", "vtt", "svg", "png", "jpg", "webp", "gif", "mp3", "m4a", "ogg", "wav", "mp4", "webm", "woff", "woff2", "ttf"]);
const problems = []; let files = 0, bytes = 0, depth = 0;
(function walk(d, lv) {
  depth = Math.max(depth, lv);
  for (const n of readdirSync(d)) {
    const f = join(d, n), st = statSync(f);
    if (st.isDirectory()) { walk(f, lv + 1); continue; }
    files++; bytes += st.size;
    const ext = extname(n).slice(1).toLowerCase(), rel = relative(out, f);
    if (!OK.has(ext)) problems.push(`type not allowed: ${rel}`);
    if (st.size > 8 * 1024 * 1024 && !["mp4", "webm"].includes(ext)) problems.push(`over 8MB: ${rel}`);
    if (["html", "js", "mjs", "css", "json"].includes(ext)) {
      let s = readFileSync(f, "utf8");
      // code shown on screen (pre, code) is lesson content, not a reference the browser fetches
      if (ext === "html") s = s.replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
      // a reference that the browser would fetch from outside the folder
      const ext_refs = s.match(/(?:src|href)\s*=\s*["']https?:\/\/[^"']+|url\(\s*["']?https?:\/\/[^)]+|@import\s+["']https?:\/\/[^"']+/g);
      if (ext_refs) problems.push(`external URL in ${rel}: ${ext_refs.slice(0, 3).join(" | ")}`);
    }
    if (R.noInterpunct && /·/.test(n)) problems.push(`interpunct in name: ${rel}`);
  }
})(join(out, "deck"), 1);
// source check and screen check must have passed (projects made before video types existed only get a note)
const gate = (name, label, cmd) => {
  let j = null; try { j = JSON.parse(readFileSync(join(dir, "build", name), "utf8")); } catch {}
  const msg = !j ? `${label} not run (${cmd})` : !j.ok ? `${label} has problems (${cmd})` : "";
  if (msg) (typeOf(courseOf(dir)).set ? problems : notes).push(msg);
};
const notes = [];
gate("verify.json", "source check", "node engine/verify.mjs");
gate("screen.json", "screen check", "node engine/screen.mjs");
if (R.quiz && !hasQuiz) problems.push("퀴즈.md missing (this rule set requires a quiz)");
if (R.noInterpunct && hasQuiz && /·/.test(readFileSync(join(out, "퀴즈.md"), "utf8"))) problems.push("interpunct in 퀴즈.md");
if (!existsSync(join(out, "deck/index.html"))) problems.push("deck/index.html missing");
// phones: iOS Safari enlarges the scaled-down slide text by itself unless this is set (found 2026-12-15, text spilled out of boxes)
for (const f of ["deck/index.html", "deck/composition/index.html"]) if (existsSync(join(out, f)) && !/text-size-adjust:\s*100%/.test(readFileSync(join(out, f), "utf8"))) problems.push(`no text-size-adjust in ${f}`);
if (files > 2000) problems.push(`too many files: ${files}`);
if (bytes > 300 * 1024 * 1024) problems.push(`bundle over 300MB`);
if (depth > 8) problems.push(`folders too deep: ${depth}`);
console.log(`${id}: deck ${files} files, ${(bytes / 1048576).toFixed(1)} MB, depth ${depth}`);
if (notes.length) console.log("NOTES:\n  " + notes.join("\n  "));
console.log(problems.length ? "PROBLEMS:\n  " + problems.join("\n  ") : "rules: all pass");
process.exitCode = problems.length ? 1 : 0;
