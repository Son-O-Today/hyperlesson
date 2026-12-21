// SessionStart: tell Claude where the plugin is and whether this folder is a lesson workspace that needs setup.
import { existsSync, readFileSync, mkdirSync, appendFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readEvent, workspace } from "./common.mjs";
const ev = await readEvent();
const PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const version = JSON.parse(readFileSync(join(PLUGIN, ".claude-plugin", "plugin.json"), "utf8")).version;
const ws = workspace(ev);
const lines = [`hyperlesson 플러그인 ${version} 위치(HYPERLESSON_PLUGIN_ROOT): ${PLUGIN}`,
  "사용자 메시지가 /hyperlesson-... 로 시작하면 같은 이름의 스킬(hyperlesson:hyperlesson-new 등)을 Skill 도구로 실행하고 뒤의 글을 인자로 쓴다."];
if (ws) {
  // note where this session's transcript is, so the usage report (engine/usage.mjs) can find it
  try {
    const t = ev.transcript_path, f = join(ws, ".hyperlesson", "sessions.txt");
    if (t && !(existsSync(f) && readFileSync(f, "utf8").split("\n").includes(t))) { mkdirSync(join(ws, ".hyperlesson"), { recursive: true }); appendFileSync(f, t + "\n"); }
  } catch {}
  const have = existsSync(join(ws, "engine", ".plugin-version")) ? readFileSync(join(ws, "engine", ".plugin-version"), "utf8").trim() : "없음";
  if (have !== version) lines.push(`이 강의 작업 폴더의 엔진(${have})이 플러그인(${version})과 다르다. 사용자에게 /hyperlesson-setup 실행을 권한다.`);
  else lines.push("이 폴더는 강의 작업 폴더다. 새 강의: /hyperlesson-new <파일 경로나 링크>. 진행 상황: /hyperlesson-status.");
}
console.log(lines.join("\n"));
