// Still frames for review: one picture per slide at its final state (all cues have appeared),
// plus one at the middle of each slide when --mid is given.
//   node engine/snap.mjs courses/<course>/lessons/<id> [--mid]
// out: build/review/*.png and build/review/index.html (all pictures on one page)
// Needs build/timing.json and build/render/ (run engine/build.mjs first).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { runNode } from "./sys.mjs";
import { hfVersion } from "./course.mjs";

const dir = resolve(process.argv[2]);
const T = JSON.parse(readFileSync(join(dir, "build", "timing.json"), "utf8"));
const render = join(dir, "build", "render");
if (!existsSync(render)) throw new Error("build/render 없음: node engine/build.mjs 먼저");
const mid = process.argv.includes("--mid");
let t0 = 0; const at = [], label = [];
for (const s of T.slides) {
  if (mid) { at.push(+(t0 + s.duration / 2).toFixed(2)); label.push(`${s.id} 중간`); }
  at.push(+(t0 + Math.max(0.1, s.duration - 0.4)).toFixed(2)); label.push(s.id);
  t0 += s.duration;
}
const out = join(dir, "build", "review");
mkdirSync(out, { recursive: true });
const ver = hfVersion(dir);
console.log(`snapshot ${at.length}장 (hyperframes@${ver})`);
runNode("npx", ["-y", `hyperframes@${ver}`, "snapshot", "--at", at.join(","), "--no-end", "-o", out], { cwd: render, stdio: "inherit" });
const all = readdirSync(out).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort();
// the CLI also writes overview pictures (contact sheets); keep them apart so slide labels stay with their frames
const isSheet = (f) => /contact|sheet|grid|overview|montage/i.test(f);
const sheets = all.filter(isSheet), imgs = all.filter((f) => !isSheet(f));
const matched = imgs.length === at.length;
if (!matched) console.log(`주의: 사진 ${imgs.length}장, 요청 ${at.length}장. 설명을 파일 이름으로 표시함`);
const cells = [
  ...sheets.map((f) => `<figure><img src="${f}"><figcaption>모아보기 (${f})</figcaption></figure>`),
  ...imgs.map((f, i) => `<figure><img src="${f}"><figcaption>${matched ? `${label[i]} (${at[i]}s)` : f}</figcaption></figure>`),
].join("\n");
writeFileSync(join(out, "index.html"), `<!doctype html><meta charset="utf-8"><title>${T.lesson} 검수</title>
<style>body{font:14px sans-serif;background:#333;color:#eee;margin:16px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}img{width:100%;display:block}figure{margin:0}</style>
<h1>${T.lesson} 검수 사진 ${imgs.length}장</h1><main>${cells}</main>`);
console.log(`review: ${join(out, "index.html")}`);
