// Narration for one lesson: one clip per line (cached), then one mp3 per slide with the lines laid out in time.
//   node engine/tts.mjs lessons/ko-01            -> lessons/ko-01/build/audio/<slide>.mp3 + timing.json
// Voices are named in lesson.mjs (voices: { narr: { provider, ... }, en: {...} }). Providers:
//   kokoro      English, local (Kokoro-82M via ~/.cache/hf-kokoro-venv). opts: voice, speed
//   say         macOS built-in voice (placeholder only). opts: voice, rate
//   eleven      ElevenLabs API (needs ELEVENLABS_API_KEY). opts: voice, model, settings
//   chatterbox  Chatterbox multilingual, local (CHATTERBOX_PY, or ~/chatterbox-local-kit/.venv). opts: lang, exaggeration, cfg
// Slow speech is made with longer pauses, never speed < 1 (CLAUDE.md voice rule).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { record } from "./usage.mjs";
import { IS_WIN, IS_MAC, ffmpeg, ffprobe, need, kokoroPython, chatterboxPython } from "./sys.mjs";

let _ff, _fp;
const FFMPEG = () => (_ff ||= need(ffmpeg(), "ffmpeg")), FFPROBE = () => (_fp ||= need(ffprobe(), "ffprobe"));
const CACHE = resolve(fileURLToPath(new URL("..", import.meta.url)), ".tts-cache");
const tool = (f) => fileURLToPath(new URL(`tools/${f}`, import.meta.url));
mkdirSync(CACHE, { recursive: true });
const dur = (f) => +execFileSync(FFPROBE(), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();

export const DEFAULTS = { pre: 0.6, gap: 0.45, tail: 1.1, sr: 44100 };

function key(line, voice) {
  return createHash("sha1").update(JSON.stringify([line.say ?? line.text, voice])).digest("hex").slice(0, 16);
}
export const plain = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// trim silence at both ends, normalise loudness, 44.1k mono wav
function finish(raw, out) {
  execFileSync(FFMPEG(), ["-loglevel", "error", "-y", "-i", raw, "-af",
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,loudnorm=I=-18:TP=-2:LRA=11",
    "-ar", "44100", "-ac", "1", out]);
}

const providers = {
  say(jobs) {
    for (const j of jobs) {
      const aiff = j.out.replace(/\.wav$/, ".aiff");
      if (IS_MAC) {
        execFileSync("say", ["-v", j.voice.voice || "Yuna", "-r", String(j.voice.rate || 175), "-o", aiff, j.text]);
        finish(aiff, j.out);
      } else if (IS_WIN) {
        // Windows built-in voice (placeholder only): System.Speech reads the text from a file to avoid quoting
        const txt = join(tmpdir(), `say-${Date.now()}.txt`), wav = j.out + ".say.wav";
        writeFileSync(txt, j.text, "utf8");
        execFileSync("powershell", ["-NoProfile", "-Command",
          `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile('${wav}'); $s.Speak([IO.File]::ReadAllText('${txt}')); $s.Dispose()`]);
        finish(wav, j.out);
      } else throw new Error("say voice works only on macOS or Windows");
    }
  },
  kokoro(jobs) {
    const spec = jobs.map((j) => ({ text: j.text, voice: j.voice.voice || "af_heart", speed: j.voice.speed || 1.0, out: j.out + ".raw.wav" }));
    const f = join(CACHE, `kokoro-${Date.now()}.json`);
    writeFileSync(f, JSON.stringify(spec));
    execFileSync(kokoroPython(), [tool("kokoro_batch.py"), f], { stdio: "inherit" });
    for (const j of jobs) finish(j.out + ".raw.wav", j.out);
  },
  chatterbox(jobs) {
    const spec = jobs.map((j) => ({ text: j.text, lang: j.voice.lang || "ko", exaggeration: j.voice.exaggeration ?? 0.5, cfg: j.voice.cfg ?? 0.5, ref: j.voice.ref || null, out: j.out + ".raw.wav" }));
    const f = join(CACHE, `cb-${Date.now()}.json`);
    writeFileSync(f, JSON.stringify(spec));
    execFileSync(chatterboxPython(), [tool("chatterbox_batch.py"), f], { stdio: "inherit" });
    for (const j of jobs) finish(j.out + ".raw.wav", j.out);
  },
  async eleven(jobs) {
    const KEY = process.env.ELEVENLABS_API_KEY;
    if (!KEY) throw new Error("ELEVENLABS_API_KEY is not set");
    for (const j of jobs) {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${j.voice.voice}?output_format=mp3_44100_128`, {
        method: "POST", headers: { "xi-api-key": KEY, "content-type": "application/json" },
        body: JSON.stringify({ text: j.text, model_id: j.voice.model || "eleven_multilingual_v2", voice_settings: j.voice.settings, language_code: j.voice.lang }),
      });
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 300)}`);
      const mp3 = j.out + ".mp3";
      writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
      finish(mp3, j.out);
    }
  },
};

export async function synth(lessonDir) {
  const L = (await import(pathToFileURL(resolve(lessonDir, "lesson.mjs")).href + `?t=${Date.now()}`)).default;
  const out = resolve(lessonDir, "build");
  mkdirSync(join(out, "audio"), { recursive: true });
  const D = { ...DEFAULTS, ...(L.timing || {}) };
  // 1. clips
  const todo = {};
  for (const s of L.slides) for (const ln of s.lines || []) {
    let v = L.voices[ln.v || "narr"];
    // a voice that needs a key it does not have falls back (so screens can be built before the key arrives)
    if (v && v.provider === "eleven" && !process.env.ELEVENLABS_API_KEY) v = v.fallback || { provider: "say" };
    if (!v) throw new Error(`slide ${s.id}: unknown voice ${ln.v}`);
    ln._clip = join(CACHE, `${key(ln, v)}.wav`);
    if (!existsSync(ln._clip)) (todo[v.provider] ||= []).push({ text: plain(ln.say ?? ln.text), voice: v, out: ln._clip });
  }
  for (const [p, jobs] of Object.entries(todo)) {
    console.log(`tts: ${jobs.length} new line(s) with ${p}`);
    const t0 = Date.now();
    await providers[p](jobs);
    // usage report: characters sent to the voice (for ElevenLabs this is what is billed)
    record(resolve(lessonDir), { kind: "tts", provider: p, model: jobs[0].voice.model || "", lines: jobs.length, chars: jobs.reduce((a, j) => a + j.text.length, 0), sec: +((Date.now() - t0) / 1000).toFixed(1) });
  }
  // 2. lay out each slide: pre, line, gap/pause, ..., tail
  const timing = { lesson: L.id, slides: [] };
  for (const s of L.slides) {
    let t = s.pre ?? D.pre; const lines = []; const parts = [];
    for (const [i, ln] of (s.lines || []).entries()) {
      const d = dur(ln._clip);
      lines.push({ id: ln.id || `${s.id}-${i}`, v: ln.v || "narr", start: +t.toFixed(3), end: +(t + d).toFixed(3), cap: ln.cap === false ? null : plain(ln.cap ?? ln.text) });
      parts.push({ file: ln._clip, at: t });
      t += d + (ln.pause ?? (i === s.lines.length - 1 ? 0 : (ln.gap ?? D.gap)));
    }
    t += s.tail ?? D.tail;
    if (s.minDur && t < s.minDur) t = s.minDur;
    const duration = +t.toFixed(2);
    const mp3 = join(out, "audio", `${s.id}.mp3`);
    if (parts.length) {
      const inputs = parts.flatMap((p) => ["-i", p.file]);
      const filt = parts.map((p, i) => `[${i}]adelay=${Math.round(p.at * 1000)}:all=1[d${i}]`).join(";") +
        `;${parts.map((_, i) => `[d${i}]`).join("")}amix=inputs=${parts.length}:normalize=0,apad=whole_dur=${duration},atrim=0:${duration}[o]`;
      execFileSync(FFMPEG(), ["-loglevel", "error", "-y", ...inputs, "-filter_complex", filt, "-map", "[o]", "-ac", "1", "-ar", "44100", "-b:a", "64k", mp3]);
    }
    timing.slides.push({ id: s.id, duration, audio: parts.length ? `audio/${s.id}.mp3` : null, lines });
  }
  writeFileSync(join(out, "timing.json"), JSON.stringify(timing, null, 1));
  const total = timing.slides.reduce((a, s) => a + s.duration, 0);
  console.log(`timing: ${timing.slides.length} slides, ${total.toFixed(1)} s (${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, "0")})`);
  return timing;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await synth(process.argv[2]);
