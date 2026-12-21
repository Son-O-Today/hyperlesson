// Usage report: how many Claude tokens, how much time, how many voice characters and render seconds each lesson took.
//   node engine/usage.mjs            table for every lesson in this workspace
//   node engine/usage.mjs --json     the same as JSON (the dashboard reads this)
//   node engine/usage.mjs --csv      one row per lesson, step and model
// Where the numbers come from:
//   Claude tokens  Claude Code keeps a transcript of every session (<config>/projects/<folder>/*.jsonl). Each answer in it
//                  carries its token counts. This script reads them; nothing is sent anywhere.
//   voice, render  engine/tts.mjs and engine/render.mjs add a line to <lesson>/usage.jsonl each time they run (0.8.0 and later).
// A transcript does not say which lesson an answer was for, so each answer goes to the lesson whose folder
// (courses/<project>/lessons/<id>) the session touched last, and to the step whose command or engine script ran last.
// Answers that cannot be tied to a lesson are counted under "other". A helper agent (subagents/agent-*.jsonl) that was
// given one lesson stays on that lesson, and its step comes from the kind of agent it is.
import { readFileSync, readdirSync, statSync, existsSync, appendFileSync, realpathSync } from "node:fs";
import { join, resolve, dirname, basename, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { homedir } from "node:os";

const ENGINE = dirname(fileURLToPath(import.meta.url));
const readJSON = (p) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } };
const list = (p) => { try { return readdirSync(p, { withFileTypes: true }); } catch { return []; } };
export const PHASES = ["new", "write", "preview", "quiz", "deliver", "etc"];
const IDLE = 5 * 60 * 1000; // a gap longer than this is not counted as working time
const START_HOLD = 2 * 60 * 1000; // a session's opening answers go to its first lesson only if that lesson is named this soon
const AGENT_STEP = { "material-reader": "new", "motion-scout": "write", "fact-checker": "write", "slide-reviewer": "preview", "quiz-writer": "quiz" };

// ---------- engine ledger (voice, render) ----------
export function record(lessonDir, row) {
  try { appendFileSync(join(lessonDir, "usage.jsonl"), JSON.stringify({ at: new Date().toISOString(), ...row }) + "\n"); } catch {}
}
export function ledger(lessonDir) {
  const out = { tts: {}, render: { count: 0, sec: 0, video: 0, last: "" }, rows: 0 };
  let text = ""; try { text = readFileSync(join(lessonDir, "usage.jsonl"), "utf8"); } catch { return out; }
  for (const ln of text.split("\n")) {
    let r; try { r = JSON.parse(ln); } catch { continue; }
    out.rows++;
    if (r.kind === "tts") { const t = (out.tts[r.provider] ||= { runs: 0, lines: 0, chars: 0, sec: 0 }); t.runs++; t.lines += r.lines || 0; t.chars += r.chars || 0; t.sec += r.sec || 0; }
    if (r.kind === "render") { out.render.count++; out.render.sec += r.sec || 0; out.render.video = r.video || out.render.video; out.render.last = r.at || ""; }
  }
  return out;
}

// ---------- prices ----------
const PRICES = readJSON(join(ENGINE, "prices.json")) || {};
function priceOf(model) {
  let best = null;
  for (const k of Object.keys(PRICES)) if (!k.startsWith("_") && model.startsWith(k) && (!best || k.length > best.length)) best = k;
  return best ? PRICES[best] : null;
}
// cw is every cache write token; cw1 is the part kept for one hour, which costs twice the input price
const costOf = (model, t) => { const p = priceOf(model); return p ? (t.in * p.input + t.out * p.output + (t.cw - t.cw1) * p.cacheWrite + t.cw1 * p.input * 2 + t.cr * p.cacheRead) / 1e6 : null; };

// ---------- transcripts ----------
const encode = (p) => p.replace(/[^a-zA-Z0-9]/g, "-");
function transcriptFiles(root, W) {
  const cfg = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
  const dirs = new Map(); // dir -> own (true: this workspace's sessions; false: another folder, only answers tied to a lesson count)
  const add = (folder, own) => { for (const f of new Set([folder, (() => { try { return realpathSync(folder); } catch { return folder; } })()])) { const d = join(cfg, "projects", encode(f)); if (!dirs.has(d)) dirs.set(d, own); } };
  add(root, true);
  for (const f of W?.usageFrom || []) add(resolve(f), false);
  const files = [];
  const walk = (d, own, depth) => { for (const e of list(d)) { const p = join(d, e.name); if (e.isDirectory()) { if (depth < 3) walk(p, own, depth + 1); } else if (e.name.endsWith(".jsonl")) files.push({ path: p, own }); } };
  for (const [d, own] of dirs) walk(d, own, 0);
  // sessions the SessionStart hook noted (covers a config folder in another place)
  let noted = ""; try { noted = readFileSync(join(root, ".hyperlesson", "sessions.txt"), "utf8"); } catch {}
  for (const p of noted.split("\n").map((s) => s.trim()).filter(Boolean)) if (!files.some((f) => f.path === p) && existsSync(p)) {
    files.push({ path: p, own: true });
    walk(p.replace(/\.jsonl$/, ""), true, 1);
  }
  for (const f of files) { try { const s = statSync(f.path); f.mtime = s.mtimeMs; f.size = s.size; } catch { f.mtime = 0; f.size = 0; } f.sub = f.path.split(sep).includes("subagents"); }
  return { files: files.sort((a, b) => a.sub - b.sub || a.mtime - b.mtime), dirs: [...dirs.keys()] };
}

function lessonsOf(root) {
  const known = new Map(); // "course/id" -> true ; also id -> key when the id is used by one project only
  const byId = new Map(), first = new Map();
  for (const c of list(join(root, "courses")).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const ids = new Set(list(join(root, "courses", c, "lessons")).filter((e) => e.isDirectory() && !/^[._]/.test(e.name)).map((e) => e.name));
    for (const l of readJSON(join(root, "courses", c, "course.json"))?.lessons || []) if (l?.id) ids.add(l.id);
    for (const id of [...ids].sort()) { const k = `${c}/${id}`; known.set(k, true); byId.set(id, byId.has(id) ? null : k); if (!first.has(c)) first.set(c, k); }
    if (!first.has(c)) first.set(c, null);
  }
  return { known, byId, first };
}

const STEP = /hyperlesson-(new|write|preview|quiz|deliver|setup|status|course|dashboard)/;
const stepName = (m) => (["new", "write", "preview", "quiz", "deliver"].includes(m) ? m : "etc");
function phaseHint(name, input, s) {
  let m;
  if (name === "Skill" && (m = STEP.exec(String(input?.skill || "")))) return stepName(m[1]);
  if (name === "Read" && (m = /skills[\\/]hyperlesson-(\w+)[\\/]SKILL\.md/.exec(s))) return stepName(m[1]);
  if (name === "Bash") {
    const ran = /\bnode\s+[^\s;|&]*engine[\\/]+(\w+)\.mjs/.exec(String(input?.command || "")); // run, not read (cat engine/render.mjs)
    if (!ran) return null;
    if (/^(render|package)$/.test(ran[1])) return "deliver";
    if (/^(tts|build|snap|screen|frames)$/.test(ran[1])) return "preview";
    if (ran[1] === "verify") return "write";
    return null;
  }
  if (name === "Write" || name === "Edit" || name === "MultiEdit") {
    if (/OUTLINE\.md/.test(s)) return "new";
    if (/퀴즈\.md/.test(s)) return "quiz";
    if (/FACTCHECK\.md/.test(s) || (name === "Write" && /lesson\.mjs/.test(s))) return "write";
    if (/LESSONS\.md/.test(s)) return "deliver";
  }
  return null;
}

export function collect(root = resolve(process.env.HYPERLESSON_WORKSPACE || join(ENGINE, ".."))) {
  const W = readJSON(join(root, "hyperlesson-workspace.json")) || readJSON(join(root, "lesson-workspace.json"));
  const { known, byId, first } = lessonsOf(root);
  const { files, dirs } = transcriptFiles(root, W);
  const seen = new Set();          // message ids already counted (a resumed session repeats earlier answers)
  const timelines = new Map();     // session id -> [[time, lesson, step]] so a subagent file can start where its parent was
  const buckets = new Map();       // "lesson|step|model" -> numbers
  const bump = (lesson, step, model, t, ms, n) => {
    const k = `${lesson}|${step}|${model}`;
    const b = buckets.get(k) || { lesson, step, model, in: 0, out: 0, cw: 0, cw1: 0, cr: 0, ms: 0, n: 0 };
    b.in += t.in; b.out += t.out; b.cw += t.cw; b.cw1 += t.cw1; b.cr += t.cr; b.ms += ms; b.n += n; buckets.set(k, b);
  };
  const findLesson = (s, loose) => {
    let hit = null, course = null, m;
    const hits = new Set(), courses = new Set();
    const re = /courses[\\/]+([\w.-]+)(?:[\\/]+lessons[\\/]+([\w.-]+))?/g;
    while ((m = re.exec(s))) { if (m[2] && known.has(`${m[1]}/${m[2]}`)) hits.add((hit = `${m[1]}/${m[2]}`)); else if (first.has(m[1])) courses.add((course = m[1])); }
    if (!hit && loose) { let at = -1; for (const [id, k] of byId) { if (!k) continue; const i = s.lastIndexOf(id); if (i >= 0 && !/[\w-]/.test(s[i + id.length] || "")) { hits.add(k); if (i > at) { at = i; hit = k; } } } }
    // text that names two or more lessons (a loop over lessons, a list) says nothing about which one the work is for
    if (hits.size > 1) hit = null;
    return { hit, course: hits.size > 1 || courses.size > 1 ? null : course };
  };
  let read = 0, skipped = 0;
  for (const f of files) {
    let text; try { text = readFileSync(f.path, "utf8"); } catch { skipped++; continue; }
    read++;
    const sid = f.sub ? basename(dirname(dirname(f.path))) : basename(f.path, ".jsonl");
    let lesson = null, step = "etc", pendingCourse = null, last = 0, started = false, carry = 0;
    let pending = [];              // answers after /hyperlesson-new and before the new lesson folder is named
    let holding = !f.sub;          // a session's first answers wait for its first lesson too, for START_HOLD at most
    let opening = !f.sub;          // true while the hold is the one from the session start
    let locked = false;            // a helper agent that was given one lesson stays on it
    const agent = f.sub ? String(readJSON(f.path.replace(/\.jsonl$/, ".meta.json"))?.agentType || "").split(":").pop() : "";
    const fixedStep = AGENT_STEP[agent] || null;
    const tl = []; if (!f.sub) timelines.set(sid, tl);
    const cur = new Map();         // message id -> entry (several lines per answer; the last one has the final counts)
    const flush = (to, since = 0) => { for (const e of pending) e.lesson = e.ts >= since ? to : null; pending = []; };
    const setLesson = (k, ts) => { if (locked || (k === lesson && !holding)) return; lesson = k; if (holding) { flush(k, opening ? ts - START_HOLD : 0); holding = opening = false; } tl.push([ts, lesson, step]); };
    const setStep = (s, ts) => { if (fixedStep) return; step = s; tl.push([ts, lesson, step]); };
    for (const ln of text.split("\n")) {
      if (!ln) continue;
      let j; try { j = JSON.parse(ln); } catch { continue; }
      const ts = j.timestamp ? Date.parse(j.timestamp) : 0;
      const msg = j.message;
      if (!msg || (j.type !== "assistant" && j.type !== "user")) continue;
      if (f.sub && !started && ts) { // start where the parent session was at this moment
        started = true;
        for (const [t, l, s] of timelines.get(sid) || []) { if (t > ts) break; lesson = l; step = s; }
        if (fixedStep) step = fixedStep;
        if (j.type === "user") { // the task it was given: one lesson (or one project) named there is the lesson for the whole file
          const c0 = msg.content, s0 = typeof c0 === "string" ? c0 : (c0 || []).filter((c) => c.type === "text").map((c) => c.text || "").join("\n");
          const { hit, course } = findLesson(s0, true);
          const k = hit || (course ? first.get(course) : null);
          if (k) { lesson = k; locked = true; }
        }
      }
      const gap = last && ts && ts - last > 0 && ts - last < IDLE ? ts - last : 0;
      if (ts) last = ts;
      if (j.type === "user") {
        const parts = typeof msg.content === "string" ? [msg.content] : (msg.content || []).filter((c) => c.type === "text").map((c) => c.text || "");
        const s = parts.join("\n");
        if (s) {
          const m = /\/(?:hyperlesson:)?hyperlesson-(new|write|preview|quiz|deliver|setup|status|course|dashboard)\b/.exec(s);
          if (m) {
            setStep(stepName(m[1]), ts);
            if (m[1] === "new") { holding = true; opening = false; pendingCourse = null; }
            else if (stepName(m[1]) === "etc" && opening) { flush(null); holding = opening = false; } // setup, status and the like are not work on a lesson
          }
          const { hit, course } = findLesson(s, true);
          if (hit) setLesson(hit, ts); else if (course) pendingCourse = course;
        }
        carry += gap; // tool run time: counted on the next answer
        continue;
      }
      // assistant
      for (const c of msg.content || []) if (c.type === "tool_use") {
        const s = JSON.stringify(c.input || {});
        const h = phaseHint(c.name, c.input, s);
        if (h) { if (h === "new" && c.name !== "Write" && c.name !== "Edit" && step !== "new" && !locked) { holding = true; opening = false; pendingCourse = null; } setStep(h, ts); }
        const { hit, course } = findLesson(s, c.name === "Skill");
        if (hit) setLesson(hit, ts); else if (course) pendingCourse = course;
      }
      const u = msg.usage, model = msg.model || "";
      if (!u || !msg.id || model === "<synthetic>") continue;
      let e = cur.get(msg.id);
      if (!e) {
        if (seen.has(msg.id)) continue;
        seen.add(msg.id);
        e = { lesson: holding ? undefined : lesson, step, model, ms: 0, ts };
        cur.set(msg.id, e); if (holding) pending.push(e);
      }
      e.ms += gap + carry; carry = 0;
      e.t = { in: u.input_tokens || 0, out: u.output_tokens || 0, cw: u.cache_creation_input_tokens || 0, cw1: Math.min(u.cache_creation?.ephemeral_1h_input_tokens || 0, u.cache_creation_input_tokens || 0), cr: u.cache_read_input_tokens || 0 };
    }
    if (pending.length) flush(!opening && pendingCourse ? first.get(pendingCourse) : null);
    for (const e of cur.values()) { if (!e.t) continue; if (!e.lesson && !f.own) continue; bump(e.lesson || "", e.step, e.model, e.t, e.ms, 1); }
  }
  // ---------- sum up ----------
  const blank = () => ({ in: 0, out: 0, cw: 0, cr: 0, tokens: 0, cost: 0, unpriced: 0, ms: 0, n: 0 });
  const addTo = (a, b, cost) => { a.in += b.in; a.out += b.out; a.cw += b.cw; a.cr += b.cr; a.tokens += b.in + b.out + b.cw + b.cr; a.ms += b.ms; a.n += b.n; if (cost == null) a.unpriced += b.in + b.out + b.cw + b.cr; else a.cost += cost; };
  const lessons = {}, total = blank(), other = { ...blank(), byModel: {} }, rows = [];
  for (const b of buckets.values()) {
    const cost = costOf(b.model, b);
    rows.push({ lesson: b.lesson || "(other)", step: b.step, model: b.model, in: b.in, out: b.out, cacheWrite: b.cw, cacheRead: b.cr, cost, minutes: +(b.ms / 60000).toFixed(1), answers: b.n });
    addTo(total, b, cost);
    const L = b.lesson ? (lessons[b.lesson] ||= { ...blank(), byStep: {}, byModel: {} }) : other;
    addTo(L, b, cost);
    if (b.lesson) addTo((L.byStep[b.step] ||= blank()), b, cost);
    addTo((L.byModel[b.model] ||= blank()), b, cost);
  }
  for (const k of known.keys()) {
    const [c, id] = k.split("/");
    const led = ledger(join(root, "courses", c, "lessons", id));
    if (led.rows || lessons[k]) (lessons[k] ||= { ...blank(), byStep: {}, byModel: {} }).engine = led;
  }
  return { at: new Date().toISOString(), root, lessons, other, total, rows, sources: { dirs, files: read, skipped, extra: (W?.usageFrom || []).length } };
}

// ---------- command line ----------
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const R = collect();
  if (process.argv.includes("--json")) console.log(JSON.stringify(R));
  else if (process.argv.includes("--csv")) {
    console.log("lesson,step,model,input,output,cache_write,cache_read,list_price_usd,minutes,answers");
    for (const r of R.rows.sort((a, b) => a.lesson.localeCompare(b.lesson) || PHASES.indexOf(a.step) - PHASES.indexOf(b.step))) console.log([r.lesson, r.step, r.model, r.in, r.out, r.cacheWrite, r.cacheRead, r.cost == null ? "" : r.cost.toFixed(4), r.minutes, r.answers].join(","));
  } else {
    const tok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "K" : String(n));
    const line = (name, u) => console.log(`${name.padEnd(34)} ${tok(u.tokens).padStart(8)}  out ${tok(u.out).padStart(6)}  $${u.cost.toFixed(2).padStart(7)}${u.unpriced ? "+" : " "} ${(u.ms / 60000).toFixed(0).padStart(4)}분`);
    console.log(`기록 ${R.sources.files}개 (${R.sources.dirs.join(", ")})`);
    for (const [k, u] of Object.entries(R.lessons).sort()) if (u.n) line(k, u);
    if (R.other.n) line("(강의에 못 붙인 것)", R.other);
    line("합계", R.total);
    console.log("금액은 API 정가로 환산한 값이에요. 구독 요금제에서는 실제로 이만큼 청구되지 않아요. + 는 단가를 모르는 모델이 섞였다는 뜻.");
  }
}
