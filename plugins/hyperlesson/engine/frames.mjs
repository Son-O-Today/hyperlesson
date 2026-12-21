// Pull still frames out of the rendered mp4, one per slide (its last second), to look at before delivery.
// Review pictures come from the browser preview; the render can differ (fonts, timing), so check the video itself.
//   node engine/frames.mjs courses/<course>/lessons/<id> [video.mp4]   ->  build/final-check/*.jpg
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, join, basename } from "node:path";
import { ffmpeg } from "./sys.mjs";

const dir = resolve(process.argv[2]); const id = basename(dir);
const video = resolve(process.argv[3] || join(dir, "build", `${id}.mp4`));
if (!existsSync(video)) { console.error(`영상 없음: ${video}`); process.exit(1); }
const T = JSON.parse(readFileSync(join(dir, "build", "timing.json"), "utf8"));
const out = join(dir, "build", "final-check");
mkdirSync(out, { recursive: true });
let t0 = 0, n = 0;
for (const s of T.slides) {
  const at = Math.max(0, t0 + s.duration - 0.6); t0 += s.duration; n++;
  const file = join(out, `${String(n).padStart(2, "0")}-${s.id}.jpg`);
  execFileSync(ffmpeg() || "ffmpeg", ["-loglevel", "error", "-y", "-ss", at.toFixed(2), "-i", video, "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "3", file]);
}
console.log(`final-check: ${n}장 -> ${out}`);
