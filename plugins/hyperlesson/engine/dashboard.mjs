// Progress dashboard for a hyperlesson workspace: projects (courses/<id>), lessons, the stages of each lesson
// (/hyperlesson-new to /hyperlesson-deliver) and a preview of what each stage made. Read only.
//   node engine/dashboard.mjs [--port 4318] [--no-open]
// Works the same on macOS and Windows (Node 20+, no packages).
import http from "node:http";
import { existsSync, readdirSync, readFileSync, statSync, createReadStream } from "node:fs";
import { join, resolve, dirname, extname, sep, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { rulesOf, RULE_LABELS } from "./rulesets.mjs";
import { typeOf } from "./types.mjs";

const ENGINE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.env.HYPERLESSON_WORKSPACE || join(ENGINE, ".."));
const UI = join(ENGINE, "dashboard");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PORT0 = +arg("--port", process.env.HYPERLESSON_DASHBOARD_PORT || 4318);
const OPEN = !process.argv.includes("--no-open");
const APP = "hyperlesson-dashboard";

const readJSON = (p) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } };
const readText = (p) => { try { return readFileSync(p, "utf8"); } catch { return null; } };
const mtime = (p) => { try { return statSync(p).mtimeMs; } catch { return 0; } };
const list = (p) => { try { return readdirSync(p); } catch { return []; } };
const rel = (p) => relative(ROOT, p).split(sep).join("/");
const version = (readText(join(ENGINE, ".plugin-version")) || "").trim() || readJSON(join(ENGINE, "..", ".claude-plugin", "plugin.json"))?.version || "";

// ---------- stages ----------
const PHASES = [
  { id: "new", t: "개요", cmd: "/hyperlesson-new" },
  { id: "write", t: "작성", cmd: "/hyperlesson-write" },
  { id: "preview", t: "미리보기", cmd: "/hyperlesson-preview" },
  { id: "quiz", t: "퀴즈", cmd: "/hyperlesson-quiz" },
  { id: "deliver", t: "납품", cmd: "/hyperlesson-deliver" },
];
const STAGES = [
  { id: "outline", phase: "new", t: "자료 범위와 개요", who: "claude", does: "원본 자료에서 이 강의 범위를 찾아 슬라이드 개요(OUTLINE.md)를 만든다. 학습목표, 슬라이드 목록, 넣지 않은 것과 이유가 들어간다." },
  { id: "outlineOk", phase: "new", t: "범위 확인", who: "person", does: "범위가 맞는지, 빠진 내용이 없는지 사람이 확인한다. 승인되면 state.json에 outlineApproved가 적힌다." },
  { id: "write", phase: "write", t: "lesson.mjs 작성", who: "claude", does: "개요대로 슬라이드, 대사, 움직임을 lesson.mjs에 쓴다. 장면마다 그림과 움직임(카탈로그, Lottie, 원본 그림, 직접 그림)은 사람이 고른다." },
  { id: "check", phase: "write", t: "규칙 검사", who: "tool", does: "engine/check.mjs가 납품 규칙(첫 장 학습목표, 마지막 장 복습, 외부 URL 없음, 가운뎃점 없음, 영어 과목 한국어 없음)과 큐, 그림 파일을 검사한다." },
  { id: "facts", phase: "write", t: "원본 대조", who: "tool", does: "음성을 만들기 전에 대본을 원본과 대조한다. fact-checker가 주장마다 근거를 FACTCHECK.md에 적고, engine/verify.mjs가 숫자, 화면 코드, 인용문이 원본과 같은지 검사한다. 원본 밖 내용은 적어 둔 것만 통과한다." },
  { id: "voice", phase: "preview", t: "음성 만들기", who: "tool", does: "대사를 음성으로 만들고 길이를 잰다(build/timing.json, build/audio). 바뀐 줄만 새로 만든다." },
  { id: "deck", phase: "preview", t: "슬라이드쇼 빌드", who: "tool", does: "HyperFrames 슬라이드쇼(build/deck)와 렌더용 묶음(build/render)을 만든다." },
  { id: "screen", phase: "preview", t: "자동 화면 검사", who: "hf", does: "사람이 보기 전에 기계가 먼저 거른다. engine/screen.mjs가 글자 크기(24px 미만)를 보고, hyperframes check로 넘치거나 겹친 글자, 실행 오류, 대비를 슬라이드마다 검사한다." },
  { id: "snap", phase: "preview", t: "검수 사진", who: "hf", does: "슬라이드마다 마지막 모습을 사진으로 찍고(build/review), slide-reviewer가 새 눈으로 문제를 찾는다." },
  { id: "review", phase: "preview", t: "검수 승인", who: "person", does: "검수 결과를 보고 고칠 것을 고르거나 승인한다. 승인되면 reviewApproved가 적힌다." },
  { id: "quiz", phase: "quiz", t: "퀴즈.md", who: "claude", does: "강 내용과 학습목표로 퀴즈를 만든다 (정답 *, 오답 -, 해설 >)." },
  { id: "render", phase: "deliver", t: "영상 렌더", who: "hf", does: "최종 승인 뒤 HyperFrames로 mp4를 렌더한다. 설정은 course.json의 render(quality, workers, gpu)." },
  { id: "deliver", phase: "deliver", t: "납품 묶음", who: "tool", does: "deck, 퀴즈.md, mp4를 courses/<과목>/delivery/<강>/에 모으고 납품 규칙을 다시 검사한다." },
  { id: "learn", phase: "deliver", t: "배운 점 기록", who: "claude", does: "이 강에서 고친 것 중 다음에도 쓸 것을 LESSONS.md에 적는다. 프로젝트 것은 courses/<프로젝트>/LESSONS.md, 다른 프로젝트에도 통하는 것은 library/LESSONS.md. 다음 강을 쓸 때 먼저 읽는다." },
];

// check.mjs and a slide summary run in a child process, cached until lesson.mjs or 퀴즈.md changes
const cache = new Map(); // dir -> { key, ok, out, info, busy }
function inspect(dir) {
  const key = `${mtime(join(dir, "lesson.mjs"))}:${mtime(join(dir, "퀴즈.md"))}`;
  let c = cache.get(dir);
  if (c && c.key === key) return c;
  c = { key, busy: true, ok: null, out: "", info: null, done: null };
  cache.set(dir, c);
  const run = (script, args) => new Promise((done) => {
    const p = spawn(process.execPath, [script, ...args], { cwd: ROOT, windowsHide: true });
    let out = "";
    p.stdout.on("data", (b) => (out += b)); p.stderr.on("data", (b) => (out += b));
    p.on("close", (code) => done({ code, out })); p.on("error", (e) => done({ code: 1, out: String(e) }));
  });
  c.done = Promise.all([run(join(ENGINE, "check.mjs"), [dir]), run(join(UI, "inspect.mjs"), [dir])]).then(([chk, ins]) => {
    if (cache.get(dir) !== c) return;
    c.ok = chk.code === 0; c.out = chk.out.trim();
    try { c.info = JSON.parse(ins.out); } catch { c.info = null; }
    c.busy = false;
  });
  return c;
}

// usage report: engine/usage.mjs reads the Claude Code transcripts in a child process (they can be large), at most once a minute
const USE = { data: null, at: 0, busy: false };
function usage() {
  if (!USE.busy && Date.now() - USE.at > 60000) {
    USE.busy = true;
    const p = spawn(process.execPath, [join(ENGINE, "usage.mjs"), "--json"], { cwd: ROOT, env: { ...process.env, HYPERLESSON_WORKSPACE: ROOT }, windowsHide: true });
    let out = "";
    p.stdout.on("data", (b) => (out += b));
    const done = () => { USE.busy = false; USE.at = Date.now(); try { USE.data = JSON.parse(out); } catch {} };
    p.on("close", done); p.on("error", done);
  }
  return USE.data;
}
const lite = (u) => (u ? { tokens: u.tokens, out: u.out, cost: u.cost, unpriced: u.unpriced, ms: u.ms, n: u.n, engine: u.engine || null } : null);

function lessonState(course, id, C, full = false) {
  const d = join(ROOT, "courses", course, "lessons", id);
  const meta = (C.lessons || []).find((l) => l.id === id) || {};
  const st = readJSON(join(d, "state.json")) || {};
  const p = {
    outline: join(d, "OUTLINE.md"), lesson: join(d, "lesson.mjs"), quiz: join(d, "퀴즈.md"), state: join(d, "state.json"),
    timing: join(d, "build", "timing.json"), deck: join(d, "build", "deck", "index.html"), review: join(d, "build", "review", "index.html"),
    mp4: join(d, "build", `${id}.mp4`), draft: join(d, "build", `${id}-draft.mp4`),
    fact: join(d, "FACTCHECK.md"), verify: join(d, "build", "verify.json"), screen: join(d, "build", "screen.json"),
    learned: join(ROOT, "courses", course, "LESSONS.md"), learnedAll: join(ROOT, "library", "LESSONS.md"),
    delivery: join(ROOT, "courses", course, "delivery", id), dDeck: join(ROOT, "courses", course, "delivery", id, "deck", "index.html"),
  };
  const t = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, mtime(v)]));
  const fresh = (x, ...deps) => (!x ? "todo" : deps.some((y) => y && y > x + 2000) ? "stale" : "passed");
  const chk = t.lesson ? inspect(d) : null;
  const S = {};
  S.outline = t.outline || st.outlineApproved ? "passed" : "todo";
  S.outlineOk = st.outlineApproved ? "passed" : t.outline ? "waiting" : "todo";
  S.write = t.lesson ? (st.written === false && !st.reviewApproved ? "running" : "passed") : "todo";
  S.check = !chk ? "todo" : chk.busy ? "running" : chk.ok ? "passed" : "failed";
  const vf = t.verify ? readJSON(p.verify) : null, sc = t.screen ? readJSON(p.screen) : null;
  S.facts = !vf ? (t.fact ? "running" : "todo") : !vf.ok ? "failed" : fresh(t.verify, t.lesson);
  S.voice = fresh(t.timing, t.lesson);
  S.deck = fresh(t.deck, t.lesson, t.timing);
  S.screen = !sc ? "todo" : !sc.ok ? "failed" : fresh(t.screen, t.deck);
  S.snap = fresh(t.review, t.deck);
  S.review = st.reviewApproved ? (S.snap === "stale" || S.deck === "stale" ? "stale" : "passed") : t.review ? "waiting" : "todo";
  const R = rulesOf(C);
  S.quiz = t.quiz ? "passed" : R.quiz ? "todo" : "skipped";
  S.render = t.mp4 ? fresh(t.mp4, t.lesson, t.timing) : t.draft ? "waiting" : "todo";
  S.deliver = t.dDeck ? fresh(t.dDeck, t.mp4, t.quiz) : st.delivered ? "passed" : "todo";
  S.learn = st.learned ? "passed" : "todo";
  const notes = {
    outline: !t.outline && st.outlineApproved ? "OUTLINE.md 파일은 없고 승인 기록만 있어요." : "",
    write: S.write === "running" ? "state.json에 written이 false라서 아직 쓰는 중으로 봤어요." : "",
    facts: S.facts === "running" ? "FACTCHECK.md는 있는데 engine/verify.mjs를 아직 안 돌렸어요." : S.facts === "failed" ? "원본에 근거가 없는 숫자, 코드, 인용이 있어요. 고치거나 FACTCHECK.md에 근거를 적어야 해요." : S.facts === "stale" ? "대조한 뒤에 lesson.mjs가 바뀌었어요. 다시 대조해야 해요." : "",
    screen: S.screen === "failed" ? "기계 검사에서 문제가 나왔어요. 검수 사진을 찍기 전에 고쳐요." : S.screen === "stale" ? "빌드가 화면 검사보다 나중이에요. 다시 검사해야 해요." : "",
    learn: S.learn === "todo" && st.delivered ? "납품은 됐는데 배운 점을 아직 안 적었어요." : "",
    voice: S.voice === "stale" ? "lesson.mjs가 음성보다 나중에 바뀌었어요. 미리보기를 다시 하면 바뀐 줄만 새로 만들어요." : "",
    deck: S.deck === "stale" ? "lesson.mjs나 음성이 빌드보다 나중에 바뀌었어요." : "",
    snap: S.snap === "stale" ? "빌드가 검수 사진보다 나중이에요. 사진을 다시 찍어야 해요." : "",
    review: S.review === "waiting" ? "검수 사진이 있어요. 승인하거나 고칠 것을 골라 주세요." : S.review === "stale" ? "승인 뒤에 내용이 바뀌었어요. 다시 확인해 주세요." : "",
    render: S.render === "waiting" ? "draft 영상만 있어요." : S.render === "stale" ? "영상보다 lesson.mjs나 음성이 나중에 바뀌었어요." : "",
    quiz: S.quiz === "skipped" ? "이 프로젝트의 규칙 묶음에서는 퀴즈가 선택이에요. 원하면 /hyperlesson-quiz로 만들 수 있어요." : "",
    deliver: !t.dDeck && st.delivered ? `state.json에 납품 기록(${st.delivered})이 있지만 이 폴더에 납품 묶음은 없어요.` : S.deliver === "stale" ? "납품 묶음보다 영상이나 퀴즈가 나중에 바뀌었어요." : "",
  };
  const stages = STAGES.map((s) => ({ id: s.id, status: S[s.id] }));
  const firstOpen = STAGES.find((s) => S[s.id] !== "passed" && S[s.id] !== "skipped");
  const phase = firstOpen && PHASES.find((x) => x.id === firstOpen.phase);
  const out = {
    id, title: meta.title || chk?.info?.title || "", range: meta.range || "", note: st.note || "",
    stages, done: stages.filter((s) => s.status === "passed" || s.status === "skipped").length,
    next: phase ? { stage: firstOpen.id, cmd: `${phase.cmd} ${id}` } : null, delivered: st.delivered || "",
    usage: lite(usage()?.lessons?.[`${course}/${id}`]),
  };
  if (!full) return out;

  const f = (path, label, kind) => ({ path: rel(path), label: label || basename(path), kind: kind || kindOf(path), exists: existsSync(path) });
  const timing = readJSON(p.timing);
  const audio = timing ? (timing.slides || []).map((s) => ({ id: s.id, duration: s.duration, audio: s.audio ? rel(join(d, "build", s.audio)) : "", lines: (s.lines || []).map((l) => ({ id: l.id, v: l.v, start: l.start, end: l.end, cap: l.cap })) })) : [];
  const finals = list(join(d, "build", "final-check")).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort().map((x) => rel(join(d, "build", "final-check", x)));
  const shots = list(join(d, "build", "review")).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort().map((x) => rel(join(d, "build", "review", x)));
  const delivery = list(p.delivery).map((x) => f(join(p.delivery, x))).filter((x) => x.kind !== "dir");
  out.files = {
    outline: [f(p.outline, "OUTLINE.md")],
    outlineOk: [f(p.state, "state.json")],
    write: [f(p.lesson, "lesson.mjs")],
    check: [],
    facts: [f(p.fact, "FACTCHECK.md"), f(p.verify, "verify.json")],
    screen: [f(p.screen, "screen.json")],
    learn: [f(p.learned, "프로젝트 LESSONS.md"), f(p.learnedAll, "공통 LESSONS.md")],
    voice: [f(p.timing, "timing.json")],
    deck: [f(p.deck, "슬라이드쇼", "deck")],
    snap: [f(p.review, "검수 페이지", "deck")],
    review: [f(p.state, "state.json")],
    quiz: [f(p.quiz, "퀴즈.md")],
    render: [f(p.mp4, `${id}.mp4`), ...(t.draft ? [f(p.draft, `${id}-draft.mp4`)] : [])],
    deliver: delivery.length ? [...(t.dDeck ? [f(p.dDeck, "납품 슬라이드쇼", "deck")] : []), ...delivery] : [f(p.dDeck, "납품 슬라이드쇼", "deck")],
  };
  out.notes = notes;
  out.check = chk ? { busy: chk.busy, ok: chk.ok, out: chk.out } : null;
  out.verify = vf; out.screen = sc;
  out.usageFull = usage()?.lessons?.[`${course}/${id}`] || null;
  out.slides = chk?.info?.slides || null;
  out.audio = audio;
  out.shots = shots;
  out.finals = finals;
  out.state = st;
  out.dir = rel(d);
  return out;
}
const KINDS = { ".md": "md", ".mjs": "code", ".js": "code", ".json": "code", ".txt": "code", ".css": "code", ".html": "deck", ".png": "img", ".jpg": "img", ".jpeg": "img", ".webp": "img", ".svg": "img", ".mp3": "audio", ".wav": "audio", ".mp4": "video", ".webm": "video" };
const kindOf = (p) => (existsSync(p) && statSync(p).isDirectory() ? "dir" : KINDS[extname(p).toLowerCase()] || "file");

function courses() {
  return list(join(ROOT, "courses")).filter((c) => existsSync(join(ROOT, "courses", c, "course.json"))).sort().map((c) => {
    const C = readJSON(join(ROOT, "courses", c, "course.json")) || {};
    const ids = new Set([...list(join(ROOT, "courses", c, "lessons")).filter((x) => !x.startsWith(".") && !x.startsWith("_")), ...(C.lessons || []).map((l) => l.id)]);
    return { id: c, title: C.title || c, audience: C.audience || C.grade || "", lang: C.lang || "ko", ruleset: C.ruleset || "basic", type: typeOf(C).label, typeSet: typeOf(C).set, lessons: [...ids].sort().map((id) => lessonState(c, id, C)) };
  });
}
function courseDetail(c) {
  const C = readJSON(join(ROOT, "courses", c, "course.json"));
  if (!C) return null;
  return { id: c, course: C, ruleset: C.ruleset || "basic", type: typeOf(C), ruleList: Object.entries(rulesOf(C)).filter(([, v]) => v).map(([k]) => RULE_LABELS[k] || k), rules: readText(join(ROOT, "courses", c, "RULES.md")) || "", lessons: courses().find((x) => x.id === c)?.lessons || [] };
}

function usageHead() {
  const u = usage();
  return u ? { at: u.at, total: lite(u.total), other: lite(u.other), sources: u.sources } : { loading: true };
}

// ---------- http ----------
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/plain; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".gif": "image/gif", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf" };
const send = (res, code, body, type = "application/json; charset=utf-8") => {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
function sendFile(req, res, file) {
  let s; try { s = statSync(file); } catch { return send(res, 404, { error: "없는 파일" }); }
  if (s.isDirectory()) return send(res, 404, { error: "폴더" });
  const type = MIME[extname(file).toLowerCase()] || "application/octet-stream";
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (range) {
    const start = range[1] ? +range[1] : s.size - +range[2];
    const end = range[1] && range[2] ? Math.min(+range[2], s.size - 1) : s.size - 1;
    if (start >= s.size || start < 0 || end < start) { res.writeHead(416, { "content-range": `bytes */${s.size}` }); return res.end(); }
    res.writeHead(206, { "content-type": type, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${s.size}`, "accept-ranges": "bytes", "cache-control": "no-store" });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "content-type": type, "content-length": s.size, "accept-ranges": "bytes", "cache-control": "no-store" });
  createReadStream(file).pipe(res);
}
// only files inside <workspace>/courses and <workspace>/library are served
function safe(base, sub) {
  const p = resolve(base, "." + sep + sub);
  const roots = [join(ROOT, "courses"), join(ROOT, "library")];
  return roots.some((r) => p === r || p.startsWith(r + sep)) ? p : null;
}

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, "http://x"); } catch { return send(res, 400, { error: "bad url" }); }
  const path = decodeURIComponent(url.pathname);
  try {
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "읽기 전용" });
    if (path === "/api/ping") return send(res, 200, { app: APP, root: ROOT, version });
    if (path === "/api/state") return send(res, 200, { app: APP, root: ROOT, version, phases: PHASES, stages: STAGES, courses: courses(), usage: usageHead() });
    if (path === "/api/usage.csv") {
      const p = spawn(process.execPath, [join(ENGINE, "usage.mjs"), "--csv"], { cwd: ROOT, env: { ...process.env, HYPERLESSON_WORKSPACE: ROOT }, windowsHide: true });
      res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="hyperlesson-usage.csv"', "cache-control": "no-store" });
      res.write("\ufeff"); return p.stdout.pipe(res);
    }
    if (path === "/api/course") { const c = courseDetail(url.searchParams.get("c") || ""); return c ? send(res, 200, c) : send(res, 404, { error: "과목 없음" }); }
    if (path === "/api/lesson") {
      const c = url.searchParams.get("c") || "", l = url.searchParams.get("l") || "";
      const C = readJSON(join(ROOT, "courses", c, "course.json"));
      if (!C || /[\\/]|\.\./.test(c + l)) return send(res, 404, { error: "강 없음" });
      // the first look after lesson.mjs changed starts the check; wait for it (a few seconds at most) so the page shows the result
      const pending = existsSync(join(ROOT, "courses", c, "lessons", l, "lesson.mjs")) ? inspect(join(ROOT, "courses", c, "lessons", l)) : null;
      if (pending?.busy) await Promise.race([pending.done, new Promise((r) => setTimeout(r, 8000))]);
      return send(res, 200, lessonState(c, l, C, true));
    }
    if (path.startsWith("/f/")) { const p = safe(ROOT, path.slice(3)); return p ? sendFile(req, res, p) : send(res, 403, { error: "작업 폴더 밖" }); }
    const ui = path === "/" ? "index.html" : path.slice(1);
    if (/^[\w.-]+$/.test(ui) && existsSync(join(UI, ui)) && ui !== "inspect.mjs") return sendFile(req, res, join(UI, ui));
    return send(res, 404, { error: "없음" });
  } catch (e) {
    return send(res, 500, { error: String(e?.message || e) });
  }
});

function openBrowser(u) {
  if (!OPEN) return;
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", u]] : process.platform === "darwin" ? ["open", [u]] : ["xdg-open", [u]];
  try { spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true }).unref(); } catch {}
}
async function ping(port) {
  try { const r = await fetch(`http://127.0.0.1:${port}/api/ping`); return await r.json(); } catch { return null; }
}
function listen(port, tries = 0) {
  server.once("error", async (e) => {
    if (e.code !== "EADDRINUSE" || tries > 10) { console.error(`대시보드를 켜지 못함: ${e.message}`); process.exit(1); }
    const other = await ping(port);
    if (other?.app === APP && resolve(other.root) === ROOT) {
      console.log(`이미 켜져 있음: http://localhost:${port}`);
      openBrowser(`http://localhost:${port}`);
      process.exit(0);
    }
    listen(port + 1, tries + 1);
  });
  server.listen(port, "127.0.0.1", () => {
    const u = `http://localhost:${port}`;
    console.log(`hyperlesson 대시보드: ${u}\n작업 폴더: ${ROOT}\n끄려면 Ctrl+C`);
    openBrowser(u);
  });
}
if (!existsSync(join(ROOT, "courses"))) console.log(`주의: ${ROOT}에 courses 폴더가 없어요. 작업 폴더에서 실행했는지 확인하세요.`);
listen(PORT0);
