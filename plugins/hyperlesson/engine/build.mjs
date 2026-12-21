// Build one lesson into a self-contained slideshow deck and a render project from the same composition.
//   node engine/build.mjs lessons/ko-01 [--tts]
// out: lessons/<id>/build/deck/      index.html (slideshow wrapper) + composition/ (the HyperFrames composition)
//      lessons/<id>/build/render/    same composition without the in-page runtime, for `hyperframes render`
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { synth, plain } from "./tts.mjs";

const ENGINE = dirname(fileURLToPath(import.meta.url));
const NM = join(ENGINE, "node_modules");
const dir = resolve(process.argv[2]);
if (process.argv.includes("--free")) delete process.env.ELEVENLABS_API_KEY; // --free: skip the paid voice, use each voice's fallback
if (process.argv.includes("--tts")) await synth(dir);
const L = (await import(pathToFileURL(join(dir, "lesson.mjs")).href + `?t=${Date.now()}`)).default;
const T = JSON.parse(readFileSync(join(dir, "build", "timing.json"), "utf8"));
const W = 1920, H = 1080;

// timeline
let t0 = 0;
const slides = L.slides.map((s) => {
  const tm = T.slides.find((x) => x.id === s.id);
  if (!tm) throw new Error(`no timing for ${s.id}: run with --tts`);
  const o = { ...s, start: +t0.toFixed(3), duration: tm.duration, lines: tm.lines, audio: tm.audio };
  t0 += tm.duration;
  return o;
});
const total = +t0.toFixed(2);

// sanity: every cue names a real line
const problems = [];
for (const s of slides) {
  const ids = new Set(s.lines.map((l) => l.id));
  for (const m of s.html.matchAll(/data-(?:in|out|hl|pulse|count|move)="([^"]+)"/g)) {
    for (const part of m[1].split(/\s+/)) {
      const id = part.replace(/(@end)?([+-]\d+(\.\d+)?)?$/, "");
      if (!/^-?\d|^end/.test(part) && !ids.has(id)) problems.push(`${s.id}: cue "${part}" names no line`);
    }
  }
}
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

const island = {
  // explicit startTime/endTime: left to the player, a slide ends at start + duration, and that float sum can land
  // a hair after the next start (46.81 + 16.31 = 63.120000000000005), which HyperFrames reports as overlapping slides
  slides: slides.map((s, i) => ({ sceneId: s.id, startTime: s.start, endTime: slides[i + 1]?.start ?? +(s.start + s.duration).toFixed(3), notes: s.notes || plain(s.lines.map((l) => l.cap || "").join(" ")).slice(0, 400), fragments: [+(s.start + s.duration - 0.05).toFixed(3)] })),
};

const fontCss = readFileSync(join(ENGINE, "theme", "fonts.css"), "utf8");
const baseCss = readFileSync(join(ENGINE, "theme", "base.css"), "utf8");
const animator = readFileSync(join(ENGINE, "runtime", "animator.js"), "utf8");
const lessonCss = L.css || "";

// Lottie: <div data-lottie="assets/x.json" data-loop="1"></div> in a slide.
// The JSON is inlined and every animation is created synchronously and pushed to window.__hfLottie,
// so the HyperFrames Lottie adapter seeks it from the slide's own start (tested 2026-12-10: a fetch()
// loaded after start-up is never found by the runtime and stays frozen).
const LOTTIE = new Map();
for (const s of slides) for (const m of (s.html || "").matchAll(/data-lottie="([^"]+)"/g)) {
  if (!LOTTIE.has(m[1])) LOTTIE.set(m[1], JSON.parse(readFileSync(join(dir, m[1]), "utf8")));
}
const lottieLoader = LOTTIE.size ? `(function () {
  var D = ${JSON.stringify(Object.fromEntries(LOTTIE))};
  window.__hfLottie = window.__hfLottie || [];
  document.querySelectorAll("[data-lottie]").forEach(function (el) {
    var a = lottie.loadAnimation({ container: el, renderer: "svg", loop: el.dataset.loop === "1", autoplay: false,
      animationData: JSON.parse(JSON.stringify(D[el.dataset.lottie])) });
    window.__hfLottie.push(a);
  });
})();` : "";

const UI = Object.assign({ start: "▶ 시작하기", replay: "🔊 다시 듣기", pause: "⏸ 멈춤", resume: "▶ 계속", next: "다음 ▶", end: "↺ 처음부터" }, L.ui || {});

// The deck is opened by double-click (file://). There the player's own media sync loaded the audio with CORS, which Chrome
// blocks for file:// URLs, and in tests it never started the narration at all, so the deck was silent (2026-12-11).
// The deck composition therefore carries no <audio>; theme/deck.html plays each slide's mp3 itself, in step with the player.
function slideHtml(s, deckMode) {
  const caps = s.caps === false ? "" : s.lines.filter((l) => l.cap && (s.capVoices || ["narr", "en", "en2", "en3"]).includes(l.v))
    .map((l) => `<span data-line="${l.id}" class="v-${l.v}">${l.cap}</span>`).join("");
  return `
<div id="${s.id}" class="slide ${s.cls || ""}" data-composition-id="${s.id}" data-start="${s.start}" data-duration="${s.duration}" data-label="${(s.label || s.id).replace(/"/g, "")}" data-width="${W}" data-height="${H}">
  <div class="stage">${s.html}</div>
  ${caps ? `<div class="cap">${caps}</div>` : ""}
  ${s.audio && !deckMode ? `<audio id="au-${s.id}" src="${s.audio}" data-start="0" data-duration="${s.duration}" data-has-audio="true"></audio>` : ""}
</div>`;
}

function composition({ runtime }) {
  return `<!doctype html>
<html lang="${L.lang || "ko"}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=${W}, height=${H}">
<title>${L.title}</title>
<script src="lib/gsap.min.js"></script>${LOTTIE.size ? `\n<script src="lib/lottie.min.js"></script>` : ""}
${runtime ? `<script src="lib/hyperframe.runtime.iife.js"></script>` : ""}
<style>
${fontCss}
${baseCss}
${lessonCss}
</style>
</head>
<body>
<script type="application/hyperframes-slideshow+json">
${JSON.stringify(island)}
</script>
<div id="main" data-composition-id="main" data-start="0" data-duration="${total}" data-width="${W}" data-height="${H}">
${slides.map((s) => slideHtml(s, runtime)).join("\n")}
</div>
<script>
window.__LESSON = ${JSON.stringify({ total, slides: slides.map((s) => ({ id: s.id, start: s.start, duration: s.duration, lines: s.lines })) })};
${lottieLoader ? lottieLoader + "\n" : ""}${animator}
</script>
</body>
</html>`;
}

function copyCommon(to) {
  mkdirSync(join(to, "lib"), { recursive: true });
  cpSync(join(NM, "gsap", "dist", "gsap.min.js"), join(to, "lib", "gsap.min.js"));
  if (LOTTIE.size) cpSync(join(ENGINE, "vendor", "lottie.min.js"), join(to, "lib", "lottie.min.js"));
  cpSync(join(ENGINE, "theme", "fonts"), join(to, "fonts"), { recursive: true });
  cpSync(join(dir, "assets"), join(to, "assets"), { recursive: true });
  cpSync(join(dir, "build", "audio"), join(to, "audio"), { recursive: true });
}

const out = join(dir, "build");
for (const sub of ["deck", "render"]) rmSync(join(out, sub), { recursive: true, force: true });

// deck
const deck = join(out, "deck"), comp = join(deck, "composition");
copyCommon(comp);
cpSync(join(NM, "@hyperframes", "player", "dist", "hyperframe.runtime.iife.js"), join(comp, "lib", "hyperframe.runtime.iife.js"));
writeFileSync(join(comp, "index.html"), composition({ runtime: true }));
mkdirSync(join(deck, "lib"), { recursive: true });
cpSync(join(NM, "@hyperframes", "player", "dist", "hyperframes-player.global.js"), join(deck, "lib", "hyperframes-player.global.js"));
cpSync(join(NM, "@hyperframes", "player", "dist", "hyperframe.runtime.iife.js"), join(deck, "lib", "hyperframe.runtime.iife.js"));
cpSync(join(NM, "@hyperframes", "player", "dist", "slideshow", "hyperframes-slideshow.global.js"), join(deck, "lib", "hyperframes-slideshow.global.js"));
const wrapper = readFileSync(join(ENGINE, "theme", "deck.html"), "utf8")
  .replaceAll("{{TITLE}}", L.title)
  .replaceAll("{{LANG}}", L.lang || "ko")
  .replaceAll("{{SUBTITLE}}", L.subtitle || "")
  .replaceAll("{{UI}}", JSON.stringify(UI))
  .replaceAll("{{UI_START}}", UI.start).replaceAll("{{UI_REPLAY}}", UI.replay).replaceAll("{{UI_PAUSE}}", UI.pause).replaceAll("{{UI_NEXT}}", UI.next)
  .replace("{{ISLAND}}", JSON.stringify(island))
  .replace("{{SLIDES}}", JSON.stringify(slides.map((s) => ({ id: s.id, start: s.start, end: +(s.start + s.duration).toFixed(3), audio: s.audio ? `composition/${s.audio}` : null }))));
writeFileSync(join(deck, "index.html"), wrapper);
cpSync(join(ENGINE, "theme", "fonts"), join(deck, "fonts"), { recursive: true });

// render project
const rend = join(out, "render");
copyCommon(rend);
writeFileSync(join(rend, "index.html"), composition({ runtime: false }));
writeFileSync(join(rend, "hyperframes.json"), JSON.stringify({ name: L.id }, null, 2));

console.log(`built ${L.id}: ${slides.length} slides, ${total}s (${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, "0")})`);
for (const s of slides) console.log(`  ${s.start.toFixed(1).padStart(6)}  ${s.duration.toFixed(1).padStart(5)}  ${s.id}  ${s.label || ""}`);
