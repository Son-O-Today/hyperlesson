// shared by the hooks: read the event, find the lesson workspace (a folder with hyperlesson-workspace.json)
import { existsSync } from "node:fs";
import { join } from "node:path";
export async function readEvent() {
  let raw = ""; for await (const c of process.stdin) raw += c;
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}
export function workspace(ev) {
  const root = process.env.CLAUDE_PROJECT_DIR || ev.cwd || process.cwd();
  return ["hyperlesson-workspace.json", "lesson-workspace.json"].some(f => existsSync(join(root, f))) ? root : null; // old name kept for folders made before 0.3.0
}
