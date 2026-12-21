// PreToolUse: in a lesson workspace, block writes outside it (source materials and other projects stay read-only).
// Outside a lesson workspace this hook does nothing.
import { resolve, relative, isAbsolute } from "node:path";
import { readEvent, workspace } from "./common.mjs";
const ev = await readEvent();
const ws = workspace(ev);
const f = ev.tool_input?.file_path || ev.tool_input?.notebook_path;
if (!ws || !f) process.exit(0);
const rel = relative(ws, resolve(ws, f));
if (rel.startsWith("..") || isAbsolute(rel)) {
  console.error(`쓰기 차단: ${f} 는 강의 작업 폴더 밖이다. 원본 자료와 다른 폴더는 읽기만 한다. 필요하면 작업 폴더 안으로 복사해서 고친다.`);
  process.exit(2);
}
