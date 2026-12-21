// Mac/Windows differences in one place: where ffmpeg, python and npx are.
// Override any of them with an environment variable: FFMPEG_PATH, FFPROBE_PATH, KOKORO_PY, CHATTERBOX_PY.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const IS_WIN = process.platform === "win32";
export const IS_MAC = process.platform === "darwin";
export const HOME = homedir();

export function findBin(name, extra = []) {
  const env = process.env[`${name.toUpperCase()}_PATH`];
  if (env && existsSync(env)) return env;
  const r = spawnSync(IS_WIN ? "where" : "which", [name], { encoding: "utf8" });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.split(/\r?\n/)[0].trim();
  for (const p of extra) if (p && existsSync(p)) return p;
  return null;
}

const winFfmpeg = (exe) => [
  join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Links", exe),
  join("C:\\ffmpeg", "bin", exe),
  join(process.env.ProgramFiles || "C:\\Program Files", "ffmpeg", "bin", exe),
];
export const ffmpeg = () => findBin("ffmpeg", IS_WIN ? winFfmpeg("ffmpeg.exe") : ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"]);
export const ffprobe = () => findBin("ffprobe", IS_WIN ? winFfmpeg("ffprobe.exe") : ["/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe"]);

export function need(bin, name) {
  if (!bin) throw new Error(`${name}을(를) 찾지 못함. /hyperlesson-setup 으로 설치 방법을 확인하세요 (또는 ${name.toUpperCase()}_PATH 환경변수).`);
  return bin;
}

// python inside a virtual environment folder
export const venvPython = (dir) => (IS_WIN ? join(dir, "Scripts", "python.exe") : join(dir, "bin", "python"));
export const kokoroPython = () => process.env.KOKORO_PY || venvPython(join(HOME, ".cache", "hf-kokoro-venv"));
export const chatterboxPython = () => process.env.CHATTERBOX_PY || venvPython(join(HOME, "chatterbox-local-kit", ".venv"));
export const systemPython = () => findBin(IS_WIN ? "python" : "python3");

// npx / npm: on Windows they are .cmd files and must run through the shell, so quote arguments ourselves
const q = (a) => (IS_WIN && /[\s"&|<>^]/.test(a) ? `"${String(a).replace(/"/g, '\\"')}"` : a);
export function runNode(cmd, args, opts = {}) {
  return execFileSync(IS_WIN ? `${cmd}.cmd` : cmd, IS_WIN ? args.map(q) : args, { shell: IS_WIN, ...opts });
}
