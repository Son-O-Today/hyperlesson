// Compare one lesson with its source before any voice is made: numbers, code on screen, quotations.
//   node engine/verify.mjs courses/<course>/lessons/<id>        exit 1 when something has no source
// Reads   courses/<course>/sources/**  (text files: link bodies and sources/text/*.txt made by /hyperlesson-new)
//         and text files listed in course.json "sources"
//         lessons/<id>/FACTCHECK.md   (written by the fact-checker agent: claim, source, verdict)
// Rules   every number spoken or shown (2 digits or more, or a decimal) is in the source or written in FACTCHECK.md
//         every line of code in <pre>/<code> is in the source letter for letter (spaces ignored), or in FACTCHECK.md
//         every <blockquote>/<q> is in the source, or in FACTCHECK.md (for example a translated quotation)
//         FACTCHECK.md has no row left at 불일치 or 확인 필요
// Writes  lessons/<id>/build/verify.json
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join, extname, isAbsolute, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { courseOf } from "./course.mjs";
import { typeOf } from "./types.mjs";

const dir = resolve(process.argv[2] || ".");
const file = join(dir, "lesson.mjs");
if (!existsSync(file)) { console.error(`lesson.mjs 없음: ${dir}`); process.exit(1); }
const L = (await import(pathToFileURL(file).href + `?t=${Date.now()}`)).default;
const C = courseOf(dir), T = typeOf(C);
const P = [], W = [];

// ---------- text helpers ----------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
const tidy = (s) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, " ");
const squash = (s) => tidy(s).replace(/\s+/g, "");
const noTags = (h) => decode(h.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "));
const lineBreaks = (h) => h.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(div|p|li|tr)>/gi, "\n");
const NUM = /\d[\d,]*(?:\.\d+)?/g;
// leading zeros are dropped first: a slide label "02" or a clock "08:32" is the number 2 or 8, not a two-digit claim
const nums = (s) => (s.match(NUM) || []).map((n) => n.replace(/,/g, "").replace(/\.$/, "").replace(/^0+(?=\d)/, "")).filter((n) => n.replace(/\D/g, "").length >= 2);

// ---------- sources ----------
const BIN = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".mp3", ".wav", ".m4a", ".mp4", ".webm", ".pdf", ".pptx", ".docx", ".zip", ".woff", ".woff2", ".ttf", ".ico"]);
const srcFiles = [];
(function walk(d, lv) {
  if (!existsSync(d) || lv > 6) return;
  for (const n of readdirSync(d)) {
    if (n.startsWith(".")) continue;
    const f = join(d, n), st = statSync(f);
    if (st.isDirectory()) walk(f, lv + 1);
    else if (!BIN.has(extname(n).toLowerCase()) && st.size < 5 * 1024 * 1024) srcFiles.push(f);
  }
})(C.dir ? join(C.dir, "sources") : "", 0);
const WS = C.dir ? resolve(C.dir, "..", "..") : dir;
for (const s of C.sources || []) {
  if (typeof s !== "string" || /^https?:/i.test(s)) continue;
  const f = isAbsolute(s) ? s : resolve(WS, s);
  try { if (statSync(f).isFile() && !BIN.has(extname(f).toLowerCase()) && statSync(f).size < 5 * 1024 * 1024 && !srcFiles.includes(f)) srcFiles.push(f); } catch {}
}
// markdown escapes (\_ \*) and entities are undone so text saved from a web page still matches
const srcText = srcFiles.map((f) => decode(readFileSync(f, "utf8").replace(/\\([_*[\]()#<>`~|-])/g, "$1"))).join("\n");
const SRC = squash(srcText), SRC_N = new Set(nums(srcText));
const fcFile = join(dir, "FACTCHECK.md");
const fcText = existsSync(fcFile) ? readFileSync(fcFile, "utf8") : "";
// numbers count as noted only when they stand in the claim or evidence cells of the table: the row number, the slide
// id, the date line and the summary counts are not evidence (row 27 must not vouch for "27 bridges")
const fcRows = fcText.split(/\r?\n/).filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|?\s*$/.test(l));
const FC = squash(fcText.replace(/\\([_*[\]()#<>`~|-])/g, "$1"));
const FC_N = new Set(nums(fcRows.length > 1 ? fcRows.slice(1).map((l) => l.replace(/^\s*\|/, "").split("|").slice(2).join(" ")).join("\n") : fcText));

if (!srcFiles.length) {
  ((C.sources || []).length ? P : W).push((C.sources || []).length
    ? "원본 글이 없음: courses/<프로젝트>/sources/ 에 원본 본문(링크 본문, sources/text/*.txt)을 저장해야 대조할 수 있음"
    : "이 프로젝트는 원본 자료가 없음(course.json sources 비어 있음). 숫자와 코드는 FACTCHECK.md에 근거를 적어야 통과함");
}
if (!fcText) P.push("FACTCHECK.md 없음: fact-checker 서브에이전트로 대본과 원본을 대조해 만든다 (/hyperlesson-write)");

// ---------- collect from the lesson ----------
const count = { numbers: 0, numbersNoted: 0, code: 0, codeNoted: 0, quotes: 0, quotesNoted: 0, open: 0, sources: srcFiles.length };
const missNum = new Map(); // number -> slide ids
let codeBlocks = 0;
for (const s of L.slides || []) {
  let html = (s.html || "").replace(/<!--[\s\S]*?-->/g, "");
  // code: <pre> first, then <code> outside of it
  const blocks = [];
  html = html.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (m, b) => { blocks.push(b); return " "; });
  html = html.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (m, b) => { blocks.push(b); return " "; });
  for (const b of blocks) {
    codeBlocks++;
    const text = noTags(lineBreaks(b));
    if (SRC.includes(squash(text)) && squash(text).length) { count.code++; continue; }
    for (const ln of text.split(/\r?\n/)) {
      const q = squash(ln);
      if (q.length < 2 || /^[.\u2026/#*\-–—]+$/.test(q)) continue; // blank, "...", "// ..."
      // a code window may draw a line number in front of each line (<u>3</u>code): the line also passes without it
      const bare = squash(ln.replace(/^\s*\d+\s+/, ""));
      if (SRC.includes(q) || (bare.length >= 1 && bare !== q && SRC.includes(bare))) count.code++;
      else if (FC.includes(q) || (bare.length >= 2 && bare !== q && FC.includes(bare))) { count.code++; count.codeNoted++; }
      else P.push(`${s.id}: 화면 코드가 원본에 없음: ${ln.trim().slice(0, 90)}`);
    }
  }
  // quotations
  html = html.replace(/<(blockquote|q)\b[^>]*>([\s\S]*?)<\/\1>/gi, (m, tag, b) => {
    const text = noTags(b).trim(), q = squash(text);
    if (q.length < 4) return m;
    count.quotes++;
    if (!SRC.includes(q)) { if (FC.includes(q)) count.quotesNoted++; else P.push(`${s.id}: 인용문이 원본과 다름: ${text.slice(0, 90)}`); }
    return m;
  });
  // numbers on screen and in narration
  const spoken = (s.lines || []).map((l) => `${l.text || ""} ${l.cap || ""}`).join(" ");
  for (const n of new Set(nums(`${noTags(html)} ${noTags(spoken)} ${s.label || ""}`))) {
    count.numbers++;
    if (SRC_N.has(n)) continue;
    if (FC_N.has(n)) { count.numbersNoted++; continue; }
    missNum.set(n, [...(missNum.get(n) || []), s.id]);
  }
}
for (const [n, ids] of missNum) P.push(`${[...new Set(ids)].join(", ")}: 숫자 ${n}의 근거가 없음 (원본에도 FACTCHECK.md에도 없음)`);

// ---------- FACTCHECK.md itself ----------
for (const ln of fcText.split(/\r?\n/)) {
  if (/^\s*\|/.test(ln) && /\|\s*(불일치|확인 필요)\s*\|?\s*$/.test(ln)) { count.open++; P.push(`FACTCHECK.md에 풀리지 않은 줄: ${ln.replace(/\s+/g, " ").slice(0, 110)}`); }
}
const rows = fcRows.length;
if (fcText && rows < 2) P.push("FACTCHECK.md에 대조한 줄이 없음: 표(열: 번호, 슬라이드, 주장, 근거, 판정)에 주장을 한 줄씩 적어야 통과함");
if (fcText && statSync(file).mtimeMs > statSync(fcFile).mtimeMs + 2000) W.push("lesson.mjs가 FACTCHECK.md보다 나중에 바뀜: 바뀐 장의 주장을 다시 확인하고 FACTCHECK.md를 고친다");
if (T.verbatim && !codeBlocks) W.push("코드 유형인데 화면에 <pre>나 <code>가 없음: 코드를 다른 태그로 그리면 원본 대조가 안 됨");

const ok = !P.length;
mkdirSync(join(dir, "build"), { recursive: true });
writeFileSync(join(dir, "build", "verify.json"), JSON.stringify({ ok, at: new Date().toISOString(), type: T.id, count, problems: P, warnings: W, sources: srcFiles.map((f) => relative(WS, f).split("\\").join("/")) }, null, 2));
console.log(`${L.id || dir}: 원본 파일 ${srcFiles.length}개, 숫자 ${count.numbers}개(FACTCHECK 근거 ${count.numbersNoted}), 코드 ${count.code}줄(원본 밖 ${count.codeNoted}), 인용 ${count.quotes}개(원본 밖 ${count.quotesNoted})`);
if (W.length) console.log("주의:\n  " + W.join("\n  "));
console.log(ok ? "원본 대조 통과" : "문제:\n  " + P.join("\n  "));
process.exitCode = ok ? 0 : 1;
