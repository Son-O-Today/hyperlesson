// Check everything the lesson engine needs on this computer (macOS or Windows) and print how to fix what is missing.
//   node engine/doctor.mjs [--quick]      --quick skips the HyperFrames CLI download check
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { IS_WIN, IS_MAC, HOME, ffmpeg, ffprobe, kokoroPython, systemPython, runNode, findBin } from "./sys.mjs";

const ENGINE = process.env.HYPERLESSON_ENGINE || dirname(fileURLToPath(import.meta.url));
const HF = process.env.HF_VERSION || "0.10.29";
const os = IS_WIN ? "win" : IS_MAC ? "mac" : "linux";
const fix = (o) => o[os] || o.mac;
const rows = [];
const add = (name, ok, detail, how, required = true) => rows.push({ name, ok, detail, how: ok ? "" : how, required });

// 1. Node
const major = +process.versions.node.split(".")[0];
add("Node.js 20 이상", major >= 20, `v${process.versions.node}`, fix({ mac: "brew install node", win: "winget install OpenJS.NodeJS.LTS" }));

// 2. ffmpeg / ffprobe
const ff = ffmpeg(), fp = ffprobe();
add("ffmpeg", !!ff, ff || "없음", fix({ mac: "brew install ffmpeg", win: "winget install Gyan.FFmpeg (설치 후 Claude 앱을 다시 켜기)" }));
add("ffprobe", !!fp, fp || "없음", fix({ mac: "brew install ffmpeg", win: "winget install Gyan.FFmpeg" }));

// 3. engine packages
const nm = (p) => existsSync(join(ENGINE, "node_modules", p));
add("엔진 부품 (gsap, @hyperframes/player)", nm("gsap") && nm("@hyperframes/player"), nm("gsap") ? "설치됨" : "없음", "엔진 폴더에서 npm install (/hyperlesson-setup 이 해 줌)");

// 4. browser for HyperFrames render/snapshot
const chromes = [
  process.env.HYPERFRAMES_BROWSER_PATH,
  join(HOME, ".cache", "hyperframes", "chrome"),
  IS_MAC && "/Applications/Google Chrome.app",
  IS_WIN && join(process.env.ProgramFiles || "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
  IS_WIN && join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe"),
].filter(Boolean);
let chrome = chromes.find((p) => existsSync(p));
const quick = process.argv.includes("--quick");

// 5. HyperFrames CLI (downloads on first use). With no browser yet, let HyperFrames download its own.
if (!quick) {
  let ok = false, v = "";
  try { v = runNode("npx", ["-y", `hyperframes@${HF}`, "--version"], { stdio: "pipe", timeout: 180000 }).toString().trim(); ok = true; } catch (e) { v = (e.stderr || e.message || "").toString().split("\n")[0]; }
  if (ok && !chrome) {
    console.log("렌더용 브라우저 내려받는 중 (처음 한 번, 몇 분 걸릴 수 있음) ...");
    try {
      runNode("npx", ["-y", `hyperframes@${HF}`, "browser", "ensure"], { stdio: ["ignore", "ignore", "inherit"], timeout: 600000 });
      chrome = runNode("npx", ["-y", `hyperframes@${HF}`, "browser", "path"], { stdio: "pipe", timeout: 60000 }).toString().trim().split(/\r?\n/).pop();
    } catch {}
  }
  add("렌더용 브라우저 (Chrome)", !!chrome, chrome || "없음", "인터넷 연결을 확인하고 /hyperlesson-setup 을 다시 실행 (HyperFrames가 스스로 내려받음)");
  add(`HyperFrames CLI ${HF}`, ok, v.slice(0, 60), "인터넷 연결과 npm 접속(registry.npmjs.org)을 확인");
} else add("렌더용 브라우저 (Chrome)", !!chrome, chrome || "없음", "/hyperlesson-setup 을 실행하면 스스로 내려받음");

// 6. voices (optional)
add("ElevenLabs 키 (ELEVENLABS_API_KEY)", !!process.env.ELEVENLABS_API_KEY, process.env.ELEVENLABS_API_KEY ? "있음" : "없음 (기본 음성으로 대신 만듦)",
  fix({ mac: "launchctl setenv ELEVENLABS_API_KEY <키> 후 Claude 앱 다시 켜기 (터미널용은 ~/.zshrc 에 export)", win: "setx ELEVENLABS_API_KEY \"<키>\" 후 Claude 앱 다시 켜기" }), false);
const kp = kokoroPython();
add("Kokoro 영어 음성 (선택)", existsSync(kp), existsSync(kp) ? kp : "없음",
  fix({ mac: "python3 -m venv ~/.cache/hf-kokoro-venv && ~/.cache/hf-kokoro-venv/bin/pip install kokoro-onnx soundfile",
        win: "python -m venv %USERPROFILE%\\.cache\\hf-kokoro-venv && %USERPROFILE%\\.cache\\hf-kokoro-venv\\Scripts\\pip install kokoro-onnx soundfile" }), false);
const py = systemPython();
add("Python 3 (선택: 그림 오리기, Kokoro)", !!py, py || "없음", fix({ mac: "brew install python", win: "winget install Python.Python.3.12" }), false);

const pdf = findBin("pdftotext");
add("pdftotext (선택: PDF 자료 읽기)", !!pdf, pdf || "없음 (PDF를 주면 글을 못 뽑을 수 있음)", fix({ mac: "brew install poppler", win: "winget install oschwartz10612.Poppler" }), false);

console.log(`hyperlesson 엔진 준비 상태 (${os})\n`);
for (const r of rows) console.log(`${r.ok ? "OK  " : r.required ? "필요" : "선택"}  ${r.name}: ${r.detail}${r.how ? `\n        설치: ${r.how}` : ""}`);
const missing = rows.filter((r) => !r.ok && r.required);
if (IS_MAC && rows.some((r) => !r.ok && /brew /.test(r.how)) && !findBin("brew", ["/opt/homebrew/bin/brew", "/usr/local/bin/brew"]))
  console.log("\nHomebrew가 없습니다. 위의 brew 명령을 쓰려면 먼저 Homebrew를 설치합니다: 터미널 앱에서 https://brew.sh 의 설치 명령 한 줄 (맥 암호 필요).");
console.log(missing.length ? `\n필수 ${missing.length}개가 빠졌습니다.` : "\n필수 항목 모두 준비됨.");
process.exitCode = missing.length ? 1 : 0;
