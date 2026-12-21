// PostToolUse: after lesson.mjs or 퀴즈.md changes, run engine/check.mjs and hand any problem back to Claude.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, basename, join } from "node:path";
import { readEvent, workspace } from "./common.mjs";
const ev = await readEvent();
const ws = workspace(ev);
const f = ev.tool_input?.file_path || "";
if (!ws || !["lesson.mjs", "퀴즈.md"].includes(basename(f))) process.exit(0);
const check = join(ws, "engine", "check.mjs");
if (!existsSync(check)) { console.error("engine/check.mjs 가 없다. /hyperlesson-setup 을 먼저 실행하라고 사용자에게 알린다."); process.exit(2); }
try {
  execFileSync(process.execPath, [check, dirname(f)], { cwd: ws, stdio: "pipe" });
} catch (e) {
  console.error(`engine/check.mjs 가 문제를 찾았다. 고치고 다시 저장한다:\n${(e.stdout || "").toString()}${(e.stderr || "").toString()}`);
  process.exit(2);
}
