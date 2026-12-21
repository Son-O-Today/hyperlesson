// Slide summary of one lesson for the dashboard: node inspect.mjs <lesson folder>  prints JSON
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const dir = resolve(process.argv[2] || ".");
try {
  const L = (await import(pathToFileURL(join(dir, "lesson.mjs")).href)).default || {};
  const slides = (L.slides || []).map((s) => ({ id: s.id, label: s.label || "", lines: (s.lines || []).length, text: (s.lines || []).slice(0, 2).map((l) => l.text || l.say || "").join(" ").slice(0, 90) }));
  console.log(JSON.stringify({ id: L.id || "", title: L.title || "", subtitle: L.subtitle || "", slides }));
} catch (e) {
  console.log(JSON.stringify({ error: String(e?.message || e) }));
}
