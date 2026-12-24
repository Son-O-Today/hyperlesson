// Make (or update) a lesson workspace: copy this engine into <workspace>/engine, install its packages,
// add the workspace files that do not exist yet, then run the doctor.
//   node <plugin>/engine/setup.mjs [workspace folder, default: current folder]
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { runNode } from "./sys.mjs";

const SRC = dirname(fileURLToPath(import.meta.url));
const PLUGIN = resolve(SRC, "..");
const ws = resolve(process.argv[2] || process.cwd());
const version = JSON.parse(readFileSync(join(PLUGIN, ".claude-plugin", "plugin.json"), "utf8")).version;
const dst = join(ws, "engine");

if (resolve(SRC) === resolve(dst)) { console.error("작업 폴더가 플러그인 안입니다. 강의 작업용 폴더를 따로 열고 실행하세요."); process.exit(1); }

// 1. engine files (node_modules and lock file stay as they are)
const oldPkg = existsSync(join(dst, "package.json")) ? readFileSync(join(dst, "package.json"), "utf8") : "";
mkdirSync(dst, { recursive: true });
cpSync(SRC, dst, { recursive: true, filter: (f) => !relative(SRC, f).split(sep).includes("node_modules") });
writeFileSync(join(dst, ".plugin-version"), version);
console.log(`엔진 복사: ${dst} (플러그인 ${version})`);

// 2. packages
const pkg = readFileSync(join(dst, "package.json"), "utf8");
if (!existsSync(join(dst, "node_modules", "@hyperframes", "player")) || pkg !== oldPkg) {
  console.log("엔진 부품 설치 (npm install) ...");
  runNode("npm", ["install", "--no-audit", "--no-fund"], { cwd: dst, stdio: "inherit" });
}

// 3. workspace files, only when missing. CLAUDE.md is the exception: it holds the command guide, so an
// older copy is replaced (kept in _old/) and only the user's notes under "## 내 메모" are carried over.
const TPL = join(PLUGIN, "workspace-template");
const NOTES = "## 내 메모";
(function copyMissing(from, to) {
  mkdirSync(to, { recursive: true });
  for (const e of readdirSync(from, { withFileTypes: true })) {
    const a = join(from, e.name), b = join(to, e.name === "gitignore" ? ".gitignore" : e.name);
    if (e.isDirectory()) copyMissing(a, b);
    else if (!existsSync(b)) { cpSync(a, b); console.log(`만듦: ${relative(ws, b)}`); }
    else if (e.name === "CLAUDE.md" && to === ws) {
      const tpl = readFileSync(a, "utf8"), old = readFileSync(b, "utf8");
      const guide = (t) => (t.includes(NOTES) ? t.slice(0, t.indexOf(NOTES)) : t).trim();
      if (guide(old) !== guide(tpl)) {
        mkdirSync(join(ws, "_old"), { recursive: true });
        const keep = join(ws, "_old", `CLAUDE-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.md`);
        writeFileSync(keep, old);
        const notes = old.includes(NOTES) ? old.slice(old.indexOf(NOTES)) : "";
        writeFileSync(b, notes ? tpl.slice(0, tpl.indexOf(NOTES)) + notes : tpl);
        console.log(`바꿈: CLAUDE.md (새 안내로 교체, 이전 파일은 ${relative(ws, keep)})`);
      }
    }
  }
})(TPL, ws);
mkdirSync(join(ws, "courses"), { recursive: true });
const wsFile = join(ws, "hyperlesson-workspace.json");
const oldWsFile = join(ws, "lesson-workspace.json"); // name used before 0.3.0
const src = existsSync(wsFile) ? wsFile : existsSync(oldWsFile) ? oldWsFile : null;
const W = src ? JSON.parse(readFileSync(src, "utf8")) : { created: new Date().toISOString().slice(0, 10) };
W.engine = version;
writeFileSync(wsFile, JSON.stringify(W, null, 2));

// 4. doctor
console.log("");
process.env.HYPERLESSON_ENGINE = dst;
await import("./doctor.mjs");
const made = existsSync(join(ws, "courses")) && readdirSync(join(ws, "courses")).some((c) => existsSync(join(ws, "courses", c, "course.json")));
console.log(`\n작업 폴더: ${ws}\n다음: /hyperlesson-app  (스튜디오 앱을 내 계정에 게시하고 설치. 앱의 "새 시리즈"에서 자료를 넣어 시작)\n앱 없이 바로 만들기: 이 폴더를 연 대화에서 /hyperlesson-new <파일 경로나 링크>${made ? "\n진행 중인 강의: /hyperlesson-status" : ""}`);
