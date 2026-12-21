// Progress of every lesson in every course (or one course).
//   node engine/status.mjs [course]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const courses = (process.argv[2] ? [process.argv[2]] : readdirSync(join(ROOT, "courses"))).filter((c) => existsSync(join(ROOT, "courses", c, "course.json")));
const has = (...p) => existsSync(join(...p));
const ok = (d, n) => { try { return JSON.parse(readFileSync(join(d, "build", n), "utf8")).ok === true; } catch { return false; } };
for (const c of courses) {
  const C = JSON.parse(readFileSync(join(ROOT, "courses", c, "course.json"), "utf8"));
  console.log(`\n${C.title || c} (${c})`);
  console.log("  강      개요  작성  대조  음성  화면  검수  퀴즈  렌더  납품  메모");
  const ld = join(ROOT, "courses", c, "lessons");
  const ids = new Set([...(existsSync(ld) ? readdirSync(ld) : []), ...(C.lessons || []).map((l) => l.id)]);
  for (const id of [...ids].sort()) {
    const d = join(ld, id);
    const st = has(d, "state.json") ? JSON.parse(readFileSync(join(d, "state.json"), "utf8")) : {};
    const mark = (b) => (b ? "  O  " : "  .  ");
    const row = [
      has(d, "OUTLINE.md") || has(d, "lesson.mjs"),
      has(d, "lesson.mjs"),
      ok(d, "verify.json"),
      has(d, "build", "timing.json"),
      ok(d, "screen.json"),
      st.reviewApproved === true,
      has(d, "퀴즈.md"),
      has(d, "build", `${id}.mp4`),
      has(ROOT, "courses", c, "delivery", id, "deck", "index.html"),
    ];
    console.log(`  ${id.padEnd(7)}${row.map(mark).join(" ")} ${st.note || ""}`);
  }
}
