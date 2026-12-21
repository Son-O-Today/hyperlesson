// Render one lesson to mp4 with the course's render settings, then measure it.
//   node engine/render.mjs courses/<course>/lessons/<id> [--draft]
// Settings (course.json "render"): quality (draft|looks|high), workers (auto or a number), gpu (true/false),
// parallelStream (true: HF_CAPTURE_PARALLEL_STREAM on macOS). --draft overrides quality for a quick look.
import { existsSync } from "node:fs";
import { resolve, join, basename } from "node:path";
import { execFileSync } from "node:child_process";
import { runNode, ffprobe } from "./sys.mjs";
import { courseOf, hfVersion } from "./course.mjs";
import { record } from "./usage.mjs";

const dir = resolve(process.argv[2]); const id = basename(dir);
const render = join(dir, "build", "render");
if (!existsSync(render)) throw new Error("build/render 없음: node engine/build.mjs 먼저");
const R = { quality: "looks", workers: "auto", gpu: false, parallelStream: false, ...(courseOf(dir).render || {}) };
if (process.argv.includes("--draft")) R.quality = "draft";
const out = join(dir, "build", `${id}${R.quality === "draft" ? "-draft" : ""}.mp4`);
const args = ["-y", `hyperframes@${hfVersion(dir)}`, "render", "-o", out, "--quality", R.quality];
if (R.workers !== "auto") args.push("--workers", String(R.workers));
if (R.gpu) args.push("--gpu");
const env = { ...process.env, ...(R.parallelStream ? { HF_CAPTURE_PARALLEL_STREAM: "true" } : {}) };
console.log(`render ${id}: quality ${R.quality}, workers ${R.workers}, gpu ${R.gpu}`);
const t = Date.now();
runNode("npx", args, { cwd: render, stdio: "inherit", env });
const sec = (Date.now() - t) / 1000;
let len = "?";
try { len = (+execFileSync(ffprobe() || "ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString()).toFixed(1); } catch {}
record(dir, { kind: "render", quality: R.quality, workers: R.workers, gpu: !!R.gpu, sec: +sec.toFixed(1), video: +len || 0 });
console.log(`done: ${out}\n  영상 ${len}s, 렌더 ${sec.toFixed(0)}s`);
