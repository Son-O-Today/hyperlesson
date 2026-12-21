// Course settings shared by the engine scripts: courses/<course>/course.json
import { existsSync, readFileSync } from "node:fs";
import { resolve, join, dirname } from "node:path";

export function courseOf(lessonDir) {
  let d = resolve(lessonDir);
  for (let i = 0; i < 5; i++) {
    if (existsSync(join(d, "course.json"))) return { dir: d, ...JSON.parse(readFileSync(join(d, "course.json"), "utf8")) };
    d = dirname(d);
  }
  return { dir: null };
}
export const hfVersion = (lessonDir) => process.env.HF_VERSION || courseOf(lessonDir).hyperframes || "0.10.29";
