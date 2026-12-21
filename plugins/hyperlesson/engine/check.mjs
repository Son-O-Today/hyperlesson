// Check one lesson before building it. The hook runs this after every edit of lesson.mjs.
//   node engine/check.mjs courses/<course>/lessons/<id>        exit 1 when a rule is broken
// Rules come from the delivery rules (first slide goals, last slide review, no outside URL, no interpunct)
// and from the engine (every cue names a spoken line, every asset exists, Lottie files are JSON).
import { existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { courseOf } from "./course.mjs";
import { rulesOf } from "./rulesets.mjs";

const dir = resolve(process.argv[2] || ".");
const file = join(dir, "lesson.mjs");
if (!existsSync(file)) { console.error(`lesson.mjs 없음: ${dir}`); process.exit(1); }
let L;
try { L = (await import(pathToFileURL(file).href + `?t=${Date.now()}`)).default; }
catch (e) { console.error(`lesson.mjs를 읽지 못함: ${e.message}`); process.exit(1); }

const P = [], W = [];
const R = rulesOf(courseOf(dir)); // content rules of this project (course.json "ruleset")
const slides = L.slides || [];
if (!slides.length) P.push("slides가 비어 있음");
const tag = (s) => `${s.id} ${s.label || ""}`;
if (slides.length) {
  if (R.goalFirst && !/목표|goal/i.test(tag(slides[0]))) P.push(`첫 장이 학습목표가 아님 (${slides[0].id})`);
  if (R.reviewLast && !/복습|정리|review/i.test(tag(slides.at(-1)))) P.push(`마지막 장이 복습 정리가 아님 (${slides.at(-1).id})`);
}
const seen = new Set();
const domIds = new Map();
const URL_RE = /https?:\/\/[^\s"'`)]+/g;
const DOT = R.noInterpunct ? /·/ : /(?!)/;
if (L.css && L.css.match(URL_RE)) P.push(`css에 외부 URL: ${L.css.match(URL_RE).slice(0, 2).join(", ")}`);
if (DOT.test(`${L.title}${L.subtitle || ""}`)) P.push("제목에 가운뎃점(·)");

for (const s of slides) {
  if (seen.has(s.id)) P.push(`slide id 중복: ${s.id}`); seen.add(s.id);
  // an id used twice in the deck (for example an svg clipPath or gradient in a helper): the second use points at the first, which may be hidden
  for (const m of (s.html || "").matchAll(/\sid="([^"]+)"/g)) { if (domIds.has(m[1]) && domIds.get(m[1]) !== s.id) P.push(`${s.id}: id="${m[1]}"가 ${domIds.get(m[1])} 장에도 있음 (clipPath, gradient의 id는 장마다 다르게)`); else domIds.set(m[1], s.id); }
  const lines = s.lines || [];
  const ids = new Set(lines.map((l, i) => l.id || `${s.id}-${i}`));
  const html = s.html || "";
  for (const l of lines) {
    const v = l.v || "narr";
    if (!L.voices || !L.voices[v]) P.push(`${s.id}: 목소리 ${v}가 voices에 없음`);
    if (DOT.test(`${l.text}${l.cap || ""}${l.say || ""}`)) P.push(`${s.id}/${l.id}: 대사에 가운뎃점(·)`);
  }
  if (DOT.test(html) || DOT.test(s.label || "")) P.push(`${s.id}: 화면 글자에 가운뎃점(·)`);
  for (const m of html.matchAll(/data-(?:in|out|hl|pulse|count|move)="([^"]+)"/g)) {
    for (const part of m[1].split(/\s+/)) {
      const id = part.replace(/(@end)?([+-]\d+(\.\d+)?)?$/, "");
      if (!/^-?\d|^end/.test(part) && !ids.has(id)) P.push(`${s.id}: 큐 "${part}"가 가리키는 대사가 없음`);
    }
  }
  // a web address shown as code (inside <pre> or <code>) is lesson content, not something the page loads
  const urls = html.replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").match(URL_RE);
  if (urls) P.push(`${s.id}: 외부 URL ${urls.slice(0, 2).join(", ")}`);
  for (const m of html.matchAll(/(?:src|data-lottie)="(assets\/[^"]+)"/g)) {
    if (!existsSync(join(dir, m[1]))) P.push(`${s.id}: 파일 없음 ${m[1]}`);
  }
  for (const m of html.matchAll(/data-lottie="([^"]+)"/g)) {
    if (!/\.json$/i.test(m[1])) P.push(`${s.id}: Lottie는 .json만 됨 (${m[1]}). .lottie는 JSON으로 내보내서 쓴다`);
  }
  if (R.noYoutube && /youtube\.com|youtu\.be/i.test(html)) P.push(`${s.id}: 유튜브는 그림으로 대체해야 함`);
  if (!lines.length && !s.minDur) W.push(`${s.id}: 대사가 없고 minDur도 없음 (화면이 바로 넘어감)`);
}
if (!existsSync(join(dir, "퀴즈.md"))) R.quiz && W.push("퀴즈.md 아직 없음 (/hyperlesson-quiz)");
else if (DOT.test(readFileSync(join(dir, "퀴즈.md"), "utf8"))) P.push("퀴즈.md에 가운뎃점(·)");

// English course: no Korean on screen or in narration (2026-12-10 decision)
if (R.singleLanguage && courseOf(dir).lang === "en") {
  const HANGUL = /[\uac00-\ud7a3]/;
  for (const s of slides) {
    const bad = (s.lines || []).filter((l) => HANGUL.test(`${l.text}${l.say || ""}${l.cap || ""}`)).map((l) => l.id);
    if (bad.length) P.push(`${s.id}: 영어 과목인데 한국어 대사 (${bad.slice(0, 5).join(", ")})`);
    if (HANGUL.test((s.html || "").replace(/<!--[\s\S]*?-->/g, ""))) P.push(`${s.id}: 영어 과목인데 화면에 한국어`);
  }
}
console.log(`${L.id || dir}: 슬라이드 ${slides.length}장, 대사 ${slides.reduce((a, s) => a + (s.lines || []).length, 0)}줄`);
if (W.length) console.log("주의:\n  " + W.join("\n  "));
console.log(P.length ? "문제:\n  " + P.join("\n  ") : "검사 통과");
process.exitCode = P.length ? 1 : 0;
