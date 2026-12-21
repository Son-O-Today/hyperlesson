// Machine check of the built slides before a person or the reviewer looks at them.
//   node engine/screen.mjs courses/<course>/lessons/<id> [--static]     exit 1 when there is an error
// 1. static: font sizes written in px in lesson.mjs must not be under the minimum (24px on 1920x1080;
//    course.json "screen": { "minFont": 22 } changes it)
// 2. `hyperframes check` on build/render: lint, runtime errors, text that overflows or overlaps, contrast,
//    sampled at the middle and the end of every slide. --static skips this part (no browser).
// Errors stop the lesson; warnings are listed for the reviewer. course.json "screen": { "ignore": ["code", ...] }
// hides findings by code. Writes lessons/<id>/build/screen.json
// Needs build/timing.json and build/render/ (run engine/build.mjs first).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { runNode } from "./sys.mjs";
import { courseOf, hfVersion } from "./course.mjs";

const dir = resolve(process.argv[2] || ".");
const C = courseOf(dir), opt = C.screen || {};
const MIN = opt.minFont ?? 24;
// findings that say nothing about a slide deck
const IGNORE = new Set([
  "audio_none",
  "composition_file_too_large", // build.mjs always writes the whole lesson as one index.html (over 300 lines in every deck); the author edits lesson.mjs
  "first_frame_empty", // runtime/animator.js fades every slide in from opacity 0 at 0 s, so frame 0 is the background in every deck
  ...(opt.ignore || []),
]);
const P = [], W = [], findings = [];

// ---------- 1. static ----------
const L = (await import(pathToFileURL(join(dir, "lesson.mjs")).href + `?t=${Date.now()}`)).default;
const small = new Map();
const scan = (text, at) => { for (const m of String(text || "").matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)) if (+m[1] < MIN) small.set(`${at} ${m[1]}px`, (small.get(`${at} ${m[1]}px`) || 0) + 1); };
scan(L.css, "css");
for (const s of L.slides || []) scan(s.html, s.id);
for (const [k, n] of small) P.push(`글자가 ${MIN}px보다 작음: ${k}${n > 1 ? ` (${n}곳)` : ""}`);

// ---------- 2. hyperframes check ----------
let ran = false, raw = null;
if (!process.argv.includes("--static")) {
  const render = join(dir, "build", "render");
  if (!existsSync(render) || !existsSync(join(dir, "build", "timing.json"))) throw new Error("build/render 또는 timing.json 없음: node engine/build.mjs 먼저");
  const T = JSON.parse(readFileSync(join(dir, "build", "timing.json"), "utf8"));
  let t0 = 0; const at = [], spans = [];
  for (const s of T.slides) {
    at.push(+(t0 + s.duration / 2).toFixed(2), +(t0 + Math.max(0.1, s.duration - 0.4)).toFixed(2));
    spans.push({ id: s.id, from: t0, to: t0 + s.duration });
    t0 += s.duration;
  }
  const slideAt = (t) => (spans.find((x) => t >= x.from - 0.01 && t < x.to) || spans.at(-1) || {}).id || "";
  const ver = hfVersion(dir);
  console.log(`hyperframes@${ver} check: ${at.length}곳 (슬라이드 ${T.slides.length}장의 중간과 끝)`);
  let out = "";
  try { out = runNode("npx", ["-y", `hyperframes@${ver}`, "check", "--json", "--no-cache", "--at", at.join(","), "--budget", "8m"], { cwd: render, stdio: ["ignore", "pipe", "inherit"], maxBuffer: 256 * 1024 * 1024 }).toString(); }
  catch (e) { out = (e.stdout || "").toString(); if (!out.trim()) throw new Error(`hyperframes check 실행 실패: ${e.message}`); }
  const a = out.search(/^\{/m), b = out.lastIndexOf("}");
  try { raw = JSON.parse(out.slice(a, b + 1)); } catch { throw new Error(`hyperframes check 결과를 읽지 못함:\n${out.slice(0, 400)}`); }
  ran = true;
  const seen = new Map();
  for (const [section, v] of Object.entries(raw)) {
    if (!v || !Array.isArray(v.findings)) continue;
    for (const f of v.findings) {
      if (IGNORE.has(f.code) || f.severity === "info") continue;
      const times = f.times || (f.time != null ? [f.time] : []);
      const slides = [...new Set(times.map(slideAt).filter(Boolean))];
      const key = `${section}/${f.code}/${f.selector || ""}/${f.message}`;
      if (seen.has(key)) { const o = seen.get(key); o.slides = [...new Set([...o.slides, ...slides])]; continue; }
      const o = { section, code: f.code, severity: f.severity, slides, selector: f.selector || "", message: f.message || "", fix: f.fixHint || "", file: f.sourceFile || "" };
      seen.set(key, o); findings.push(o);
    }
  }
  for (const f of findings) (f.severity === "error" ? P : W).push(`[${f.section}] ${f.code}${f.slides.length ? ` (${f.slides.slice(0, 6).join(", ")})` : ""}${f.selector ? ` ${f.selector}` : ""}: ${f.message}${f.fix ? `\n      고치는 법: ${f.fix}` : ""}`);
}

const ok = !P.length;
writeFileSync(join(dir, "build", "screen.json"), JSON.stringify({ ok, at: new Date().toISOString(), ran, minFont: MIN, problems: P, warnings: W, findings }, null, 2));
if (W.length) console.log(`주의 ${W.length}건:\n  ` + W.join("\n  "));
console.log(ok ? `화면 검사 통과${ran ? "" : " (글자 크기만 봄, 브라우저 검사는 건너뜀)"}` : `문제 ${P.length}건:\n  ` + P.join("\n  "));
process.exitCode = ok ? 0 : 1;
